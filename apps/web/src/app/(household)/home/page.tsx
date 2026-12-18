"use client";

import { MAX_LOAD_W, totalWatts, type ApplianceView, type Tariff } from "@wattify/shared";
import Link from "next/link";
import { useState } from "react";
import { button, card } from "@/components/button";
import { Alert, Skeleton } from "@/components/header";
import { CheckIcon } from "@/components/icons";
import { PowerFlow } from "@/components/power-flow";
import { Wordmark } from "@/components/logo";
import { ckb, energy, explorerTx, hoursOf, naira, runtime, shortHash, wh } from "@/lib/format";
import { useHousehold } from "@/lib/household";
import { passkeyError, signIn } from "@/lib/passkey";
import { unlockWallet, type ChannelView } from "@/lib/wallet";

const LOW_HOURS = 1 / 6; // ten minutes of what is chosen

export default function Home() {
  const { profile, walletState, channel, power, choice, setChoice } = useHousehold();
  const list = profile.data?.appliances ?? [];
  const chosen = choice ?? power.session?.load.map((a) => a.id) ?? list.slice(0, 1).map((a) => a.id);
  const load = list.filter((a) => chosen.includes(a.id));
  const ready = walletState.status === "ready" && channel.view?.state === "ChannelReady";

  return (
    <>
      <header className="flex items-center justify-between">
        <Wordmark />
        {profile.data?.meter && <span className="text-sm text-muted">{profile.data.meter} · simulated meter</span>}
      </header>
      {profile.error && <Alert>{profile.error}</Alert>}
      {!profile.data ? (
        !profile.error && <Skeleton className="h-44" />
      ) : (
        <>
          <WalletSection tariff={profile.data.tariff} watts={totalWatts(load)} />
          {(ready || power.session) && (
            <PowerSection tariff={profile.data.tariff} appliances={list} load={load} onChoose={setChoice} />
          )}
        </>
      )}
    </>
  );
}

function WalletSection({ tariff, watts }: { tariff: Tariff; watts: number }) {
  const { walletState, channel } = useHousehold();
  const { view, onboarding } = channel;

  if (walletState.status === "locked" || walletState.status === "error") return <Unlock />;
  if (walletState.status === "starting" || view === undefined) {
    return (
      <div role="status" className={`${card} flex flex-col gap-3`}>
        <p className="text-muted">Opening your wallet…</p>
        <Skeleton className="h-16" />
      </div>
    );
  }
  if (view?.state === "ChannelReady") return <Balance balance={view.balanceShannon} tariff={tariff} watts={watts} />;
  // The hub sees a ready channel this phone has never had: it was set up in another browser.
  if (view === null && onboarding?.state === "ready") return <OtherDevice />;
  if (onboarding && ["depositing", "opening", "ready"].includes(onboarding.state)) {
    return <Progress depositing={onboarding.state === "depositing"} />;
  }
  if (view?.state === "ShuttingDown" || view?.state === "Closed") return <CashedOut view={view} />;
  return <Setup />;
}

