import type { BlockInvoice, SessionView } from "@wattify/shared";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";
import { InvoiceRefused, type Wallet } from "./wallet";

const TICK_MS = 5000;

export interface PaymentStats {
  payments: number;
  spentShannon: bigint;
  feesShannon: bigint;
  lastMs?: number;
}

const NO_PAYMENTS: PaymentStats = { payments: 0, spentShannon: 0n, feesShannon: 0n };

/** The household's power session, and the loop that pays for it from the wallet every tick. */
export function usePowerSession(wallet: Wallet | null) {
  const [session, setSession] = useState<SessionView | null>();
  const [stats, setStats] = useState(NO_PAYMENTS);
  const [error, setError] = useState<string>();

  useEffect(() => {
    api<{ session: SessionView | null }>("/sessions/active").then(
      (r) => setSession(r.session),
      (e: Error) => setError(e.message),
    );
  }, []);

  const sessionId = session?.id;
  useEffect(() => {
    if (!sessionId || !wallet) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let spent = 0n;
    // Payments stop when the screen sleeps, so keep it on while power is on.
    const wakeLock = navigator.wakeLock?.request("screen").catch(() => undefined);

    async function tick() {
      const started = Date.now();
      try {
        const { invoice } = await api<{ invoice: BlockInvoice | null }>(`/sessions/${sessionId}/next-invoice`, {});
        const paid = invoice && (await wallet!.pay(invoice, spent));
        if (paid) {
          spent += paid.amount;
          setStats((s) => ({
            payments: s.payments + 1,
            spentShannon: s.spentShannon + paid.amount,
            feesShannon: s.feesShannon + paid.fee,
            lastMs: paid.ms,
          }));
        }
        setError(undefined);
      } catch (e) {
        if (e instanceof InvoiceRefused) {
          stopped = true;
          setError(e.message);
          void api(`/sessions/${sessionId}/stop`, {}).finally(() => setSession(null));
          return;
        }
        if (e instanceof ApiError && e.status === 404) {
          stopped = true;
          setSession(null);
          return;
        }
        setError((e as Error).message);
      }
      if (!stopped) timer = setTimeout(tick, Math.max(0, started + TICK_MS - Date.now()));
    }

    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      void wakeLock?.then((lock) => lock?.release());
    };
  }, [sessionId, wallet]);

  const start = useCallback(async (appliance: SessionView["appliance"]) => {
    setError(undefined);
    try {
      const next = await api<SessionView>("/sessions", { appliance });
      setSession((current) => {
        if (current?.id !== next.id) setStats(NO_PAYMENTS);
        return next;
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const stop = useCallback(async () => {
    if (!sessionId) return;
    try {
      await api(`/sessions/${sessionId}/stop`, {});
      setSession(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [sessionId]);

  return { session, stats, error, start, stop };
}
