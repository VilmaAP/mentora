"use client";

// One place that knows who is signing and how transactions are reported.
// Every tab reads the program, the signer and the transaction status from here.
//
// There are two ways to sign:
//   - "wallet": a browser wallet such as Phantom, through the wallet adapter.
//   - "test":   a throwaway keypair kept in this browser, funded with devnet SOL by /api/faucet.
//               It exists so anyone can try the paid flow without installing a wallet.
import { useAnchorWallet, useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Keypair, type PublicKey, Transaction, type VersionedTransaction } from "@solana/web3.js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import nacl from "tweetnacl";
import { errorMessage, getProgram, getReadOnlyProgram, type MentoraProgram, type SignerWallet } from "./mentora";

export type TxState =
  | { phase: "sending"; label: string }
  | { phase: "confirmed"; label: string; signature: string }
  | { phase: "rejected"; label: string; error: string };

type Session = {
  /** Signs when there is a signer; read-only otherwise. */
  program: MentoraProgram;
  /** The account that signs, or null. */
  publicKey: PublicKey | null;
  /** Where the signature comes from. */
  mode: "wallet" | "test" | "none";
  /** Signs a text message with the current signer. Null when the signer cannot do it. */
  signMessage: ((message: Uint8Array) => Promise<Uint8Array>) | null;
  /** Grows after every confirmed transaction, so screens re-read the chain. */
  version: number;
  refresh: () => void;
  tx: TxState | null;
  /** Runs a transaction and reports its status. Resolves to the signature, or null if it failed. */
  run: (label: string, send: () => Promise<string>) => Promise<string | null>;
  clearTx: () => void;
  /** Shows a status that did not come from `run` (for example, a failed faucet request). */
  report: (state: TxState) => void;
  /** Creates (or reuses) the test account and makes it the signer. Returns its address. */
  startTestAccount: () => PublicKey;
  /** Stops using the test account. The key stays in this browser so its balance is not lost. */
  leaveTestAccount: () => void;
};

const SessionContext = createContext<Session | null>(null);

const KEY_STORAGE = "mentora.testAccount.secretKey";
const ACTIVE_STORAGE = "mentora.testAccount.active";

function readStoredKeypair(): Keypair | null {
  try {
    const raw = window.localStorage.getItem(KEY_STORAGE);
    return raw ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[])) : null;
  } catch {
    return null;
  }
}

function remember(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse storage; the test account then lasts until the page is closed.
  }
}

/** Wraps a keypair in the wallet shape Anchor expects. */
function keypairWallet(keypair: Keypair): SignerWallet {
  const sign = <T extends Transaction | VersionedTransaction>(transaction: T): T => {
    if (transaction instanceof Transaction) transaction.partialSign(keypair);
    else transaction.sign([keypair]);
    return transaction;
  };
  return {
    publicKey: keypair.publicKey,
    signTransaction: async (transaction) => sign(transaction),
    signAllTransactions: async (transactions) => transactions.map(sign),
  };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const anchorWallet = useAnchorWallet();
  const { signMessage: walletSignMessage } = useWallet();
  const [testKeypair, setTestKeypair] = useState<Keypair | null>(null);
  const [version, setVersion] = useState(0);
  const [tx, setTx] = useState<TxState | null>(null);

  // Restore the test account after a reload. It runs after hydration because the
  // server-rendered page cannot know what this browser has stored.
  useEffect(() => {
    let active = false;
    try {
      active = window.localStorage.getItem(ACTIVE_STORAGE) === "1";
    } catch {
      active = false;
    }
    const stored = active ? readStoredKeypair() : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage
    if (stored) setTestKeypair(stored);
  }, []);

  const mode: Session["mode"] = testKeypair ? "test" : anchorWallet ? "wallet" : "none";

  const program = useMemo(() => {
    if (testKeypair) return getProgram(connection, keypairWallet(testKeypair));
    if (anchorWallet) return getProgram(connection, anchorWallet);
    return getReadOnlyProgram(connection);
  }, [connection, anchorWallet, testKeypair]);

  const publicKey = testKeypair?.publicKey ?? anchorWallet?.publicKey ?? null;

  const signMessage = useMemo<Session["signMessage"]>(() => {
    if (testKeypair) return async (message) => nacl.sign.detached(message, testKeypair.secretKey);
    return walletSignMessage ?? null;
  }, [testKeypair, walletSignMessage]);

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

  const startTestAccount = useCallback(() => {
    const keypair = readStoredKeypair() ?? Keypair.generate();
    remember(KEY_STORAGE, JSON.stringify(Array.from(keypair.secretKey)));
    remember(ACTIVE_STORAGE, "1");
    setTestKeypair(keypair);
    return keypair.publicKey;
  }, []);

  const leaveTestAccount = useCallback(() => {
    remember(ACTIVE_STORAGE, null);
    setTestKeypair(null);
  }, []);

  const value = useMemo<Session>(
    () => ({
      program,
      publicKey,
      mode,
      signMessage,
      version,
      refresh,
      tx,
      run,
      clearTx: () => setTx(null),
      report: setTx,
      startTestAccount,
      leaveTestAccount,
    }),
    [program, publicKey, mode, signMessage, version, refresh, tx, run, startTestAccount, leaveTestAccount],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside SessionProvider");
  return session;
}
