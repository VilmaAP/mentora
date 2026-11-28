"use client";

// "Try without a wallet": a throwaway account kept in this browser and funded with devnet SOL,
// so anyone can go through the paid flow without installing anything.
import { useConnection } from "@solana/wallet-adapter-react";
import type { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { sol } from "@/lib/mentora";
import { useSession } from "@/lib/session";
import { Address, Button } from "./ui";

const UNAVAILABLE = "Test accounts are used up for now; connect your own wallet on devnet.";

/** Asks the faucet for funds if the account is empty, and waits until they arrive. */
function useFunding() {
  const { connection } = useConnection();
  const { refresh } = useSession();
  const [funding, setFunding] = useState(false);

  /** Resolves to null when the account has funds, or to the reason it could not be funded. */
  async function fund(address: PublicKey): Promise<string | null> {
    setFunding(true);
    try {
      if ((await connection.getBalance(address, "confirmed")) === 0) {
        const response = await fetch("/api/faucet", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ address: address.toBase58() }),
        });
        // 409 means this account was funded before; whatever it has left is what there is.
        if (!response.ok && response.status !== 409) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          return response.status === 429 || response.status === 503 ? UNAVAILABLE : (body?.error ?? UNAVAILABLE);
        }
      }
      refresh();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    } finally {
      setFunding(false);
    }
  }

  return { fund, funding };
}

export function TestAccountButton() {
  const { mode, startTestAccount, leaveTestAccount, report } = useSession();
  const { fund, funding } = useFunding();

  if (mode === "test") return null;

  async function start() {
    const address = startTestAccount();
    const problem = await fund(address);
    if (problem) {
      // Without funds the test account is useless: step back so the wallet button stays the way in.
      // The reason goes to the shared status banner, because this button is gone once the mode changes.
      leaveTestAccount();
      report({ phase: "rejected", label: "create a test account", error: problem });
    }
  }

  return (
    <Button variant="secondary" onClick={start} disabled={funding}>
      {funding ? "Creating your test account…" : "Try without a wallet"}
    </Button>
  );
}

/** Shown while the test account is the signer. */
export function TestAccountBanner() {
  const { connection } = useConnection();
  const { mode, publicKey, leaveTestAccount, version } = useSession();
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    if (mode !== "test" || !publicKey) return;
    let cancelled = false;
    connection
      .getBalance(publicKey, "confirmed")
      .then((lamports) => !cancelled && setBalance(lamports))
      .catch(() => !cancelled && setBalance(null));
    return () => {
      cancelled = true;
    };
  }, [connection, mode, publicKey, version]);

  if (mode !== "test" || !publicKey) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-wait/40 bg-wait/10 px-4 py-3 text-sm">
      <div>
        <span className="font-semibold">Test account on devnet, no real value.</span>{" "}
        <Address value={publicKey} />
        {balance !== null && (
          <span className="text-muted"> · {balance === 0 ? "getting devnet SOL…" : `${sol(balance)} SOL`}</span>
        )}
        <div className="text-muted">It can pay for questions in the Client tab. Company and Expert need a real wallet.</div>
      </div>
      <Button variant="secondary" onClick={leaveTestAccount}>
        Exit test account
      </Button>
    </div>
  );
}
