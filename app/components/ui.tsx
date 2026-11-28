"use client";

// Small shared pieces of the interface.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { explorerAddress, explorerTx, short } from "@/lib/mentora";
import { useSession } from "@/lib/session";

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_12px_32px_-18px_rgba(0,0,0,0.7)] sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" };

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  const styles = {
    primary: "bg-primary text-white shadow-sm hover:bg-primary-strong",
    secondary: "border border-line bg-raised text-ink hover:border-accent/60",
    danger: "border border-danger/40 text-danger hover:bg-danger/10",
  }[variant];
  return (
    <button
      {...props}
      className={`rounded-[10px] px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    />
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; suffix?: string };

export function Field({ label, suffix, className = "", ...props }: FieldProps) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block font-medium">{label}</span>
      <span className="flex items-center gap-2">
        <input
          {...props}
          className="w-full rounded-lg border border-line bg-page px-3 py-2 outline-none focus:border-accent"
        />
        {suffix && <span className="shrink-0 text-muted">{suffix}</span>}
      </span>
    </label>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1 text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export function Address({ value }: { value: { toString(): string } }) {
  return (
    <a
      href={explorerAddress(value.toString())}
      target="_blank"
      rel="noopener noreferrer"
      title={value.toString()}
      className="font-mono text-sm underline decoration-line underline-offset-2 hover:decoration-accent"
    >
      {short(value.toString())}
    </a>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "wait" | "info"; children: ReactNode }) {
  const styles = {
    ok: "bg-ok/15 text-ok",
    wait: "bg-wait/15 text-wait",
    info: "bg-accent/10 text-accent",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles}`}>{children}</span>;
}

/** Status of the last transaction: sending, confirmed or rejected, with a link to the explorer. */
export function TxBanner() {
  const { tx, clearTx } = useSession();
  if (!tx) return null;
  const tone =
    tx.phase === "confirmed"
      ? "border-ok bg-raised"
      : tx.phase === "rejected"
        ? "border-danger bg-raised"
        : "border-line bg-raised";
  const titleTone = tx.phase === "confirmed" ? "text-ok" : tx.phase === "rejected" ? "text-danger" : "";
  return (
    <div
      role="status"
      className={`fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl items-start justify-between gap-4 rounded-xl border-2 p-4 text-sm shadow-2xl ${tone}`}
    >
      <div>
        <div className={`font-semibold ${titleTone}`}>
          {tx.phase === "sending" && `Sending: ${tx.label}…`}
          {tx.phase === "confirmed" && `Confirmed: ${tx.label}`}
          {tx.phase === "rejected" && `Rejected: ${tx.label}`}
        </div>
        {tx.phase === "sending" && <div className="mt-1 text-muted">Approve it in your wallet if asked.</div>}
        {tx.phase === "rejected" && <div className="mt-1">{tx.error}</div>}
        {tx.phase === "confirmed" && (
          <a
            href={explorerTx(tx.signature)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block underline underline-offset-2"
          >
            View transaction on Solana Explorer
          </a>
        )}
      </div>
      {tx.phase !== "sending" && (
        <button onClick={clearTx} className="text-muted hover:text-ink" aria-label="Dismiss">
          ✕
        </button>
      )}
    </div>
  );
}
