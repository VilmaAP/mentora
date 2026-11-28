"use client";

// Expert tab: review proposals, accept a share, claim royalties, answer share changes and transfer the share.
import { BN } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { assertProgramAccepts, pct, sol } from "@/lib/mentora";
import { useSession } from "@/lib/session";
import { Address, Badge, Button, Card, Field, Stat } from "./ui";

type Program = ReturnType<typeof useSession>["program"];
type ContributionRow = Awaited<ReturnType<Program["account"]["contribution"]["all"]>>[number];
type AgentAccount = Awaited<ReturnType<Program["account"]["agent"]["fetch"]>>;
type Row = { contribution: ContributionRow; agent: AgentAccount };

const PRECISION = new BN("1000000000000");

/** Royalties the expert can claim right now: what is settled plus what accrued since the last settlement. */
function claimable(row: Row): BN {
  const c = row.contribution.account;
  if (!c.accepted) return new BN(0);
  const accrued = new BN(c.bps).mul(row.agent.accPerBps.sub(c.accSnapshot)).div(PRECISION);
  return c.pending.add(accrued);
}

export function ExpertTab() {
  const { program, publicKey, version } = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    (async () => {
      // `expert` sits after the discriminator (8), the agent (32) and the index (2).
      const contributions = await program.account.contribution.all([
        { memcmp: { offset: 42, bytes: publicKey.toBase58() } },
      ]);
      const agents = await program.account.agent.fetchMultiple(contributions.map((c) => c.account.agent));
      const found: Row[] = [];
      contributions.forEach((contribution, i) => {
        const agent = agents[i];
        if (agent) found.push({ contribution, agent });
      });
      if (!cancelled) {
        setRows(found);
        setLoadError(null);
      }
    })().catch((e) => !cancelled && setLoadError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, [program, publicKey, version]);

  if (!publicKey) {
    return (
      <Card title="Expert" hint="Connect the wallet a company used when it proposed your contribution.">
        <p className="text-sm text-muted">
          An expert reviews the proposal, accepts her share with her own signature and earns it on every paid use.
          Nobody can lower that share without her signature.
        </p>
      </Card>
    );
  }

  const proposals = rows?.filter((r) => !r.contribution.account.accepted) ?? [];
  const shares = rows?.filter((r) => r.contribution.account.accepted) ?? [];

  return (
    <div className="space-y-5">
      {loadError && <p className="text-sm text-danger">Could not read the chain: {loadError}</p>}

      <Card title="Proposals for me" hint="A proposal has no effect until you accept it with this wallet.">
        {rows === null && !loadError && <p className="text-sm text-muted">Loading…</p>}
        {rows !== null && proposals.length === 0 && <p className="text-sm text-muted">No pending proposals.</p>}
        <div className="space-y-4">
          {proposals.map((row) => (
            <Proposal key={row.contribution.publicKey.toBase58()} row={row} />
          ))}
        </div>
      </Card>

      <Card title="My shares" hint="Your percentage of every paid use, enforced by the program.">
        {rows !== null && shares.length === 0 && <p className="text-sm text-muted">No accepted shares yet.</p>}
        <div className="space-y-4">
          {shares.map((row) => (
            <Share key={row.contribution.publicKey.toBase58()} row={row} />
          ))}
        </div>
      </Card>
    </div>
  );
}

