"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { explorerAddress, PROGRAM_ID, short } from "@/lib/mentora";
import { useSession } from "@/lib/session";
import { ClientTab } from "./ClientTab";
import { CompanyTab } from "./CompanyTab";
import { ExpertTab } from "./ExpertTab";
import { TestAccountBanner, TestAccountButton } from "./TestAccount";
import { Card, TxBanner } from "./ui";

// The wallet button reads browser-only state, so it is rendered on the client only.
const WalletButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false, loading: () => <div className="h-12 w-40 rounded-lg bg-line" /> },
);

const TABS = ["Client", "Expert", "Company"] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const { mode } = useSession();
  const [tab, setTab] = useState<Tab>("Client");

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">Mentora</h1>
            <span className="rounded-full bg-wait/15 px-2.5 py-0.5 text-xs font-semibold text-wait">
              Solana devnet
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Royalties for the people who teach AI agents. The split is enforced by{" "}
            <a
              href={explorerAddress(PROGRAM_ID)}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              program {short(PROGRAM_ID)}
            </a>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          {mode === "none" && <TestAccountButton />}
          {mode !== "test" && <WalletButton />}
        </div>
      </header>

      <TestAccountBanner />

      <nav className="mt-6 flex gap-1 border-b border-line" aria-label="Role">
        {TABS.map((name) => (
          <button
            key={name}
            onClick={() => setTab(name)}
            aria-current={tab === name ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              tab === name ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {name}
          </button>
        ))}
      </nav>

      <TxBanner />
      <main className="mt-5 space-y-5 pb-28">
        {tab === "Client" && <ClientTab />}
        {tab !== "Client" && mode === "test" ? (
          <Card title={tab} hint="This role needs a real wallet.">
            <p className="text-sm text-muted">
              The test account can only pay for questions. Exit the test account and connect a wallet on devnet to
              act as {tab === "Company" ? "a company" : "an expert"}.
            </p>
          </Card>
        ) : (
          <>
            {tab === "Expert" && <ExpertTab />}
            {tab === "Company" && <CompanyTab />}
          </>
        )}
      </main>
    </div>
  );
}
