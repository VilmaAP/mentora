// Smoke test for /api/knowledge against a running server.
// Usage: node scripts/check-knowledge.mjs <agent address> [base url]
// The agent must be one created by scripts/devnet-demo.mjs (its first contribution uses the text below).
import { PublicKey } from "@solana/web3.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const idl = JSON.parse(fs.readFileSync(path.join(here, "../lib/mentora.json"), "utf8"));
const [agentArg, base = "http://localhost:3000"] = process.argv.slice(2);
if (!agentArg) throw new Error("Pass the agent address printed by devnet-demo.mjs");

const agent = new PublicKey(agentArg);
const contribution = PublicKey.findProgramAddressSync(
  [Buffer.from("contribution"), agent.toBuffer(), Buffer.from([0, 0])],
  new PublicKey(idl.address),
)[0].toBase58();

const post = async (text) => {
  const r = await fetch(`${base}/api/knowledge`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ contribution, text }),
  });
  return [r.status, await r.json()];
};
const expect = (name, ok, detail) => {
  console.log(`${ok ? "✔" : "✘"} ${name}`, ok ? "" : JSON.stringify(detail));
  if (!ok) process.exitCode = 1;
};

const home = await fetch(base);
const html = await home.text();
expect("home page renders", home.status === 200 && html.includes("Mentora"), home.status);

let [status, body] = await post("A different text than the one hashed on-chain");
expect("a text that does not match the on-chain hash is rejected", status === 400, [status, body]);

[status, body] = await post("How to negotiate an overdue debt...");
expect("the matching text is stored", status === 200 && body.ok, [status, body]);

const got = await (await fetch(`${base}/api/knowledge?contribution=${contribution}`)).json();
expect("the stored text can be read back", got.text === "How to negotiate an overdue debt...", got);

const missing = await fetch(`${base}/api/knowledge`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ contribution: agentArg, text: "x" }),
});
expect("an address that is not a contribution is rejected", missing.status >= 400, missing.status);
