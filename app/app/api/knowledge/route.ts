// Stores and returns the knowledge text of a contribution.
// It only accepts a text whose SHA-256 hash matches the one recorded on-chain.
import { Connection, PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { RPC_URL, getReadOnlyProgram, sha256, toHex } from "@/lib/mentora";
import { knowledge } from "@/lib/store";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  const contribution = new URL(request.url).searchParams.get("contribution") ?? "";
  if (!contribution) return fail("Missing contribution address", 400);
  return NextResponse.json({ text: (await knowledge.get(contribution)) ?? null });
}

export async function POST(request: Request) {
  try {
    const { contribution, text } = (await request.json()) as { contribution?: string; text?: string };
    if (!contribution || !text) return fail("Missing contribution address or text", 400);

    let address: PublicKey;
    try {
      address = new PublicKey(contribution);
    } catch {
      return fail("Invalid contribution address", 400);
    }

    const program = getReadOnlyProgram(new Connection(RPC_URL, "confirmed"));
    const account = await program.account.contribution.fetchNullable(address);
    if (!account) return fail("That contribution does not exist on-chain", 404);
    if (toHex(account.knowledgeHash) !== toHex(await sha256(text))) {
      return fail("The text does not match the hash recorded on-chain", 400);
    }

    await knowledge.set(contribution, text);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), 500);
  }
}
