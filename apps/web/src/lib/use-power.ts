import type { BlockInvoice, SessionView } from "@wattify/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { InvoiceRefused, LimitReached, type Payment, type Wallet } from "./wallet";

const TICK_MS = 5000;
const FEED = 20;

export interface PowerStats {
  paidShannon: bigint;
  feesShannon: bigint;
  payments: number;
  /** This page's payments, newest first. */
  recent: Payment[];
}

// A session resumed after a reload starts from what the api has already been paid.
const statsOf = (s: SessionView): PowerStats => ({
  paidShannon: BigInt(s.paidShannon),
  feesShannon: 0n,
  payments: s.payments,
  recent: [],
});

/** The household's power session, and the loop that pays for it from the wallet every tick. */
export function usePowerSession(wallet: Wallet | null, capPerSession: bigint) {
  const [session, setSession] = useState<SessionView | null>();
  const [stats, setStats] = useState<PowerStats>();
  const [error, setError] = useState<string>();
  // Read by the payment loop between renders.
  const paid = useRef(0n);
  const cap = useRef(capPerSession);
  useEffect(() => {
    cap.current = capPerSession;
  }, [capPerSession]);

  const show = useCallback((next: SessionView | null) => {
    paid.current = next ? BigInt(next.paidShannon) : 0n;
    setStats(next ? statsOf(next) : undefined);
    setSession(next);
  }, []);

  useEffect(() => {
    api<{ session: SessionView | null }>("/sessions/active").then(
      (r) => show(r.session),
      (e: Error) => setError(e.message),
    );
  }, [show]);

  const sessionId = session?.id;
  useEffect(() => {
    if (!sessionId || !wallet) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    // Payments stop when the screen sleeps, so keep it on while power is on.
    const wakeLock = navigator.wakeLock?.request("screen").catch(() => undefined);

    const end = (message: string) => {
      stopped = true;
      setError(message);
      void api(`/sessions/${sessionId}/stop`, {}).finally(() => show(null));
    };

    async function tick() {
      const started = Date.now();
      try {
        const { invoice } = await api<{ invoice: BlockInvoice | null }>(`/sessions/${sessionId}/next-invoice`, {});
        const payment = invoice && (await wallet!.pay(invoice, paid.current, cap.current));
        if (payment) {
          paid.current += payment.amount;
          setStats((s) => ({
            paidShannon: paid.current,
            feesShannon: (s?.feesShannon ?? 0n) + payment.fee,
            payments: (s?.payments ?? 0) + 1,
            recent: [payment, ...(s?.recent ?? [])].slice(0, FEED),
          }));
        }
        setError(undefined);
      } catch (e) {
        // The api refuses with 409 when its copy of the limit is reached first.
        if (e instanceof LimitReached || (e instanceof ApiError && e.status === 409)) {
          return end("Power stopped: this session reached your spending limit. You can change it in Settings.");
        }
        if (e instanceof InvoiceRefused) return end(`Power stopped to protect your money. ${e.message}`);
        if (e instanceof ApiError && e.status === 404) {
          stopped = true;
          return show(null);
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
  }, [sessionId, wallet, show]);

  /** Starts power with these appliances on, or changes what is on in the running session. */
  const start = useCallback(
    async (appliances: string[]) => {
      setError(undefined);
      try {
        const next = await api<SessionView>("/sessions", { appliances });
        if (next.id === sessionId) setSession(next);
        else show(next);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [sessionId, show],
  );

  const stop = useCallback(async () => {
    if (!sessionId) return;
    try {
      await api(`/sessions/${sessionId}/stop`, {});
      show(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [sessionId, show]);

  return { session, stats, error, start, stop };
}
