// What stays off-chain: the knowledge text, which receipts were already used,
// and which test accounts received devnet SOL.
//
// Two backends with the same interface:
//   - Supabase (Postgres over its REST API) when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.
//     Required for the published demo: serverless functions cannot keep files.
//   - JSON files under ./data otherwise. Local development only.
// The tables are defined in supabase/schema.sql.
import fs from "node:fs/promises";
import path from "node:path";

export type UsedReceipt = { question: string; answer: string; at: string };
export type FaucetGrant = { ip: string; at: string };

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const storeBackend = useSupabase ? "supabase" : "files";

// ---------- Supabase ----------

async function supabase<T>(pathAndQuery: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY!,
      authorization: `Bearer ${SUPABASE_KEY}`,
      "content-type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Store error ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
  const body = await response.text();
  return (body ? JSON.parse(body) : null) as T;
}

const eq = (value: string) => `eq.${encodeURIComponent(value)}`;

// ---------- Files ----------

const dir = path.join(process.cwd(), "data");

async function load<T>(name: string): Promise<Record<string, T>> {
  try {
    return JSON.parse(await fs.readFile(path.join(dir, name), "utf8")) as Record<string, T>;
  } catch {
    return {};
  }
}

async function save(name: string, value: unknown) {
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), JSON.stringify(value, null, 2));
}

// ---------- Interface ----------

/** Knowledge text, keyed by the address of the contribution account. */
export const knowledge = {
  async get(contribution: string): Promise<string | undefined> {
    if (useSupabase) {
      const rows = await supabase<{ text: string }[]>(`knowledge?contribution=${eq(contribution)}&select=text`);
      return rows[0]?.text;
    }
    return (await load<string>("knowledge.json"))[contribution];
  },
  async set(contribution: string, text: string) {
    if (useSupabase) {
      await supabase("knowledge?on_conflict=contribution", {
        method: "POST",
        headers: { prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ contribution, text }),
      });
      return;
    }
    const all = await load<string>("knowledge.json");
    all[contribution] = text;
    await save("knowledge.json", all);
  },
};

/** Receipts already exchanged for an answer: each payment is worth one question. */
export const usedReceipts = {
  async get(receipt: string): Promise<UsedReceipt | undefined> {
    if (useSupabase) {
      const rows = await supabase<UsedReceipt[]>(`used_receipts?receipt=${eq(receipt)}&select=question,answer,at`);
      return rows[0];
    }
    return (await load<UsedReceipt>("used-receipts.json"))[receipt];
  },
  /** How many answers were given since a moment in time. Used for the daily spending cap. */
  async countSince(sinceIso: string): Promise<number> {
    if (useSupabase) {
      const rows = await supabase<unknown[]>(
        `used_receipts?at=gte.${encodeURIComponent(sinceIso)}&select=receipt&limit=5000`,
      );
      return rows.length;
    }
    const all = await load<UsedReceipt>("used-receipts.json");
    return Object.values(all).filter((r) => r.at >= sinceIso).length;
  },
  /** Returns false if the receipt was already recorded (someone else got there first). */
  async add(receipt: string, value: UsedReceipt): Promise<boolean> {
    if (useSupabase) {
      // The primary key makes a second insert fail, so two simultaneous requests cannot both win.
      const rows = await supabase<unknown[]>("used_receipts?on_conflict=receipt", {
        method: "POST",
        headers: { prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({ receipt, ...value }),
      });
      return rows.length > 0;
    }
    const all = await load<UsedReceipt>("used-receipts.json");
    if (all[receipt]) return false;
    all[receipt] = value;
    await save("used-receipts.json", all);
    return true;
  },
};

/** Devnet SOL handed to test accounts, to keep one person from draining the faucet. */
export const faucetGrants = {
  async has(address: string): Promise<boolean> {
    if (useSupabase) {
      const rows = await supabase<unknown[]>(`faucet_grants?address=${eq(address)}&select=address`);
      return rows.length > 0;
    }
    return Boolean((await load<FaucetGrant>("faucet-grants.json"))[address]);
  },
  async countByIpSince(ip: string, sinceIso: string): Promise<number> {
    if (useSupabase) {
      const rows = await supabase<unknown[]>(
        `faucet_grants?ip=${eq(ip)}&at=gte.${encodeURIComponent(sinceIso)}&select=address`,
      );
      return rows.length;
    }
    const all = await load<FaucetGrant>("faucet-grants.json");
    return Object.values(all).filter((g) => g.ip === ip && g.at >= sinceIso).length;
  },
  /** Returns false if the address was already recorded. */
  async add(address: string, grant: FaucetGrant): Promise<boolean> {
    if (useSupabase) {
      const rows = await supabase<unknown[]>("faucet_grants?on_conflict=address", {
        method: "POST",
        headers: { prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({ address, ...grant }),
      });
      return rows.length > 0;
    }
    const all = await load<FaucetGrant>("faucet-grants.json");
    if (all[address]) return false;
    all[address] = grant;
    await save("faucet-grants.json", all);
    return true;
  },
  async remove(address: string) {
    if (useSupabase) {
      await supabase(`faucet_grants?address=${eq(address)}`, { method: "DELETE" });
      return;
    }
    const all = await load<FaucetGrant>("faucet-grants.json");
    delete all[address];
    await save("faucet-grants.json", all);
  },
};