function Unlock() {
  const { user, walletState, power } = useHousehold();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function unlock() {
    setBusy(true);
    setError(undefined);
    try {
      const signedIn = await signIn();
      if (signedIn.user.id !== user.id) return location.reload();
      if (!signedIn.keys) throw new Error("This passkey can't open a Wattify wallet.");
      await unlockWallet(signedIn.keys, signedIn.user.id);
    } catch (e) {
      setError(passkeyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${card} flex flex-col gap-3`}>
      <h1 className="text-xl font-semibold">Unlock your wallet</h1>
      <p className="text-muted">
        {power.session
          ? "Your power is on. Unlock your wallet to keep paying, or the power switches off in a few seconds."
          : "Use your fingerprint or face to open your wallet on this phone."}
      </p>
      {walletState.status === "error" && <Alert>{walletState.error}</Alert>}
      {error && <Alert>{error}</Alert>}
      <button type="button" onClick={unlock} disabled={busy} className={button("primary", "lg")}>
        {busy ? "Waiting for passkey…" : "Unlock"}
      </button>
    </section>
  );
}

function Balance({ balance, tariff, watts }: { balance: bigint; tariff: Tariff; watts: number }) {
  const { user, profile } = useHousehold();
  const hours = watts > 0 ? hoursOf(balance, watts, tariff) : Infinity;
  return (
    <section aria-labelledby="balance" className={card}>
      <h1 id="balance" className="text-sm text-muted">
        Balance
      </h1>
      <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums">{naira(balance, tariff)}</p>
      <p className="mt-1 text-sm text-muted tabular-nums">{ckb(balance)} CKB</p>
      {balance > 0n && watts > 0 && (
        <p className="mt-4">
          About {runtime(hours)} at {watts} W.
        </p>
      )}
      {(balance === 0n || hours < LOW_HOURS) && (
        <div className="mt-4 rounded-xl bg-accent-soft p-4">
          <p className="font-semibold">{balance > 0n ? "Running low. " : ""}Ask your agent to top up.</p>
          <p className="mt-1">
            Tell them: <span className="font-semibold">{user.displayName}</span>
            {profile.data?.meter && <> · {profile.data.meter}</>}
          </p>
          <p className="mt-1 text-sm">Keep this page open until the money arrives.</p>
        </div>
      )}
    </section>
  );
}

const STEPS = ["Refundable deposit", "Connecting to your agent's hub", "Ready for your first top-up"];

function Progress({ depositing }: { depositing: boolean }) {
  const { user, profile } = useHousehold();
  const current = depositing ? 0 : 1;
  return (
    <>
      <section aria-labelledby="setup" className={card}>
        <h1 id="setup" className="text-xl font-semibold">
          Setting up your wallet
        </h1>
        <p className="mt-1 text-muted">This takes 1–3 minutes, once. Keep this screen open.</p>
        <ol className="mt-5 flex flex-col gap-4" aria-live="polite">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-3" aria-current={i === current ? "step" : undefined}>
              {i < current ? (
                <span className="flex size-7 items-center justify-center rounded-full bg-brand text-on-brand">
                  <CheckIcon className="size-4" />
                </span>
              ) : (
                <span
                  className={`size-7 rounded-full border-2 ${
                    i === current ? "border-brand motion-safe:animate-pulse" : "border-border"
                  }`}
                />
              )}
              <span className={i > current ? "text-muted" : "font-medium"}>{step}</span>
            </li>
          ))}
        </ol>
      </section>
      <p className="px-1 text-muted">
        Meanwhile, find your agent and tell them:{" "}
        <span className="font-semibold text-foreground">{user.displayName}</span>
        {profile.data?.meter && <> · {profile.data.meter}</>}. They can top you up as soon as this finishes.
      </p>
    </>
  );
}

function Setup() {
  const { channel } = useHousehold();
  const [busy, setBusy] = useState(false);
  return (
    <section className={`${card} flex flex-col gap-3`}>
      <h1 className="text-xl font-semibold">Set up your wallet</h1>
      <p className="text-muted">
        We add a refundable deposit and connect your wallet to your agent&apos;s hub. It takes 1–3 minutes, once.
      </p>
      {channel.onboarding?.state === "failed" && <Alert>{channel.onboarding.error}</Alert>}
      {channel.error && <Alert>{channel.error}</Alert>}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void channel.setup().finally(() => setBusy(false));
        }}
        className={button("primary", "lg")}
      >
        Set up my wallet
      </button>
    </section>
  );
}

function OtherDevice() {
  return (
    <section className={`${card} flex flex-col gap-2`}>
      <h1 className="text-xl font-semibold">Your wallet is on another phone</h1>
      <p className="text-muted">
        Your wallet lives on the phone where you set it up. Use Wattify on that phone, or cash out there first in
        Settings.
      </p>
    </section>
  );
}

function CashedOut({ view }: { view: ChannelView }) {
  const { channel } = useHousehold();
  const closing = view.state === "ShuttingDown";
  return (
    <section className={`${card} flex flex-col gap-3`}>
      <h1 className="text-xl font-semibold">{closing ? "Cashing out…" : "You cashed out"}</h1>
      <p className="text-muted">
        {closing
          ? "Your balance is on its way to your own CKB address. This takes about a minute."
          : "Your balance and deposit went to your own CKB address."}
      </p>
      {view.closeTx && (
        <a href={explorerTx(view.closeTx)} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
          See the transaction on the CKB explorer
        </a>
      )}
      {!closing && (
        <button type="button" onClick={() => void channel.setup()} className={button("secondary", "lg")}>
          Set up my wallet again
        </button>
      )}
    </section>
  );
}

function PowerSection(props: {
  tariff: Tariff;
  appliances: ApplianceView[];
  load: ApplianceView[];
  onChoose: (ids: string[]) => void;
}) {
  const { power, meter, wallet, channel } = useHousehold();
  const canPay = Boolean(wallet) && channel.view?.state === "ChannelReady" && channel.view.balanceShannon > 0n;
  const chosen = props.load.map((a) => a.id);
  const watts = totalWatts(props.load);

  if (!meter.reading || power.session === undefined) {
    return meter.error ? <Alert>{meter.error}</Alert> : <Skeleton className="h-64" />;
  }

  function toggle(id: string) {
    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
    props.onChoose(next);
    if (!power.session) return;
    // Nothing left on means nothing to pay for.
    void (next.length ? power.start(next) : power.stop());
  }

  return (
    <>
      {power.session && <Live tariff={props.tariff} />}
      <fieldset>
        <legend className="font-semibold">{power.session ? "Switched on" : "What do you want to power?"}</legend>
        <p className="mb-3 text-sm text-muted">
          Choose one or more · {watts} W of your {MAX_LOAD_W.toLocaleString("en-NG")} W connection
        </p>
        <div className="grid grid-cols-2 gap-2">
          {props.appliances.map((a) => (
            <label
              key={a.id}
              className="group flex min-h-16 cursor-pointer flex-col justify-center rounded-xl border border-border bg-surface px-4 py-2 has-checked:border-brand has-checked:bg-accent-soft has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50"
            >
              <input
                type="checkbox"
                checked={chosen.includes(a.id)}
                disabled={!chosen.includes(a.id) && watts + a.watts > MAX_LOAD_W}
                onChange={() => toggle(a.id)}
                className="sr-only"
              />
              <span className="font-medium">{a.name}</span>
              <span className="text-sm text-muted tabular-nums group-has-checked:text-foreground">{a.watts.toLocaleString("en-NG")} W</span>
            </label>
          ))}
          <Link
            href="/home/appliances"
            className="flex min-h-16 items-center justify-center rounded-xl border border-dashed border-border px-4 py-2 font-medium text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            + Add your own
          </Link>
        </div>
      </fieldset>
      {power.error && <Alert>{power.error}</Alert>}
      {power.session ? (
        <button type="button" onClick={power.stop} className={button("secondary", "lg")}>
          Turn power off
        </button>
      ) : (
        <button
          type="button"
          onClick={() => power.start(chosen)}
          disabled={!canPay || chosen.length === 0}
          className={button("primary", "lg")}
        >
          Turn power on
        </button>
      )}
      <p className="text-center text-sm text-muted">
        {power.session
          ? "Keep this screen open while your power is on."
          : !canPay
            ? "Top up with your agent to turn power on."
            : chosen.length === 0 && "Choose what to switch on."}
      </p>
    </>
  );
}

const AHEAD_MAX_S = 10;

function Live({ tariff }: { tariff: Tariff }) {
  const { power, meter } = useHousehold();
  const session = power.session!;
  const reading = meter.reading!;
  const stats = power.stats;
  const used = Math.max(0, reading.totalMwh - session.startTotalMwh);
  const perSecond = reading.watts / 3.6; // mWh
  const ahead = perSecond > 0 ? Math.max(0, reading.creditMwh / perSecond) : 0;

  return (
    <section aria-label="Live power" className={card}>
      <div className="flex items-center justify-between">
        <span
          aria-live="polite"
          className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold"
        >
          <span className={`size-2.5 rounded-full ${reading.powerOn ? "bg-brand motion-safe:animate-pulse" : "bg-border"}`} />
          {reading.powerOn ? "Power on" : "Waiting for payment"}
        </span>
        <span className="text-sm text-muted tabular-nums">{reading.watts.toFixed(0)} W</span>
      </div>
      <PowerFlow on={reading.powerOn} />
      <p className="mt-4 text-sm text-muted">Used this session</p>
      <p className="text-4xl font-bold tracking-tight tabular-nums">{energy(used)}</p>
      <p className="mt-1 text-sm text-muted tabular-nums">
        {naira(stats?.paidShannon ?? 0n, tariff)} paid · {stats?.payments ?? 0} payments
      </p>

      <div className="mt-4">
        <div className="flex justify-between text-sm">
          <span className="text-muted">Paid ahead</span>
          <span className="tabular-nums">{Math.round(ahead)} s</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-accent-soft">
          <div
            className="h-full rounded-full bg-brand motion-safe:transition-[width] motion-safe:duration-700"
            style={{ width: `${Math.min(100, (ahead / AHEAD_MAX_S) * 100)}%` }}
          />
        </div>
      </div>

      <h2 className="mt-5 text-sm text-muted">Latest payments</h2>
      {stats?.recent.length ? (
        <ol className="mt-1 divide-y divide-border">
          {stats.recent.slice(0, 5).map((p) => (
            <li key={p.hash} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="tabular-nums">
                +{wh(p.energyMwh)} Wh · {naira(p.amount, tariff)}
              </span>
              <span className="font-mono text-muted">{shortHash(p.hash)}</span>
              <span className="text-muted tabular-nums">{(p.ms / 1000).toFixed(1)} s</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-sm text-muted">The first payment is on its way…</p>
      )}
    </section>
  );
}
