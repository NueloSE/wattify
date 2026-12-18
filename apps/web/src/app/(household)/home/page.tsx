"use client";

import { MAX_LOAD_W, totalWatts, type ApplianceView, type Tariff } from "@wattify/shared";
import Link from "next/link";
import { useState } from "react";
import { button, card } from "@/components/button";
import { Alert, Skeleton } from "@/components/header";
import { CheckIcon, PowerIcon } from "@/components/icons";
import { PowerFlow } from "@/components/power-flow";
import { Mark } from "@/components/logo";
import { ckb, energy, explorerTx, hoursOf, naira, runtime, shortHash, wh } from "@/lib/format";
import { useHousehold } from "@/lib/household";
import { passkeyError, signIn } from "@/lib/passkey";
import { unlockWallet, type ChannelView } from "@/lib/wallet";

const LOW_HOURS = 1 / 6; // ten minutes of what is chosen

export default function Home() {
  const { user, profile, walletState, channel, power, choice, setChoice } = useHousehold();
  const list = profile.data?.appliances ?? [];
  const chosen = choice ?? power.session?.load.map((a) => a.id) ?? list.slice(0, 1).map((a) => a.id);
  const load = list.filter((a) => chosen.includes(a.id));
  const ready = walletState.status === "ready" && channel.view?.state === "ChannelReady";

  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">{profile.data?.meter ? `${profile.data.meter} · simulated meter` : "Welcome home"}</p>
          <p className="mt-1 truncate text-3xl font-medium tracking-tight">Hi, {user.displayName}</p>
        </div>
        <Mark className="size-11 shrink-0" />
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
              className="group flex min-h-28 cursor-pointer flex-col justify-between gap-3 rounded-3xl border border-border bg-surface p-4 shadow-[inset_0_1px_0_oklch(1_0_0/0.07)] has-checked:border-brand/50 has-checked:bg-accent-soft has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-50"
            >
              <input
                type="checkbox"
                checked={chosen.includes(a.id)}
                disabled={!chosen.includes(a.id) && watts + a.watts > MAX_LOAD_W}
                onChange={() => toggle(a.id)}
                className="sr-only"
              />
              <span className="text-lg leading-snug font-medium">{a.name}</span>
              <span className="flex items-end justify-between gap-2">
                <span className="text-sm text-muted tabular-nums group-has-checked:text-foreground">
                  {a.watts.toLocaleString("en-NG")} W
                </span>
                <span aria-hidden className="flex h-7 w-12 shrink-0 items-center rounded-full bg-foreground/15 p-1 group-has-checked:bg-brand">
                  <span className="size-5 rounded-full bg-foreground shadow motion-safe:transition-transform group-has-checked:translate-x-5" />
                </span>
              </span>
            </label>
          ))}
          <Link
            href="/home/appliances"
            className="flex min-h-28 items-center justify-center rounded-3xl border border-dashed border-border p-4 font-medium text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            + Add your own
          </Link>
        </div>
      </fieldset>
      {power.error && <Alert>{power.error}</Alert>}
      {power.session ? (
        <button type="button" onClick={power.stop} className={`${button("secondary", "lg")} gap-3`}>
          <PowerIcon className="size-5" />
          Turn power off
        </button>
      ) : (
        <button
          type="button"
          onClick={() => power.start(chosen)}
          disabled={!canPay || chosen.length === 0}
          className={`${button("primary", "lg")} gap-3`}
        >
          <PowerIcon className="size-5" />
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
      <span
        aria-live="polite"
        className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold"
      >
        <span className={`size-2.5 rounded-full ${reading.powerOn ? "bg-brand motion-safe:animate-pulse" : "bg-border"}`} />
        {reading.powerOn ? "Power on" : "Waiting for payment"}
      </span>
      <Dial watts={reading.watts} ahead={ahead} />
      <PowerFlow on={reading.powerOn} />

      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-sm text-muted">Used this session</dt>
          <dd className="text-2xl font-semibold tracking-tight tabular-nums">{energy(used)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Paid</dt>
          <dd className="text-2xl font-semibold tracking-tight tabular-nums">{naira(stats?.paidShannon ?? 0n, tariff)}</dd>
          <dd className="text-sm text-muted tabular-nums">{stats?.payments ?? 0} payments</dd>
        </div>
      </dl>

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

const DIAL_DOTS = 33;

/** Watts in the middle; the ring of dots shows how many seconds of power are already paid for. */
function Dial({ watts, ahead }: { watts: number; ahead: number }) {
  const lit = Math.round(Math.min(1, ahead / AHEAD_MAX_S) * DIAL_DOTS);
  return (
    <div className="relative mx-auto mt-2 aspect-square w-full max-w-64">
      <svg viewBox="0 0 200 200" aria-hidden className="absolute inset-0 size-full">
        {Array.from({ length: DIAL_DOTS }, (_, i) => {
          const angle = ((135 + (270 * i) / (DIAL_DOTS - 1)) * Math.PI) / 180;
          return (
            <circle
              key={i}
              cx={100 + 92 * Math.cos(angle)}
              cy={100 + 92 * Math.sin(angle)}
              r={3.4}
              className={`motion-safe:transition-colors motion-safe:duration-500 ${i < lit ? "fill-brand" : "fill-foreground/15"}`}
            />
          );
        })}
      </svg>
      <div className="absolute inset-[16%] flex flex-col items-center justify-center rounded-full border border-border bg-surface shadow-[inset_0_1px_0_oklch(1_0_0/0.08),0_20px_40px_-16px_oklch(0_0_0/0.7)]">
        <span className="text-sm text-muted">Using now</span>
        <span className="text-5xl font-semibold tracking-tight tabular-nums">
          {watts.toFixed(0)}
          <span className="text-xl font-medium text-muted"> W</span>
        </span>
        <span className="mt-1 text-sm text-muted tabular-nums">{Math.round(ahead)} s paid ahead</span>
      </div>
    </div>
  );
}
