"use client";

import { toNaira, type AgentHousehold, type AgentSummary, type Tariff, type TopupView } from "@wattify/shared";
import { useState, type FormEvent } from "react";
import { button, card, input } from "@/components/button";
import { CopyHash } from "@/components/copy-hash";
import { Alert, Header, Skeleton } from "@/components/header";
import { useAccount } from "@/lib/account";
import { api } from "@/lib/api";
import { ckb, dateTime, naira } from "@/lib/format";
import { useApi } from "@/lib/use-api";

const AMOUNTS = [100, 200, 500, 1000];
const MIN_NAIRA = 50; // as the api accepts
const SHOWN = 6;

export default function Agent() {
  const { user, error, signOut } = useAccount("agent");
  return (
    <>
      <Header title="Agent" onSignOut={user && signOut} />
      <div className="flex flex-1 flex-col gap-6 py-8">
        {error && <Alert>{error}</Alert>}
        {user ? <Console /> : !error && <Skeleton className="h-96" />}
      </div>
    </>
  );
}

function Console() {
  const summary = useApi<AgentSummary>("/agent/summary", 10_000);
  const households = useApi<AgentHousehold[]>("/agent/households", 10_000);
  const recent = useApi<TopupView[]>("/agent/topups", 10_000);
  const error = summary.error ?? households.error;

  if (!summary.data || !households.data) return error ? <Alert>{error}</Alert> : <Skeleton className="h-96" />;
  return (
    <>
      <Today summary={summary.data} />
      <Topup
        households={households.data}
        tariff={summary.data.tariff}
        onSent={() => Promise.all([summary.reload(), households.reload(), recent.reload()])}
      />
      <Recent topups={recent.data} />
    </>
  );
}

function Today({ summary: s }: { summary: AgentSummary }) {
  return (
    <section aria-labelledby="today" className={`${card} grid grid-cols-2 gap-x-4 gap-y-3`}>
      <h2 id="today" className="col-span-2 font-semibold">
        Today
      </h2>
      <div>
        <p className="text-sm text-muted">Cash taken</p>
        <p className="text-2xl font-bold tabular-nums">₦{s.naira.toLocaleString("en-NG")}</p>
        <p className="text-sm text-muted tabular-nums">
          {s.topups} top-up{s.topups === 1 ? "" : "s"}
        </p>
      </div>
      <div>
        <p className="text-sm text-muted">Hub fees</p>
        <p className="text-2xl font-bold tabular-nums">{naira(BigInt(s.feesTodayShannon), s.tariff)}</p>
        <p className="text-sm text-muted">{s.hubFeeMillionths / 10_000}% of each payment</p>
      </div>
      <p className="col-span-2 text-sm text-muted">
        Your hub earns a fee on every payment it carries to the mini-grid: {ckb(BigInt(s.feesShannon), 6)} CKB in all.
      </p>
    </section>
  );
}

