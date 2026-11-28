// Runs the full Mentora flow against the program deployed on devnet.
// Usage: node scripts/devnet-demo.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import anchor from "@anchor-lang/core";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

const { AnchorProvider, Program, Wallet, BN } = anchor;
const here = path.dirname(fileURLToPath(import.meta.url));
const idl = JSON.parse(fs.readFileSync(path.join(here, "../lib/mentora.json"), "utf8"));

const connection = new Connection("https://api.devnet.solana.com", "confirmed");
const company = Keypair.fromSecretKey(
  Uint8Array.from(
    JSON.parse(fs.readFileSync(path.join(os.homedir(), ".config/solana/mentora-deploy.json"), "utf8")),
  ),
);
const expert = Keypair.generate();
const client = Keypair.generate();

const programFor = (kp) =>
  new Program(idl, new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" }));
const asCompany = programFor(company);
const asExpert = programFor(expert);
const asClient = programFor(client);
const programId = asCompany.programId;

const pda = (...seeds) => PublicKey.findProgramAddressSync(seeds, programId)[0];
const u64 = (n) => new BN(n).toArrayLike(Buffer, "le", 8);
const u16 = (n) => new BN(n).toArrayLike(Buffer, "le", 2);

const agentId = new BN(Date.now());
const PRICE = 10_000_000; // 0.01 SOL per use
const agent = pda(Buffer.from("agent"), company.publicKey.toBuffer(), u64(agentId));
const contribution = pda(Buffer.from("contribution"), agent.toBuffer(), u16(0));
const link = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
const step = (text, sig) => console.log(`✔ ${text}${sig ? `\n    ${link(sig)}` : ""}`);

async function expectFail(text, promise) {
  try {
    await promise;
  } catch (e) {
    const msg = e?.error?.errorMessage ?? e?.message?.split("\n")[0] ?? String(e);
    console.log(`✔ ${text}\n    rejected by the program: ${msg}`);
    return;
  }
  throw new Error(`Should have failed: ${text}`);
}

console.log("Program:", programId.toBase58());
console.log("Company:", company.publicKey.toBase58());
console.log("Expert: ", expert.publicKey.toBase58());
console.log("Client: ", client.publicKey.toBase58());
console.log("Agent:  ", agent.toBase58(), "\n");

// Test funds for the expert and the client.
await sendAndConfirmTransaction(
  connection,
  new Transaction().add(
    SystemProgram.transfer({ fromPubkey: company.publicKey, toPubkey: expert.publicKey, lamports: 5_000_000 }),
    SystemProgram.transfer({ fromPubkey: company.publicKey, toPubkey: client.publicKey, lamports: 50_000_000 }),
  ),
  [company],
);

let sig = await asCompany.methods
  .registerAgent(agentId, "Debt Collection", new BN(PRICE))
  .accountsPartial({ company: company.publicKey, agent })
  .rpc();
step("The company publishes the agent (0.01 SOL per use)", sig);

const knowledgeHash = Array.from(
  new Uint8Array(await crypto.subtle.digest("SHA-256", Buffer.from("How to negotiate an overdue debt..."))),
);
sig = await asCompany.methods
  .proposeContribution(expert.publicKey, knowledgeHash, 3000)
  .accountsPartial({ company: company.publicKey, agent, contribution })
  .rpc();
step("The company proposes the expert's contribution at 30%", sig);

sig = await asExpert.methods
  .acceptContribution()
  .accountsPartial({ expert: expert.publicKey, agent, contribution })
  .rpc();
step("The expert accepts with her signature", sig);

for (let i = 0; i < 2; i++) {
  const uses = (await asClient.account.agent.fetch(agent)).totalUses;
  const receipt = pda(Buffer.from("receipt"), agent.toBuffer(), u64(uses));
  sig = await asClient.methods
    .payUse()
    .accountsPartial({ client: client.publicKey, agent, receipt })
    .rpc();
  step(`The client pays for use #${i + 1}; receipt ${receipt.toBase58()}`, sig);
}

sig = await asCompany.methods
  .proposeShareChange(100)
  .accountsPartial({ proposer: company.publicKey, agent, contribution })
  .rpc();
step("The company proposes cutting the share to 1%", sig);

await expectFail(
  "The company tries to approve its own cut",
  asCompany.methods
    .acceptShareChange()
    .accountsPartial({ signer: company.publicKey, agent, contribution })
    .rpc(),
);

sig = await asExpert.methods
  .rejectShareChange()
  .accountsPartial({ signer: expert.publicKey, agent, contribution })
  .rpc();
step("The expert rejects the cut", sig);

const before = await connection.getBalance(expert.publicKey);
sig = await asExpert.methods
  .claimExpert()
  .accountsPartial({ expert: expert.publicKey, agent, contribution })
  .rpc();
step("The expert claims her royalties", sig);
const after = await connection.getBalance(expert.publicKey);

const a = await asCompany.account.agent.fetch(agent);
const c = await asCompany.account.contribution.fetch(contribution);
console.log("\nOn-chain result:");
console.log("  paid uses:           ", a.totalUses.toString());
console.log("  revenue (lamports):  ", a.totalRevenue.toString());
console.log("  company claimable:   ", a.companyPending.toString());
console.log("  expert share:        ", c.bps / 100, "%");
console.log("  earned by the expert:", c.totalEarned.toString());
console.log("  her balance grew by: ", after - before, "(royalties minus network fee)");
