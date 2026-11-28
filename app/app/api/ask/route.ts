// Agent service. It answers a question only if:
//   1. a payment receipt for this agent exists on-chain,
//   2. the person asking proves with a signature that the receipt is theirs, and
//   3. the receipt has not been used before.
// The answer is built from the knowledge of the experts who accepted their contribution.
import crypto from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { Connection, PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";
import { RPC_URL, getReadOnlyProgram, receiptMessage } from "@/lib/mentora";
import { knowledge, usedReceipts } from "@/lib/store";

export const maxDuration = 120;

const MAX_QUESTION_LENGTH = 2000;
/**
 * Spending guards. The model is paid for by whoever runs this server, and on devnet a
 * question costs the asker nothing real, so the server caps how much it will answer.
 */
/** No daily cap unless DAILY_ANSWER_LIMIT is set: during judging, a cap could lock a judge out. */
const DAILY_ANSWER_LIMIT = Number(process.env.DAILY_ANSWER_LIMIT) || null;
/** Covers a short answer plus the model's own reasoning; a hard ceiling on the cost of one answer. */
const MAX_ANSWER_TOKENS = 3000;
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function signedBy(owner: PublicKey, message: string, signatureBase64: string): boolean {
  try {
    const key = crypto.createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, owner.toBuffer()]),
      format: "der",
      type: "spki",
    });
    return crypto.verify(null, Buffer.from(message, "utf8"), key, Buffer.from(signatureBase64, "base64"));
  } catch {
    return false;
  }
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function parseKey(value: string): PublicKey | null {
  try {
    return new PublicKey(value);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      agent?: string;
      receipt?: string;
      question?: string;
      signature?: string;
    } | null;
    const question = body?.question?.trim() ?? "";
    if (!body?.agent || !body.receipt || !question || !body.signature) {
      return fail("Missing agent, receipt, question or signature", 400);
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      return fail(`The question is longer than ${MAX_QUESTION_LENGTH} characters`, 400);
    }
    const agentKey = parseKey(body.agent);
    const receiptKey = parseKey(body.receipt);
    if (!agentKey || !receiptKey) return fail("Invalid agent or receipt address", 400);

    const program = getReadOnlyProgram(new Connection(RPC_URL, "confirmed"));

    // 1. The receipt exists on-chain.
    const paid = await program.account.receipt.fetchNullable(receiptKey);
    if (!paid) return fail("There is no payment receipt at that address", 402);

    // 2. It belongs to this agent.
    if (!paid.agent.equals(agentKey)) return fail("That receipt was paid to a different agent", 402);

    // 3. The person asking is the one who paid. The signature covers the question as it was sent.
    if (!signedBy(paid.client, receiptMessage(body.receipt, body.question ?? ""), body.signature)) {
      return fail("The signature does not belong to the wallet that paid this receipt", 403);
    }

    // 4. Each receipt is worth one question.
    if (await usedReceipts.get(body.receipt)) {
      return fail("This receipt was already used for another question", 409);
    }

    // 5. Optional daily budget. The receipt stays valid for later.
    if (DAILY_ANSWER_LIMIT !== null) {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      if ((await usedReceipts.countSince(dayAgo)) >= DAILY_ANSWER_LIMIT) {
        return fail(
          "This demo reached its daily limit of answers. Your receipt is still valid; please try again tomorrow.",
          429,
        );
      }
    }

    // Knowledge of the experts whose contribution is accepted on this agent.
    const agentAccount = await program.account.agent.fetch(agentKey);
    const contributions = await program.account.contribution.all([
      { memcmp: { offset: 8, bytes: agentKey.toBase58() } },
    ]);
    const texts = await Promise.all(
      contributions.filter((c) => c.account.accepted).map((c) => knowledge.get(c.publicKey.toBase58())),
    );
    const sources = texts.filter((t): t is string => Boolean(t));

    const system = [
      `You are "${agentAccount.name}", an AI agent run by a company. You answer its clients' questions clearly and concretely.`,
      "Answer in the language the question is written in.",
      sources.length
        ? "Your judgment comes from knowledge contributed by the company's experts, given below. Base your answer on it. If the question is not covered by that knowledge, say so instead of making something up.\n\n" +
          sources.map((t, i) => `<expert_knowledge expert="${i + 1}">\n${t}\n</expert_knowledge>`).join("\n\n")
        : "No expert knowledge has been loaded for this agent yet. Answer from general knowledge and say clearly that you are doing so.",
      "Keep the answer short: a few sentences, or a short numbered list when the question asks for steps.",
      "Your answer is shown as plain text, so write plain text: no Markdown, no asterisks for emphasis, no headings.",
    ].join("\n\n");

    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: MAX_ANSWER_TOKENS,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: question }],
    });
    if (response.stop_reason === "max_tokens") {
      return fail("The answer was too long for this demo. Your receipt is still valid; try a more specific question.", 422);
    }
    if (response.stop_reason === "refusal") {
      return fail("The model declined to answer this question. Your receipt is still valid; try another question.", 422);
    }
    const answer = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
    if (!answer) {
      return fail("The model returned an empty answer. Your receipt is still valid; please try again.", 502);
    }

    // The receipt is marked as used only now, so a failed answer never costs the client a payment.
    const recorded = await usedReceipts.add(body.receipt, { question, answer, at: new Date().toISOString() });
    if (!recorded) return fail("This receipt was already used for another question", 409);

    return NextResponse.json({ answer, sources: sources.length });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return fail("The agent's model credential (ANTHROPIC_API_KEY) is missing or invalid on the server. Your receipt is still valid.", 500);
    }
    if (e instanceof Anthropic.RateLimitError) {
      return fail("The model is busy. Your receipt is still valid; try again in a few seconds.", 429);
    }
    if (e instanceof Anthropic.APIError) {
      return fail(`The model returned an error (${e.status ?? "network"}). Your receipt is still valid; please try again.`, 502);
    }
    const message = e instanceof Error ? e.message : String(e);
    if (/apiKey|authToken|authentication/i.test(message)) {
      return fail("The agent's model credential (ANTHROPIC_API_KEY) is not configured on the server. Your receipt is still valid.", 500);
    }
    return fail(message, 500);
  }
}
