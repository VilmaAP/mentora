// Client for the Mentora program: addresses, account access and helpers.
import { AnchorProvider, BN, Program } from "@anchor-lang/core";
import { Connection, PublicKey, Transaction, type TransactionInstruction } from "@solana/web3.js";
import idl from "./mentora.json";
import type { Mentora } from "./mentora-types";

export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL ?? "https://api.devnet.solana.com";
export const PROGRAM_ID = new PublicKey(idl.address);
export const LAMPORTS = 1_000_000_000;

export type MentoraProgram = Program<Mentora>;

/** Minimal wallet Anchor needs in order to sign. */
export type SignerWallet = ConstructorParameters<typeof AnchorProvider>[1];

/** Program ready to sign with the given wallet. */
export function getProgram(connection: Connection, wallet: SignerWallet): MentoraProgram {
  // The preflight check must use the same commitment as the blockhash; with the RPC default
  // ("finalized") a fresh blockhash is sometimes unknown and the send fails with "Blockhash not found".
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
  return new Program(idl as Mentora, provider);
}

/** Read-only program (for the server, or when no wallet is connected). */
export function getReadOnlyProgram(connection: Connection): MentoraProgram {
  return new Program(idl as Mentora, { connection });
}

const text = (s: string) => new TextEncoder().encode(s);
const le = (n: BN | number, bytes: number) => Uint8Array.from(new BN(n).toArray("le", bytes));

export const agentPda = (company: PublicKey, agentId: BN | number) =>
  PublicKey.findProgramAddressSync([text("agent"), company.toBytes(), le(agentId, 8)], PROGRAM_ID)[0];

export const contributionPda = (agent: PublicKey, index: number) =>
  PublicKey.findProgramAddressSync([text("contribution"), agent.toBytes(), le(index, 2)], PROGRAM_ID)[0];

export const receiptPda = (agent: PublicKey, useIndex: BN | number) =>
  PublicKey.findProgramAddressSync([text("receipt"), agent.toBytes(), le(useIndex, 8)], PROGRAM_ID)[0];

/** SHA-256 hash of a text, as a 32-byte array. */
export async function sha256(content: string): Promise<number[]> {
  const digest = await crypto.subtle.digest("SHA-256", text(content));
  return Array.from(new Uint8Array(digest));
}

export const toHex = (bytes: number[] | Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/** Lamports shown as SOL. */
export const sol = (lamports: BN | number | bigint) =>
  (Number(lamports.toString()) / LAMPORTS).toLocaleString("en-US", { maximumFractionDigits: 6 });

/** Basis points shown as a percentage. */
export const pct = (bps: number) => `${(bps / 100).toLocaleString("en-US")}%`;

export const short = (key: PublicKey | string) => {
  const s = key.toString();
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
};

export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddress = (key: PublicKey | string) =>
  `https://explorer.solana.com/address/${key.toString()}?cluster=devnet`;

/** Message the client signs to prove a receipt is theirs. */
export const receiptMessage = (receipt: string, question: string) =>
  `Mentora\nReceipt: ${receipt}\nQuestion: ${question}`;

/**
 * Asks the network to execute a transaction without signing or sending it, and throws
 * with the program's own error if it would fail.
 *
 * Wallets refuse to sign a transaction they can see will fail, so this is how the app
 * shows that the program rejects an action (for example, a company approving its own cut).
 */
export async function assertProgramAccepts(
  connection: Connection,
  instruction: TransactionInstruction,
  feePayer: PublicKey,
): Promise<void> {
  const transaction = new Transaction().add(instruction);
  transaction.feePayer = feePayer;
  transaction.recentBlockhash = (await connection.getLatestBlockhash("confirmed")).blockhash;
  const { value } = await connection.simulateTransaction(transaction);
  if (!value.err) return;
  const reason = (value.logs ?? []).map((line) => /Error Message: (.+?)\.?$/.exec(line)?.[1]).find(Boolean);
  throw new Error(
    `${reason ?? "The program rejected this transaction"}. ` +
      "The Mentora program on devnet rejected it when the transaction was executed in simulation; nothing was signed or charged.",
  );
}

/** Turns a failed transaction into a message a person can read. */
export function errorMessage(e: unknown): string {
  const anchor = e as { error?: { errorMessage?: string }; message?: string; logs?: string[] };
  if (anchor?.error?.errorMessage) return anchor.error.errorMessage;
  const message = anchor?.message ?? String(e);
  console.error("Mentora transaction failed:", e);

  // A program error that Anchor could not parse still shows up in the logs.
  const programError = (anchor?.logs ?? [])
    .map((line) => /Error Message: (.+?)\.?$/.exec(line)?.[1])
    .find(Boolean);
  if (programError) return programError;

  if (/blockhash not found|block height exceeded|expired/i.test(message)) {
    return "The network did not accept the transaction in time. Nothing was charged; please try again.";
  }
  // web3.js puts the real reason on the "Message:" line of a failed simulation.
  const detail = /Message: (.+?)\.?\s*(\n|$)/.exec(message)?.[1];
  if (detail) return `The network rejected the transaction: ${detail}`;
  if (/user rejected|rejected the request/i.test(message)) return "You cancelled the signature in your wallet.";
  if (/insufficient (lamports|funds)|Attempt to debit an account/i.test(message)) {
    return "This wallet does not have enough devnet SOL for this transaction.";
  }
  if (/already in use/i.test(message)) return "That account already exists. Refresh and try again.";
  return message.split("\n")[0];
}
