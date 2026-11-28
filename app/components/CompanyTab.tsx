"use client";

// Company tab: publish agents, propose contributions and manage share changes.
import { BN } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { LAMPORTS, agentPda, assertProgramAccepts, contributionPda, pct, sha256, sol } from "@/lib/mentora";
import { useSession } from "@/lib/session";
import { Address, Badge, Button, Card, Field, Stat } from "./ui";

type Program = ReturnType<typeof useSession>["program"];
type AgentRow = Awaited<ReturnType<Program["account"]["agent"]["all"]>>[number];
type ContributionRow = Awaited<ReturnType<Program["account"]["contribution"]["all"]>>[number];

const PRECISION = new BN("1000000000000");

/**
 * Everything an expert has earned so far. `total_earned` on-chain only grows when the
 * contribution is settled (on a claim or a share change), so what accrued since then is added here.
 */
function earnedSoFar(agent: AgentRow, contribution: ContributionRow): BN {
  const c = contribution.account;
  if (!c.accepted) return new BN(0);
  const accrued = new BN(c.bps).mul(agent.account.accPerBps.sub(c.accSnapshot)).div(PRECISION);
  return c.totalEarned.add(accrued);
}

export function CompanyTab() {
  const { program, publicKey, version } = useSession();
  const [agents, setAgents] = useState<AgentRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    program.account.agent
      .all([{ memcmp: { offset: 8, bytes: publicKey.toBase58() } }])
      .then((rows) => {
        if (cancelled) return;
        rows.sort((a, b) => b.account.agentId.cmp(a.account.agentId));
        setAgents(rows);
        setLoadError(null);
      })
      .catch((e) => !cancelled && setLoadError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, [program, publicKey, version]);

  if (!publicKey) {
    return (
      <Card title="Company" hint="Connect a wallet on devnet to publish an agent and invite experts.">
        <p className="text-sm text-muted">
          A company publishes an AI agent, sets its price per use and proposes a revenue share to each expert who
          contributes knowledge.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PublishAgent />
      <Card title="My agents" hint="Read from the chain after every transaction.">
        {loadError && <p className="text-sm text-danger">Could not read the chain: {loadError}</p>}
        {!loadError && agents === null && <p className="text-sm text-muted">Loading…</p>}
        {agents?.length === 0 && <p className="text-sm text-muted">No agents yet. Publish the first one above.</p>}
        <div className="space-y-5">
          {agents?.map((agent) => (
            <AgentPanel key={agent.publicKey.toBase58()} agent={agent} />
          ))}
        </div>
      </Card>
    </div>
  );
}

function PublishAgent() {
  const { program, publicKey, run, tx } = useSession();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("0.005");
  const busy = tx?.phase === "sending";

  const lamports = Math.round(Number(price) * LAMPORTS);
  const valid = name.trim().length > 0 && name.trim().length <= 32 && Number.isFinite(lamports) && lamports > 0;

  async function publish() {
    if (!publicKey || !valid) return;
    const agentId = new BN(Date.now());
    const done = await run(`publish agent "${name.trim()}"`, () =>
      program.methods
        .registerAgent(agentId, name.trim(), new BN(lamports))
        .accountsPartial({ company: publicKey, agent: agentPda(publicKey, agentId) })
        .rpc(),
    );
    if (done) setName("");
  }

  return (
    <Card title="Publish agent" hint="Creates the agent on-chain. Clients pay this price for every question.">
      <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <Field
          label="Name"
          value={name}
          maxLength={32}
          placeholder="Debt Collection Advisor"
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          label="Price per use"
          suffix="SOL"
          type="number"
          min="0"
          step="0.001"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <Button onClick={publish} disabled={!valid || busy}>
          Publish agent
        </Button>
      </div>
    </Card>
  );
}

function AgentPanel({ agent }: { agent: AgentRow }) {
  const { program, publicKey, run, tx, version } = useSession();
  const [contributions, setContributions] = useState<ContributionRow[]>([]);
  const busy = tx?.phase === "sending";
  const a = agent.account;

  useEffect(() => {
    let cancelled = false;
    program.account.contribution
      .all([{ memcmp: { offset: 8, bytes: agent.publicKey.toBase58() } }])
      .then((rows) => {
        if (cancelled) return;
        rows.sort((x, y) => x.account.index - y.account.index);
        setContributions(rows);
      })
      .catch(() => !cancelled && setContributions([]));
    return () => {
      cancelled = true;
    };
  }, [program, agent.publicKey, version]);

  const claim = () =>
    publicKey &&
    run(`claim ${sol(a.companyPending)} SOL for the company`, () =>
      program.methods.claimCompany().accountsPartial({ company: publicKey, agent: agent.publicKey }).rpc(),
    );

  return (
    <div className="rounded-lg border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold">{a.name}</div>
          <Address value={agent.publicKey} />
        </div>
        <Button variant="secondary" onClick={claim} disabled={busy || a.companyPending.isZero()}>
          Claim {sol(a.companyPending)} SOL
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Stat label="Price" value={`${sol(a.priceLamports)} SOL`} />
        <Stat label="Paid uses" value={a.totalUses.toString()} />
        <Stat label="Revenue" value={`${sol(a.totalRevenue)} SOL`} />
        <Stat label="Experts' share" value={pct(a.expertBpsTotal)} />
        <Stat label="Company claimable" value={`${sol(a.companyPending)} SOL`} />
      </div>

      <h3 className="mt-5 text-sm font-semibold">Contributions</h3>
      {contributions.length === 0 && <p className="mt-1 text-sm text-muted">No experts yet.</p>}
      <div className="mt-2 space-y-3">
        {contributions.map((c) => (
          <ContributionRowView key={c.publicKey.toBase58()} agent={agent} contribution={c} />
        ))}
      </div>

      <ProposeContribution agent={agent} />
    </div>
  );
}

function ContributionRowView({ agent, contribution }: { agent: AgentRow; contribution: ContributionRow }) {
  const { program, publicKey, run, tx } = useSession();
  const [newPct, setNewPct] = useState("");
  const busy = tx?.phase === "sending";
  const c = contribution.account;
  const accounts = { agent: agent.publicKey, contribution: contribution.publicKey };
  const hasProposal = c.proposedBps > 0;
  const proposedByCompany = hasProposal && c.proposedBy.equals(agent.account.company);
  const newBps = Math.round(Number(newPct) * 100);
  const validBps = Number.isFinite(newBps) && newBps >= 1 && newBps <= 10_000;

  const propose = async () => {
    if (!publicKey || !validBps) return;
    const done = await run(`propose changing the share to ${pct(newBps)}`, () =>
      program.methods
        .proposeShareChange(newBps)
        .accountsPartial({ proposer: publicKey, ...accounts })
        .rpc(),
    );
    if (done) setNewPct("");
  };
  const accept = (label: string) =>
    publicKey &&
    run(label, () =>
      program.methods
        .acceptShareChange()
        .accountsPartial({ signer: publicKey, ...accounts })
        .rpc(),
    );
  // Approving your own proposal is checked against the program before any wallet prompt:
  // wallets block transactions that will fail, so the rejection would never be visible otherwise.
  const approveOwn = (label: string) =>
    publicKey &&
    run(label, async () => {
      const call = program.methods.acceptShareChange().accountsPartial({ signer: publicKey, ...accounts });
      await assertProgramAccepts(program.provider.connection, await call.instruction(), publicKey);
      return call.rpc();
    });
  const reject = () =>
    publicKey &&
    run("discard the proposed share change", () =>
      program.methods
        .rejectShareChange()
        .accountsPartial({ signer: publicKey, ...accounts })
        .rpc(),
    );

  return (
    <div className="rounded-lg bg-page p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>
          Expert <Address value={c.expert} />
        </span>
        <span className="font-semibold tabular-nums">{pct(c.bps)}</span>
        {c.accepted ? <Badge tone="ok">Accepted</Badge> : <Badge tone="wait">Waiting for the expert</Badge>}
        {c.accepted && <span className="text-muted">Earned {sol(earnedSoFar(agent, contribution))} SOL</span>}
      </div>

      {hasProposal && (
        <div className="mt-3 rounded-lg border border-wait/40 bg-wait/10 p-3">
          <div>
            Pending proposal: change the share from <b>{pct(c.bps)}</b> to <b>{pct(c.proposedBps)}</b>, proposed by{" "}
            {proposedByCompany ? "you (the company)" : "the expert"}. Payments keep using {pct(c.bps)} until the
            other party signs.
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {proposedByCompany ? (
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => approveOwn("approve your own proposal without the expert")}
                title="The program only accepts the expert's signature here"
              >
                Try to approve it myself
              </Button>
            ) : (
              <Button disabled={busy} onClick={() => accept(`accept the expert's proposal of ${pct(c.proposedBps)}`)}>
                Accept {pct(c.proposedBps)}
              </Button>
            )}
            <Button variant="secondary" disabled={busy} onClick={reject}>
              {proposedByCompany ? "Withdraw proposal" : "Reject"}
            </Button>
          </div>
          {proposedByCompany && (
            <p className="mt-2 text-muted">
              Only the expert can approve a change proposed by the company. Trying it yourself asks the program on
              devnet to execute the approval with your signature, and shows its answer.
            </p>
          )}
        </div>
      )}

      {c.accepted && !hasProposal && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Field
            label="Propose a new share"
            suffix="%"
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            value={newPct}
            placeholder="1"
            className="w-44"
            onChange={(e) => setNewPct(e.target.value)}
          />
          <Button variant="secondary" disabled={busy || !validBps} onClick={propose}>
            Propose change
          </Button>
        </div>
      )}
    </div>
  );
}

