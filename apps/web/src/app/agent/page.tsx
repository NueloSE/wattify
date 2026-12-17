"use client";

import type { AgentHousehold, TopupView } from "@wattify/shared";
import { useCallback, useEffect, useState } from "react";
import { button } from "@/components/button";
import { Alert, Header, Skeleton } from "@/components/header";
import { useAccount } from "@/lib/account";
import { api } from "@/lib/api";
import { ckb } from "@/lib/format";

const field =
  "min-h-12 w-full rounded-xl border border-border bg-background px-4 text-base " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function Agent() {
  const { user, error, signOut } = useAccount("agent");
  return (
    <>
      <Header title="Agent" onSignOut={user && signOut} />
      <section className="flex flex-1 flex-col gap-6 py-8">
        {error && <Alert>{error}</Alert>}
        {user ? <Topups /> : !error && <Skeleton className="h-56" />}
      </section>
    </>
  );
}

function Topups() {
  const [households, setHouseholds] = useState<AgentHousehold[]>();
  const [recent, setRecent] = useState<TopupView[]>([]);
  const [householdId, setHouseholdId] = useState("");
  const [naira, setNaira] = useState("100");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<TopupView>();

  const load = useCallback(async () => {
    try {
      const [h, t] = await Promise.all([api<AgentHousehold[]>("/agent/households"), api<TopupView[]>("/agent/topups")]);
      setHouseholds(h);
      setRecent(t);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => void load(), [load]);

  async function submit() {
    setBusy(true);
    setError(undefined);
    setDone(undefined);
    try {
      setDone(await api<TopupView>("/agent/topups", { householdId, naira: Number(naira) }));
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!households) return error ? <Alert>{error}</Alert> : <Skeleton className="h-56" />;

  return (
    <>
      <form action={submit} className="flex flex-col gap-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Top up a household</h1>
          <p className="mt-2 text-muted">Take the cash, then send the same value to their wallet over Fiber.</p>
        </div>
        <label className="flex flex-col gap-2">
          <span className="font-medium">Household</span>
          <select required value={householdId} onChange={(e) => setHouseholdId(e.target.value)} className={field}>
            <option value="" disabled>
              Choose a household
            </option>
            {households.map((h) => (
              <option key={h.id} value={h.id} disabled={!h.canTopUp}>
                {h.name} · {h.meter ?? "no meter"}
                {h.canTopUp ? "" : " (wallet not set up)"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-medium">Cash received (₦)</span>
          <input
            type="number"
            inputMode="numeric"
            required
            min={50}
            max={20000}
            step={1}
            value={naira}
            onChange={(e) => setNaira(e.target.value)}
            className={field}
          />
        </label>
        {error && <Alert>{error}</Alert>}
        {done && (
          <p role="status" className="text-foreground">
            Sent {ckb(BigInt(done.amountShannon))} CKB to {done.household}.
          </p>
        )}
        <button type="submit" disabled={busy} className={button()}>
          {busy ? "Sending…" : "Send top-up"}
        </button>
      </form>

      <div>
        <h2 className="mb-2 font-medium">Your recent top-ups</h2>
        {recent.length === 0 ? (
          <p className="text-muted">No top-ups yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {recent.map((t) => (
              <li key={t.id} className="flex justify-between gap-4 py-3">
                <span>
                  {t.household}
                  <span className="block text-sm text-muted">{new Date(t.createdAt).toLocaleString()}</span>
                </span>
                <span className="text-right tabular-nums">
                  ₦{t.naira}
                  <span className="block text-sm text-muted">{t.status === "succeeded" ? `${ckb(BigInt(t.amountShannon))} CKB` : "failed"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
