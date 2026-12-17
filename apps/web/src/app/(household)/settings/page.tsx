"use client";

import type { Tariff } from "@wattify/shared";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { button, card, input } from "@/components/button";
import { Alert, Skeleton } from "@/components/header";
import { ChevronIcon } from "@/components/icons";
import { ckb, explorerTx, naira } from "@/lib/format";
import { useHousehold } from "@/lib/household";

const LIMITS_NAIRA = [50, 100, 200, 500, 1000, 2000];
// As the api accepts. 200 CKB is also all a wallet's channel can hold.
const MIN_CAP = 100_000_000n; // 1 CKB
const MAX_CAP = 20_000_000_000n;

export default function Settings() {
  const { profile } = useHousehold();
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      {profile.error && <Alert>{profile.error}</Alert>}
      {profile.data ? (
        <>
          <Account />
          <Limit tariff={profile.data.tariff} />
          <Link href="/home/appliances" className={`${card} flex items-center justify-between font-semibold`}>
            Your appliances
            <span className="flex items-center gap-2 font-normal text-muted">
              {profile.data.appliances.length}
              <ChevronIcon className="size-5" />
            </span>
          </Link>
          <CashOut tariff={profile.data.tariff} />
        </>
      ) : (
        !profile.error && <Skeleton className="h-96" />
      )}
      <Link href="/how-it-works" className={`${card} flex items-center justify-between font-semibold`}>
        How Wattify works
        <ChevronIcon className="size-5 text-muted" />
      </Link>
      <p className="text-sm text-muted">
        Testnet demo. The meter and the cash are simulated; payments are real Fiber payments on the CKB testnet.
      </p>
    </>
  );
}

function Account() {
  const { user, profile, signOut } = useHousehold();
  return (
    <section className={`${card} flex items-center justify-between gap-4`}>
      <div>
        <p className="font-semibold">{user.displayName}</p>
        <p className="text-sm text-muted">{profile.data?.meter ? `${profile.data.meter} · simulated meter` : "No meter yet"}</p>
      </div>
      <button type="button" onClick={() => void signOut()} className={`${button("secondary")} min-h-10 text-sm`}>
        Sign out
      </button>
    </section>
  );
}

function Limit({ tariff }: { tariff: Tariff }) {
  const { cap, setCap } = useHousehold();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const [other, setOther] = useState("");
  const toShannons = (nairaValue: number) => (BigInt(nairaValue) * 100_000_000n) / BigInt(tariff.nairaPerCkb);
  // Limits are whole naira.
  const nairaOf = (shannons: bigint) =>
    `₦${Number((shannons * BigInt(tariff.nairaPerCkb)) / 100_000_000n).toLocaleString("en-NG")}`;
  const fits = (shannons: bigint) => shannons >= MIN_CAP && shannons <= MAX_CAP;
  const options = LIMITS_NAIRA.filter((n) => fits(toShannons(n)));
  const range = `${nairaOf(MIN_CAP)} to ${nairaOf(MAX_CAP)}`;

  async function save(shannons: bigint) {
    setSaving(true);
    setError(undefined);
    setSaved(false);
    try {
      await setCap(shannons);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function saveOther(e: FormEvent) {
    e.preventDefault();
    const shannons = toShannons(Number(other));
    if (!other || !fits(shannons)) return setError(`Enter an amount from ${range}.`);
    void save(shannons).then(() => setOther(""));
  }

  return (
    <section aria-labelledby="limit" className={card}>
      <h2 id="limit" className="text-xl font-semibold">
        Spending limit
      </h2>
      <p className="mt-1 text-muted">
        The most one power session can cost. Power stops when it is reached. This phone checks it before every payment.
      </p>
      <fieldset disabled={saving} className="mt-4">
        <legend className="sr-only">Limit per session</legend>
        <div className="grid grid-cols-3 gap-2">
          {options.map((n) => (
            <label
              key={n}
              className="group flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-xl border border-border px-2 has-checked:border-brand has-checked:bg-accent-soft has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:opacity-60"
            >
              <input
                type="radio"
                name="limit"
                checked={cap === toShannons(n)}
                onChange={() => void save(toShannons(n))}
                className="sr-only"
              />
              <span className="font-semibold tabular-nums">{nairaOf(toShannons(n))}</span>
              <span className="text-xs text-muted tabular-nums group-has-checked:text-foreground">{ckb(toShannons(n))} CKB</span>
            </label>
          ))}
        </div>
      </fieldset>
      <form onSubmit={saveOther} noValidate className="mt-4 flex flex-col gap-2">
        <label htmlFor="limit-other" className="font-medium">
          Other amount (₦)
        </label>
        <div className="flex gap-2">
          <input
            id="limit-other"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={other}
            onChange={(e) => setOther(e.target.value.replace(/\D/g, ""))}
            className={`${input} tabular-nums`}
          />
          <button type="submit" disabled={saving} className={button("secondary")}>
            Save
          </button>
        </div>
        <span className="text-sm text-muted">From {range}.</span>
      </form>
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {saved && "Saved. "}Now: {nairaOf(cap)} per session
      </p>
      {error && <Alert>{error}</Alert>}
    </section>
  );
}

function CashOut({ tariff }: { tariff: Tariff }) {
  const { wallet, channel, power } = useHousehold();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const view = channel.view;

  async function cashOut() {
    setBusy(true);
    setError(undefined);
    try {
      await wallet!.cashOut();
      setConfirming(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  let body;
  if (!wallet) {
    body = <p className="text-muted">Unlock your wallet on the Power tab to cash out.</p>;
  } else if (view?.state === "ShuttingDown" || view?.state === "Closed") {
    body = (
      <>
        <p className="text-muted">
          {view.state === "ShuttingDown"
            ? "Cashing out: your balance is on its way to your own CKB address."
            : "Done. Your balance and deposit are in your own CKB address."}
        </p>
        {view.closeTx && (
          <a href={explorerTx(view.closeTx)} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
            See the transaction on the CKB explorer
          </a>
        )}
      </>
    );
  } else if (view?.state !== "ChannelReady") {
    body = <p className="text-muted">Nothing to cash out yet.</p>;
  } else {
    const balance = naira(view.balanceShannon, tariff);
    body = (
      <>
        <p className="text-muted">
          Sends your balance ({balance}) and your deposit to your own CKB address on-chain, and closes your wallet&apos;s
          connection to the hub.
        </p>
        {power.session ? (
          <p className="font-medium">Turn your power off first.</p>
        ) : confirming ? (
          <div className="flex flex-col gap-3 rounded-xl bg-accent-soft p-4">
            <p className="font-semibold">
              Cash out {balance}? To use power again you will set up your wallet again.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirming(false)} className={button("secondary")}>
                Cancel
              </button>
              <button type="button" onClick={cashOut} disabled={busy} className={button()}>
                {busy ? "Cashing out…" : "Cash out"}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={button("secondary")}>
            Cash out
          </button>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby="cash-out" className={`${card} flex flex-col gap-3`}>
      <h2 id="cash-out" className="text-xl font-semibold">
        Cash out
      </h2>
      {body}
      {error && <Alert>{error}</Alert>}
    </section>
  );
}
