"use client";

// Client tab: pick an agent, pay for one question and read the answer.
// The payment is a real transaction: the program splits it and creates the receipt
// that the agent service checks before answering.
import { BN } from "@anchor-lang/core";
import type { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { explorerAddress, explorerTx, pct, receiptMessage, receiptPda, sol } from "@/lib/mentora";
import { useSession } from "@/lib/session";
import { TestAccountButton } from "./TestAccount";
import { Address, Button, Card, Stat } from "./ui";

type Program = ReturnType<typeof useSession>["program"];
type AgentRow = Awaited<ReturnType<Program["account"]["agent"]["all"]>>[number];

/** The agent shown first in the published demo, if configured. */
const FEATURED_AGENT = process.env.NEXT_PUBLIC_DEMO_AGENT ?? "";

type Paid = { agent: string; receipt: string; payment: string; price: BN; expertBps: number };
type Answer = Paid & { question: string; answer: string; sources: number };

/**
 * The question box starts filled in, so a first-time visitor can pay and ask with one click.
 * A greyed-out placeholder looked like a typed question and left the button disabled.
 */
const EXAMPLE_QUESTION = "A client owes us an invoice that is 4 months overdue. How should I open the conversation?";

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export function ClientTab() {
  const { program, publicKey, signMessage, run, tx, version } = useSession();
  const [agents, setAgents] = useState<AgentRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>(FEATURED_AGENT);
  const [question, setQuestion] = useState(EXAMPLE_QUESTION);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  /** A payment whose question has not been answered yet; it can be retried without paying again. */
  const [paid, setPaid] = useState<Paid | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const busy = tx?.phase === "sending" || asking;

  useEffect(() => {
    let cancelled = false;
    program.account.agent
      .all()
      .then((rows) => {
        if (cancelled) return;
        // Featured agent first, then the ones with experts, then the most used.
        const rank = (r: AgentRow) =>
          (r.publicKey.toBase58() === FEATURED_AGENT ? 2 : 0) + (r.account.expertBpsTotal > 0 ? 1 : 0);
        rows.sort((a, b) => rank(b) - rank(a) || b.account.totalUses.cmp(a.account.totalUses));
        setAgents(rows);
        setLoadError(null);
      })
      .catch((e) => !cancelled && setLoadError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, [program, version]);

  const agent = agents?.find((a) => a.publicKey.toBase58() === selected) ?? agents?.[0] ?? null;
  const trimmed = question.trim();
  const pendingForThisAgent = paid && agent && paid.agent === agent.publicKey.toBase58() ? paid : null;

  async function ask(payment: Paid, asked: string, signer: NonNullable<typeof signMessage>) {
    setAsking(true);
    setAskError(null);
    try {
      const signature = await signer(new TextEncoder().encode(receiptMessage(payment.receipt, asked)));
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          agent: payment.agent,
          receipt: payment.receipt,
          question: asked,
          signature: toBase64(signature),
        }),
      });
      const body = (await response.json().catch(() => null)) as { answer?: string; sources?: number; error?: string } | null;
      if (!response.ok || !body?.answer) {
        // 409 means the receipt is spent; anything else leaves it usable.
        if (response.status === 409) setPaid(null);
        setAskError(body?.error ?? `The agent service returned an error (${response.status}).`);
        return;
      }
      setAnswer({ ...payment, question: asked, answer: body.answer, sources: body.sources ?? 0 });
      setPaid(null);
      setQuestion("");
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setAskError(
        /reject/i.test(message)
          ? "You cancelled the signature. Your payment is safe: ask again with the same receipt."
          : message,
      );
    } finally {
      setAsking(false);
    }
  }

  async function payAndAsk() {
    if (!publicKey || !agent || !trimmed || !signMessage) return;
    setAnswer(null);
    setAskError(null);

    if (pendingForThisAgent) {
      await ask(pendingForThisAgent, trimmed, signMessage);
      return;
    }

    let payment: Paid | null = null;
    const signature = await run(`pay ${sol(agent.account.priceLamports)} SOL for one question`, async () => {
      // The receipt address depends on how many uses the agent has right now.
      const fresh = await program.account.agent.fetch(agent.publicKey);
      const receipt = receiptPda(agent.publicKey, fresh.totalUses);
      const sent = await program.methods
        .payUse()
        .accountsPartial({ client: publicKey, agent: agent.publicKey, receipt })
        .rpc();
      payment = {
        agent: agent.publicKey.toBase58(),
        receipt: receipt.toBase58(),
        payment: sent,
        price: fresh.priceLamports,
        expertBps: fresh.expertBpsTotal,
      };
      return sent;
    });
    if (!signature || !payment) return;
    setPaid(payment);
    await ask(payment, trimmed, signMessage);
  }

  return (
    <div className="space-y-5">
      <Card
        title="Ask an agent"
        hint="You pay per question. The program splits your payment between the company and the experts in the same transaction."
      >
        {loadError && <p className="text-sm text-danger">Could not read the chain: {loadError}</p>}
        {!loadError && agents === null && <p className="text-sm text-muted">Loading agents…</p>}
        {agents?.length === 0 && <p className="text-sm text-muted">No agents have been published yet.</p>}

        {agents && agents.length > 0 && agent && (
          <>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Available agents</span>
              <select
                value={agent.publicKey.toBase58()}
                onChange={(e) => {
                  setSelected(e.target.value);
                  setAnswer(null);
                  setAskError(null);
                }}
                className="w-full rounded-lg border border-line bg-page px-3 py-2 outline-none focus:border-accent"
              >
                {agents.map((a) => (
                  <option key={a.publicKey.toBase58()} value={a.publicKey.toBase58()}>
                    {a.account.name} — {sol(a.account.priceLamports)} SOL per question
                    {a.account.expertBpsTotal > 0 ? ` — experts earn ${pct(a.account.expertBpsTotal)}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl border border-line bg-page/60 p-4 sm:grid-cols-4">
              <Stat label="Price" value={`${sol(agent.account.priceLamports)} SOL`} />
              <Stat label="Experts' share" value={pct(agent.account.expertBpsTotal)} />
              <Stat label="Paid uses" value={agent.account.totalUses.toString()} />
              <Stat label="Agent account" value={<Address value={agent.publicKey} />} />
            </div>

            <label className="mt-4 block text-sm">
              <span className="mb-1 block font-medium">Your question</span>
              <span className="mb-1 block text-muted">An example is filled in. Edit it or ask your own.</span>
              <textarea
                value={question}
                rows={3}
                maxLength={2000}
                placeholder="Type your question for the agent"
                onChange={(e) => setQuestion(e.target.value)}
                className="w-full rounded-lg border border-line bg-page px-3 py-2 outline-none focus:border-accent"
              />
            </label>

            {publicKey ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button onClick={payAndAsk} disabled={busy || !trimmed || !signMessage}>
                  {asking
                    ? "The agent is answering…"
                    : pendingForThisAgent
                      ? "Ask with the receipt you already paid"
                      : `Pay ${sol(agent.account.priceLamports)} SOL and ask`}
                </Button>
                {pendingForThisAgent && (
                  <span className="text-sm text-muted">
                    You already paid for this question; it will not charge you again.
                  </span>
                )}
                {!signMessage && (
                  <span className="text-sm text-danger">This wallet cannot sign messages; try another wallet.</span>
                )}
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-line bg-page p-4 text-sm">
                <p className="font-medium">To pay for a question you need an account on Solana devnet.</p>
                <p className="mt-1 text-muted">
                  No wallet? Create a test account in one click. It is funded with devnet SOL, which has no real value.
                </p>
                <div className="mt-3">
                  <TestAccountButton />
                </div>
              </div>
            )}

            {askError && (
              <p role="alert" className="mt-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-sm">
                {askError}
              </p>
            )}
          </>
        )}
      </Card>

      {answer && <AnswerCard answer={answer} />}
    </div>
  );
}

function AnswerCard({ answer }: { answer: Answer }) {
  const { program } = useSession();
  const [experts, setExperts] = useState<{ expert: PublicKey; bps: number }[]>([]);

  useEffect(() => {
    let cancelled = false;
    program.account.contribution
      .all([{ memcmp: { offset: 8, bytes: answer.agent } }])
      .then((rows) => {
        if (cancelled) return;
        setExperts(
          rows.filter((r) => r.account.accepted).map((r) => ({ expert: r.account.expert, bps: r.account.bps })),
        );
      })
      .catch(() => !cancelled && setExperts([]));
    return () => {
      cancelled = true;
    };
  }, [program, answer.agent]);

  const toExperts = answer.price.muln(answer.expertBps).divn(10_000);
  const toCompany = answer.price.sub(toExperts);

  return (
    <Card title="Answer" hint={`You asked: ${answer.question}`}>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{answer.answer}</p>
      <p className="mt-2 text-xs text-muted">
        {answer.sources > 0
          ? `Based on the knowledge of ${answer.sources} expert${answer.sources === 1 ? "" : "s"}.`
          : "This agent has no expert knowledge loaded; the answer is general."}
      </p>

      <div className="mt-5 rounded-lg border border-ok/40 bg-ok/10 p-4 text-sm">
        <div className="font-display text-base font-semibold">Where your {sol(answer.price)} SOL went</div>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <div className="bg-ok" style={{ width: `${answer.expertBps / 100}%` }} />
          <div className="flex-1 bg-primary" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <Stat
            label={`Experts (${pct(answer.expertBps)})`}
            value={<span className="text-ok">{sol(toExperts)} SOL</span>}
          />
          <Stat label={`Company (${pct(10_000 - answer.expertBps)})`} value={`${sol(toCompany)} SOL`} />
        </div>
        {experts.length > 0 && (
          <ul className="mt-3 space-y-1">
            {experts.map((e) => (
              <li key={e.expert.toBase58()}>
                Expert <Address value={e.expert} /> earned{" "}
                <b>{sol(answer.price.muln(e.bps).divn(10_000))} SOL</b> ({pct(e.bps)}) from this question.
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-muted">
          The split was made by the program inside your payment. The company cannot withdraw the experts&apos; part or
          change their percentage without their signature.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
          <a href={explorerTx(answer.payment)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            View the payment on Solana Explorer
          </a>
          <a href={explorerAddress(answer.receipt)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            View the receipt account
          </a>
        </div>
      </div>
    </Card>
  );
}
