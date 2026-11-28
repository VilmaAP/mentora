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
  { ssr: false, loading: () => <div className="h-[38px] w-36 rounded-[10px] bg-line" /> },
);

const TABS = [
  { name: "Client", hint: "Pay for a question" },
  { name: "Expert", hint: "Accept a share, claim royalties" },
  { name: "Company", hint: "Publish an agent, propose shares" },
] as const;
type Tab = (typeof TABS)[number]["name"];

const STEPS = [
  { title: "The expert signs", text: "A company proposes a share. It starts only when the expert accepts with her own wallet." },
  { title: "Every payment is split", text: "A client pays per question. The program splits the payment inside the same transaction." },
  { title: "Nobody can cut it alone", text: "Changing a share takes both signatures. The program rejects anything else." },
];

/** Two nodes joined by a line: knowledge passed on, and paid back. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="url(#mentora-mark)" />
      <path d="M9 22V11l7 7 7-7v11" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <defs>
        <linearGradient id="mentora-mark" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4a82f5" />
          <stop offset="1" stopColor="#1a3fa8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function App() {
  const { mode } = useSession();
  const [tab, setTab] = useState<Tab>("Client");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-bold tracking-tight">Mentora</span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            Solana devnet
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "none" && <TestAccountButton />}
          {mode !== "test" && <WalletButton />}
        </div>
      </header>

      <section className="mt-4">
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Royalties for the people who <span className="text-accent sm:whitespace-nowrap">teach AI agents</span>
        </h1>
        <p className="mt-3 max-w-2xl text-muted">
          An expert earns a share of every paid use of the agent she taught. The share is enforced by a{" "}
          <a
            href={explorerAddress(PROGRAM_ID)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink underline decoration-line underline-offset-4 hover:decoration-accent"
          >
            Solana program ({short(PROGRAM_ID)})
          </a>{" "}
          and cannot change without her signature.
        </p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rounded-xl border border-line bg-surface/70 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
                  {i + 1}
                </span>
                <span className="text-sm font-semibold">{step.title}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <TestAccountBanner />

      <nav className="mt-8 grid grid-cols-3 gap-1 rounded-xl border border-line bg-surface p-1" aria-label="Role">
        {TABS.map(({ name, hint }) => (
          <button
            key={name}
            onClick={() => setTab(name)}
            aria-current={tab === name ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-left transition-colors sm:px-4 ${
              tab === name ? "bg-primary text-white shadow" : "text-muted hover:bg-raised hover:text-ink"
            }`}
          >
            <span className="block text-sm font-semibold">{name}</span>
            <span className={`hidden text-xs sm:block ${tab === name ? "text-white/80" : "text-muted"}`}>{hint}</span>
          </button>
        ))}
      </nav>

      <TxBanner />
      <main className="mt-5 space-y-5 pb-24">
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

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-sm text-muted">
        <span>Mentora · built on Solana with a custom Anchor program</span>
        <span className="flex gap-5">
          <a href={explorerAddress(PROGRAM_ID)} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
            Program
          </a>
          <a href="https://github.com/VilmaAP/mentora" target="_blank" rel="noopener noreferrer" className="hover:text-ink">
            GitHub
          </a>
        </span>
      </footer>
    </div>
  );
}
