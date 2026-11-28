// Sends a small amount of devnet SOL to a test account created by "Try without a wallet",
// so a person can pay for a question without installing a wallet or finding a faucet.
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { RPC_URL } from "@/lib/mentora";
import { faucetGrants } from "@/lib/store";

export const maxDuration = 60;

/** Enough for at least two questions at the demo price, including the rent of each receipt. */
const GRANT_LAMPORTS = 20_000_000; // 0.02 SOL
const MAX_GRANTS_PER_IP_PER_DAY = 3;
/** Kept in the faucet wallet so its own account never drops below rent exemption. */
const RESERVE_LAMPORTS = 2_000_000;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function faucetKeypair(): Keypair | null {
  const raw = process.env.FAUCET_SECRET_KEY;
  if (!raw) return null;
  try {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { address?: string } | null;

    // 1. A valid public key.
    let recipient: PublicKey;
    try {
      recipient = new PublicKey(body?.address ?? "");
    } catch {
      return fail("Invalid address", 400);
    }
    const address = recipient.toBase58();

    // 2. One grant per address.
    if (await faucetGrants.has(address)) return fail("This test account already received funds", 409);

    // 3. A few grants per IP per day.
    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    if ((await faucetGrants.countByIpSince(ip, since)) >= MAX_GRANTS_PER_IP_PER_DAY) {
      return fail("Too many test accounts from this network today", 429);
    }

    // 4. The faucet wallet can pay.
    const faucet = faucetKeypair();
    if (!faucet) return fail("The test faucet is not configured on this server", 503);
    const connection = new Connection(RPC_URL, "confirmed");
    const balance = await connection.getBalance(faucet.publicKey);
    if (balance < GRANT_LAMPORTS + RESERVE_LAMPORTS) return fail("The test faucet is empty", 503);

    // Record first, so two simultaneous requests for the same address cannot both be paid.
    const recorded = await faucetGrants.add(address, { ip, at: new Date().toISOString() });
    if (!recorded) return fail("This test account already received funds", 409);

    try {
      const signature = await sendAndConfirmTransaction(
        connection,
        new Transaction().add(
          SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: recipient, lamports: GRANT_LAMPORTS }),
        ),
        [faucet],
        { commitment: "confirmed", preflightCommitment: "confirmed" },
      );
      return NextResponse.json({ signature, lamports: GRANT_LAMPORTS });
    } catch (e) {
      // The transfer did not happen: forget the grant so the person can try again.
      await faucetGrants.remove(address).catch(() => undefined);
      throw e;
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message.split("\n")[0] : String(e), 500);
  }
}