function Proposal({ row }: { row: Row }) {
  const { program, publicKey, run, tx } = useSession();
  const [text, setText] = useState<string | null | undefined>(undefined);
  const busy = tx?.phase === "sending";
  const c = row.contribution.account;
  const address = row.contribution.publicKey.toBase58();

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/knowledge?contribution=${address}`)
      .then((r) => r.json())
      .then((body: { text: string | null }) => !cancelled && setText(body.text))
      .catch(() => !cancelled && setText(null));
    return () => {
      cancelled = true;
    };
  }, [address]);

  const accept = () =>
    publicKey &&
    run(`accept a ${pct(c.bps)} share of "${row.agent.name}"`, () =>
      program.methods
        .acceptContribution()
        .accountsPartial({ expert: publicKey, agent: c.agent, contribution: row.contribution.publicKey })
        .rpc(),
    );

  return (
    <div className="rounded-lg border border-line p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-semibold">{row.agent.name}</span>
        <span>
          Company <Address value={row.agent.company} />
        </span>
        <Badge tone="wait">Waiting for you</Badge>
      </div>
      <p className="mt-2">
        The company offers you <b>{pct(c.bps)}</b> of every paid use ({sol(row.agent.priceLamports)} SOL per use) for
        this knowledge:
      </p>
      <blockquote className="mt-2 whitespace-pre-wrap rounded-lg bg-page p-3">
        {text === undefined && <span className="text-muted">Loading the text…</span>}
        {text === null && (
          <span className="text-muted">
            The company has not uploaded the text for this proposal. Only its hash is on-chain.
          </span>
        )}
        {text}
      </blockquote>
      <div className="mt-3">
        <Button onClick={accept} disabled={busy}>
          Accept {pct(c.bps)}
        </Button>
      </div>
    </div>
  );
}

function Share({ row }: { row: Row }) {
  const { program, publicKey, run, tx } = useSession();
  const [newPct, setNewPct] = useState("");
  const [destination, setDestination] = useState("");
  const busy = tx?.phase === "sending";
  const c = row.contribution.account;
  const accounts = { agent: c.agent, contribution: row.contribution.publicKey };
  const pending = claimable(row);
  const hasProposal = c.proposedBps > 0;
  const proposedByCompany = hasProposal && c.proposedBy.equals(row.agent.company);
  const newBps = Math.round(Number(newPct) * 100);
  const validBps = Number.isFinite(newBps) && newBps >= 1 && newBps <= 10_000;

  let destinationKey: PublicKey | null = null;
  try {
    destinationKey = destination.trim() ? new PublicKey(destination.trim()) : null;
  } catch {
    destinationKey = null;
  }

  const claim = () =>
    publicKey &&
    run(`claim ${sol(pending)} SOL in royalties`, () =>
      program.methods
        .claimExpert()
        .accountsPartial({ expert: publicKey, ...accounts })
        .rpc(),
    );
  const propose = async () => {
    if (!publicKey || !validBps) return;
    const done = await run(`propose changing your share to ${pct(newBps)}`, () =>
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
  // Checked against the program before any wallet prompt; see the same note in CompanyTab.
  const approveOwn = (label: string) =>
    publicKey &&
    run(label, async () => {
      const call = program.methods.acceptShareChange().accountsPartial({ signer: publicKey, ...accounts });
      await assertProgramAccepts(program.provider.connection, await call.instruction(), publicKey);
      return call.rpc();
    });
  const reject = (label: string) =>
    publicKey &&
    run(label, () =>
      program.methods
        .rejectShareChange()
        .accountsPartial({ signer: publicKey, ...accounts })
        .rpc(),
    );
  const transfer = async () => {
    if (!publicKey || !destinationKey) return;
    const done = await run("transfer your share to another wallet", () =>
      program.methods
        .transferShare(destinationKey)
        .accountsPartial({ expert: publicKey, contribution: row.contribution.publicKey })
        .rpc(),
    );
    if (done) setDestination("");
  };

  return (
    <div className="rounded-lg border border-line p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold">{row.agent.name}</span>
          <span>
            Company <Address value={row.agent.company} />
          </span>
          <Badge tone="ok">Accepted</Badge>
        </div>
        <Button onClick={claim} disabled={busy || pending.isZero()}>
          Claim {sol(pending)} SOL
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="My share" value={pct(c.bps)} />
        <Stat label="Paid uses of the agent" value={row.agent.totalUses.toString()} />
        <Stat label="Claimable now" value={`${sol(pending)} SOL`} />
        <Stat label="Claimed so far" value={`${sol(c.totalEarned.sub(c.pending))} SOL`} />
      </div>

      <h3 className="mt-5 font-semibold">Proposed changes</h3>
      {!hasProposal && <p className="mt-1 text-muted">No pending change. Your share stays at {pct(c.bps)}.</p>}
      {hasProposal && (
        <div className="mt-2 rounded-lg border border-wait/40 bg-wait/10 p-3">
          <div>
            {proposedByCompany ? "The company proposes" : "You proposed"} changing your share from <b>{pct(c.bps)}</b>{" "}
            to <b>{pct(c.proposedBps)}</b>. Payments keep using {pct(c.bps)} until the other party signs.
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {proposedByCompany ? (
              <>
                <Button disabled={busy} onClick={() => accept(`accept changing your share to ${pct(c.proposedBps)}`)}>
                  Accept {pct(c.proposedBps)}
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => reject("reject the company's proposal")}>
                  Reject
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => approveOwn("approve your own proposal without the company")}
                  title="The program only accepts the company's signature here"
                >
                  Try to approve it myself
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => reject("withdraw your proposal")}>
                  Withdraw proposal
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {!hasProposal && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Field
            label="Propose a new share"
            suffix="%"
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            value={newPct}
            placeholder="40"
            className="w-44"
            onChange={(e) => setNewPct(e.target.value)}
          />
          <Button variant="secondary" disabled={busy || !validBps} onClick={propose}>
            Propose change
          </Button>
        </div>
      )}

      <h3 className="mt-5 font-semibold">Transfer share</h3>
      <p className="mt-1 text-muted">
        Hands this share, including unclaimed royalties, to another wallet. You stop earning from it. This cannot be
        undone from this wallet.
      </p>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <Field
          label="Destination wallet"
          value={destination}
          placeholder="Solana address"
          className="min-w-64 flex-1"
          onChange={(e) => setDestination(e.target.value)}
        />
        <Button variant="danger" disabled={busy || !destinationKey} onClick={transfer}>
          Transfer share
        </Button>
      </div>
      {destination.trim() && !destinationKey && (
        <p className="mt-1 text-danger">That is not a valid Solana address.</p>
      )}
    </div>
  );
}
