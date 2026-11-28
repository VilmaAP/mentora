// What stays off-chain: the knowledge text and which receipts were already used.
// This file backend only works on a machine with a writable disk (local development).
// The published demo needs a database, because Vercel functions cannot keep files.
import fs from "node:fs/promises";
import path from "node:path";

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

/** Knowledge text, keyed by the address of the contribution account. */
export const knowledge = {
  async get(contribution: string): Promise<string | undefined> {
    return (await load<string>("knowledge.json"))[contribution];
  },
  async set(contribution: string, text: string) {
    const all = await load<string>("knowledge.json");
    all[contribution] = text;
    await save("knowledge.json", all);
  },
};