function Topup(props: { households: AgentHousehold[]; tariff: Tariff; onSent: () => Promise<unknown> }) {
  const { tariff } = props;
  const [query, setQuery] = useState("");
  const [pickedId, setPickedId] = useState<string>();
  const [amount, setAmount] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<{ topup: TopupView; seconds: number }>();

  const picked = props.households.find((h) => h.id === pickedId);
  const toShannons = (value: number) => (BigInt(value) * 100_000_000n) / BigInt(tariff.nairaPerCkb);
  const most = picked ? Math.floor(toNaira(BigInt(picked.roomShannon ?? 0), tariff)) : 0;
  const value = Number(amount);

  function review(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!(value >= MIN_NAIRA && value <= most)) {
      return setError(`Enter an amount from ₦${MIN_NAIRA} to ₦${most.toLocaleString("en-NG")}.`);
    }
    setConfirming(true);
  }

  async function send() {
    setBusy(true);
    setError(undefined);
    const started = performance.now();
    try {
      const topup = await api<TopupView>("/agent/topups", { householdId: pickedId, naira: value });
      setSent({ topup, seconds: (performance.now() - started) / 1000 });
      await props.onSent();
    } catch (e) {
      setError((e as Error).message);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setSent(undefined);
    setConfirming(false);
    setPickedId(undefined);
    setAmount("");
    setQuery("");
  }

  if (sent) {
    return (
      <section role="status" className={`${card} flex flex-col gap-3`}>
        <h1 className="text-xl font-semibold">
          Sent ₦{sent.topup.naira.toLocaleString("en-NG")} to {sent.topup.household}
        </h1>
        <p className="text-muted">
          {ckb(BigInt(sent.topup.amountShannon))} CKB reached their wallet over Fiber in {sent.seconds.toFixed(1)} s.
        </p>
        <p className="flex items-center gap-2 text-sm text-muted">
          Payment <CopyHash hash={sent.topup.paymentHash!} />
        </p>
        <button type="button" onClick={reset} className={button()}>
          Top up someone else
        </button>
      </section>
    );
  }

  const q = query.trim().toLowerCase();
  const matches = props.households.filter(
    (h) => !q || h.name.toLowerCase().includes(q) || h.meter?.toLowerCase().includes(q),
  );

  return (
    <section aria-labelledby="topup" className={`${card} flex flex-col gap-5`}>
      <div>
        <h1 id="topup" className="text-2xl font-semibold tracking-tight">
          Top up a household
        </h1>
        <p className="mt-1 text-muted">Take the cash, then send the same value to their wallet over Fiber.</p>
      </div>

      {picked ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-soft p-4">
          <div>
            <p className="font-semibold">
              {picked.name} · {picked.meter ?? "no meter"}
            </p>
            <p className="text-sm">
              {picked.online
                ? `Their wallet can take up to ₦${most.toLocaleString("en-NG")} more.`
                : "Their wallet went offline. Ask them to open Wattify on their phone."}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setPickedId(undefined);
              setConfirming(false);
            }}
            className={`${button("secondary")} min-h-10 text-sm`}
          >
            Change
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor="find" className="font-medium">
            Find the household
          </label>
          <input
            id="find"
            type="search"
            autoComplete="off"
            placeholder="Name or meter, like Home 3"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={input}
          />
          {matches.length === 0 ? (
            <p className="text-sm text-muted">No household matches “{query}”.</p>
          ) : (
            <ul className="divide-y divide-border">
              {matches.slice(0, SHOWN).map((h) => {
                const room = h.roomShannon === null ? null : BigInt(h.roomShannon);
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      disabled={!room || !h.online}
                      onClick={() => setPickedId(h.id)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 px-1 text-left hover:bg-accent-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span>
                        <span className="font-medium">{h.name}</span>
                        <span className="block text-sm text-muted">{h.meter ?? "No meter"}</span>
                      </span>
                      <span className="text-sm text-muted tabular-nums">
                        {room === null
                          ? "Wallet not set up"
                          : !h.online
                            ? "Offline"
                            : room === 0n
                              ? "Wallet full"
                              : `Up to ${naira(room, tariff)}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {matches.length > SHOWN && (
            <p className="text-sm text-muted">{matches.length - SHOWN} more: type a name or meter to find them.</p>
          )}
          {matches.slice(0, SHOWN).some((h) => h.roomShannon !== null && !h.online) && (
            <p className="text-sm text-muted">
              Offline means their Wattify app is closed. Ask them to open it; the list updates by itself.
            </p>
          )}
        </div>
      )}

      {picked && !confirming && (
        <form onSubmit={review} noValidate className="flex flex-col gap-3">
          <fieldset>
            <legend className="mb-2 font-medium">Cash received</legend>
            <div className="grid grid-cols-4 gap-2">
              {AMOUNTS.map((n) => (
                <label
                  key={n}
                  className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-border font-semibold tabular-nums has-checked:border-brand has-checked:bg-accent-soft has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50"
                >
                  <input
                    type="radio"
                    name="amount"
                    checked={value === n}
                    disabled={n > most}
                    onChange={() => setAmount(String(n))}
                    className="sr-only"
                  />
                  ₦{n.toLocaleString("en-NG")}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2">
            <span className="text-sm text-muted">Or another amount (₦)</span>
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              className={`${input} tabular-nums`}
            />
          </label>
          <p className="text-sm text-muted tabular-nums" aria-live="polite">
            {value > 0 && `= ${ckb(toShannons(value))} CKB at ₦${tariff.nairaPerCkb} per CKB (demo rate)`}
          </p>
          {error && <Alert>{error}</Alert>}
          <button type="submit" className={button()}>
            Review top-up
          </button>
        </form>
      )}

      {picked && confirming && (
        <div className="flex flex-col gap-3">
          <p className="text-lg">
            You took <span className="font-semibold">₦{value.toLocaleString("en-NG")}</span> in cash from {picked.name}.
            Send <span className="font-semibold tabular-nums">{ckb(toShannons(value))} CKB</span> to their wallet?
          </p>
          {error && <Alert>{error}</Alert>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={button("secondary")}>
              Back
            </button>
            <button type="button" disabled={busy} onClick={send} className={button()}>
              {busy ? "Sending over Fiber…" : `Send ₦${value.toLocaleString("en-NG")}`}
            </button>
          </div>
        </div>
      )}
      {!picked && error && <Alert>{error}</Alert>}
    </section>
  );
}

function Recent({ topups }: { topups?: TopupView[] }) {
  return (
    <section aria-labelledby="recent">
      <h2 id="recent" className="mb-2 text-xl font-semibold">
        Your recent top-ups
      </h2>
      {!topups ? (
        <Skeleton className="h-32" />
      ) : topups.length === 0 ? (
        <p className="text-muted">No top-ups yet.</p>
      ) : (
        <ul className={`${card} divide-y divide-border py-1`}>
          {topups.map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{t.household}</p>
                <p className="text-sm text-muted">{dateTime(t.createdAt)}</p>
                {t.status === "succeeded" && <CopyHash hash={t.paymentHash!} />}
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold">₦{t.naira.toLocaleString("en-NG")}</p>
                <p className="text-sm text-muted">
                  {t.status === "succeeded"
                    ? `${ckb(BigInt(t.amountShannon))} CKB`
                    : t.status === "pending"
                      ? "Waiting for the hub"
                      : "Failed"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm text-muted">
        Testnet demo: the cash is simulated; each top-up is a real Fiber payment from your hub.
      </p>
    </section>
  );
}
