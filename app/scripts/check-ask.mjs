// End-to-end smoke test of the paid flow against a running server, with no browser:
// faucet -> pay_use on devnet -> /api/ask and its rejections.
// Usage: node scripts/check-ask.mjs <agent address> [base url]
import anchor from "@anchor-lang/core";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nacl from "tweetnacl";

const { AnchorProvider, Program, Wallet, BN } = anchor;
const here = path.dirname(fileURLToPath(import.meta.url));
const idl = JSON.parse(fs.readFileSync(path.join(here, "../lib/mentora.json"), "utf8"));
const [agentArg, base = "http://localhost:3000"] = process.argv.slice(2);
if (!agentArg) throw new Error("Pass an agent address");

const connection = new Connection("https://api.devnet.solana.com", "confirmed");
const client = Keypair.generate();
const program = new Program(
  idl,
  new AnchorProvider(connection, new Wallet(client), { commitment: "confirmed", preflightCommitment: "confirmed" }),
);
const agent = new PublicKey(agentArg);

const post = async (route, body) => {
  const r = await fetch(`${base}${route}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return [r.status, await r.json().catch(() => null)];
};
const expect = (name, ok, detail) => {
  console.log(`${ok ? "✔" : "✘"} ${name}`, ok ? "" : JSON.stringify(detail));
  if (!ok) process.exitCode = 1;
};
const sign = (keypair, receipt, question) =>
  Buffer.from(
    nacl.sign.detached(Buffer.from(`Mentora\nReceipt: ${receipt}\nQuestion: ${question}`), keypair.secretKey),
  ).toString("base64");

// Faucet
let [status, body] = await post("/api/faucet", { address: "not-an-address" });
expect("faucet rejects an invalid address (400)", status === 400, [status, body]);

[status, body] = await post("/api/faucet", { address: client.publicKey.toBase58() });
expect("faucet funds a new test account", status === 200 && body?.signature, [status, body]);
if (status !== 200) process.exit(1);
const balance = await connection.getBalance(client.publicKey);
expect(`test account holds ${balance / 1e9} SOL`, balance > 0, balance);

[status, body] = await post("/api/faucet", { address: client.publicKey.toBase58() });
expect("faucet refuses the same address twice (409)", status === 409, [status, body]);

// Payment
const before = await program.account.agent.fetch(agent);
const receipt = PublicKey.findProgramAddressSync(
  [Buffer.from("receipt"), agent.toBuffer(), new BN(before.totalUses).toArrayLike(Buffer, "le", 8)],
  program.programId,
)[0];
const payment = await program.methods.payUse().accountsPartial({ client: client.publicKey, agent, receipt }).rpc();
const after = await program.account.agent.fetch(agent);
const spent = balance - (await connection.getBalance(client.publicKey));
console.log(`  payment ${payment}`);
console.log(`  price ${before.priceLamports} lamports; the test account spent ${spent} (price + receipt rent + fee)`);
expect("pay_use created the receipt and counted the use", after.totalUses.eq(before.totalUses.addn(1)), after.totalUses.toString());
const expected = before.priceLamports.muln(before.expertBpsTotal).divn(10_000);
expect(
  `company received price minus the experts' ${before.expertBpsTotal / 100}%`,
  after.companyPending.sub(before.companyPending).eq(before.priceLamports.sub(expected)),
  after.companyPending.toString(),
);

// Agent service
const question = "A client owes us an invoice that is 4 months overdue. How should I open the conversation?";
const r = receipt.toBase58();
const a = agent.toBase58();

[status, body] = await post("/api/ask", { agent: a, receipt: Keypair.generate().publicKey.toBase58(), question, signature: sign(client, r, question) });
expect("a made-up receipt is rejected (402)", status === 402, [status, body]);

[status, body] = await post("/api/ask", { agent: Keypair.generate().publicKey.toBase58(), receipt: r, question, signature: sign(client, r, question) });
expect("a receipt paid to another agent is rejected (402)", status === 402, [status, body]);

[status, body] = await post("/api/ask", { agent: a, receipt: r, question, signature: sign(Keypair.generate(), r, question) });
expect("a signature from another wallet is rejected (403)", status === 403, [status, body]);

[status, body] = await post("/api/ask", { agent: a, receipt: r, question: "A different question", signature: sign(client, r, question) });
expect("a signature for a different question is rejected (403)", status === 403, [status, body]);

[status, body] = await post("/api/ask", { agent: a, receipt: r, question, signature: sign(client, r, question) });
if (status === 200) {
  expect("the paid question gets an answer", Boolean(body?.answer), body);
  console.log(`  sources: ${body.sources}\n  answer: ${body.answer.slice(0, 400)}`);
  [status, body] = await post("/api/ask", { agent: a, receipt: r, question, signature: sign(client, r, question) });
  expect("the same receipt cannot be used twice (409)", status === 409, [status, body]);
} else {
  console.log(`• the model did not answer (${status}): ${body?.error}`);
  [status, body] = await post("/api/ask", { agent: a, receipt: r, question, signature: sign(client, r, question) });
  expect("a failed answer does not consume the receipt (not 409)", status !== 409, [status, body]);
}