function ProposeContribution({ agent }: { agent: AgentRow }) {
  const { program, publicKey, run, tx } = useSession();
  const [expert, setExpert] = useState("");
  const [percent, setPercent] = useState("30");
  const [knowledge, setKnowledge] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const busy = tx?.phase === "sending";

  let expertKey: PublicKey | null = null;
  try {
    expertKey = expert.trim() ? new PublicKey(expert.trim()) : null;
  } catch {
    expertKey = null;
  }
  const bps = Math.round(Number(percent) * 100);
  const validBps = Number.isFinite(bps) && bps >= 1 && bps <= 10_000;
  const valid = expertKey !== null && validBps && knowledge.trim().length > 0;

  async function propose() {
    if (!publicKey || !expertKey || !valid) return;
    setNote(null);
    const text = knowledge.trim();
    let contribution: PublicKey | null = null;

    // Everything that can fail runs inside `run`, so the person always sees why.
    const done = await run(`propose a ${pct(bps)} share to the expert`, async () => {
      const hash = await sha256(text);
      // The contribution address depends on how many contributions the agent has right now.
      const fresh = await program.account.agent.fetch(agent.publicKey);
      const address = contributionPda(agent.publicKey, fresh.contributionsCount);
      contribution = address;
      return program.methods
        .proposeContribution(expertKey, hash, bps)
        .accountsPartial({ company: publicKey, agent: agent.publicKey, contribution: address })
        .rpc();
    });
    if (!done || !contribution) return;
    const contributionAddress = (contribution as PublicKey).toBase58();

    // The text stays off-chain; the server only stores it if it matches the on-chain hash.
    const response = await fetch("/api/knowledge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ contribution: contributionAddress, text }),
    });
    if (response.ok) {
      setExpert("");
      setKnowledge("");
    } else {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setNote(`The proposal is on-chain, but the knowledge text was not saved: ${body?.error ?? response.status}`);
    }
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">Propose contribution</h3>
      <p className="mt-1 text-sm text-muted">
        The share only takes effect when the expert accepts it with her own wallet. Only the SHA-256 hash of the
        knowledge goes on-chain.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_140px]">
        <Field
          label="Expert wallet"
          value={expert}
          placeholder="Solana address"
          onChange={(e) => setExpert(e.target.value)}
        />
        <Field
          label="Share"
          suffix="%"
          type="number"
          min="0.01"
          max="100"
          step="0.01"
          value={percent}
          onChange={(e) => setPercent(e.target.value)}
        />
      </div>
      {expert.trim() && !expertKey && <p className="mt-1 text-sm text-danger">That is not a valid Solana address.</p>}
      <label className="mt-3 block text-sm">
        <span className="mb-1 block font-medium">Knowledge contributed by the expert</span>
        <textarea
          value={knowledge}
          rows={4}
          placeholder="What the expert knows that the agent should use to answer…"
          onChange={(e) => setKnowledge(e.target.value)}
          className="w-full rounded-lg border border-line bg-page px-3 py-2 outline-none focus:border-accent"
        />
      </label>
      <div className="mt-3 flex items-center gap-3">
        <Button onClick={propose} disabled={!valid || busy}>
          Propose contribution
        </Button>
        {note && <span className="text-sm text-danger">{note}</span>}
      </div>
    </div>
  );
}
