"use client";

// One place that knows who is signing and how transactions are reported.
// Every tab reads the program, the signer and the transaction status from here.
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import type { PublicKey } from "@solana/web3.js";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { errorMessage, getProgram, getReadOnlyProgram, type MentoraProgram } from "./mentora";

export type TxState =
  | { phase: "sending"; label: string }
  | { phase: "confirmed"; label: string; signature: string }
  | { phase: "rejected"; label: string; error: string };

type Session = {
  /** Signs when a wallet is connected; read-only otherwise. */
  program: MentoraProgram;
  /** The connected account, or null. */
  publicKey: PublicKey | null;
  /** Grows after every confirmed transaction, so screens re-read the chain. */
  version: number;
  refresh: () => void;
  tx: TxState | null;
  /** Runs a transaction and reports its status. Resolves to the signature, or null if it failed. */
  run: (label: string, send: () => Promise<string>) => Promise<string | null>;
  clearTx: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const [version, setVersion] = useState(0);
  const [tx, setTx] = useState<TxState | null>(null);

  const program = useMemo(
    () => (wallet ? getProgram(connection, wallet) : getReadOnlyProgram(connection)),
    [connection, wallet],
  );

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const run = useCallback(
    async (label: string, send: () => Promise<string>) => {
      setTx({ phase: "sending", label });
      try {
        const signature = await send();
        setTx({ phase: "confirmed", label, signature });
        refresh();
        return signature;
      } catch (e) {
        setTx({ phase: "rejected", label, error: errorMessage(e) });
        return null;
      }
    },
    [refresh],
  );

  const value = useMemo<Session>(
    () => ({
      program,
      publicKey: wallet?.publicKey ?? null,
      version,
      refresh,
      tx,
      run,
      clearTx: () => setTx(null),
    }),
    [program, wallet, version, refresh, tx, run],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
