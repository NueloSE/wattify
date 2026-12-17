"use client";

import { APPLIANCES, type Appliance, type OnboardingStatus } from "@wattify/shared";
import { useCallback, useEffect, useState } from "react";
import { button } from "@/components/button";
import { Alert, Header, Skeleton } from "@/components/header";
import { useAccount } from "@/lib/account";
import { api } from "@/lib/api";
import { ckb, wh } from "@/lib/format";
import { passkeyError, signIn } from "@/lib/passkey";
import { useMeter } from "@/lib/use-meter";
import { usePowerSession } from "@/lib/use-power";
import { unlockWallet, useWallet, type ChannelView, type Wallet } from "@/lib/wallet";

export default function Home() {
  const { user, error, signOut } = useAccount("household");
  return (
    <>
      <Header onSignOut={user && signOut} />
      <section className="flex flex-1 flex-col gap-6 py-8">
        {error && <Alert>{error}</Alert>}
        {user ? <Household userId={user.id} /> : !error && <Skeleton className="h-56" />}
      </section>
    </>
  );
}

function Household({ userId }: { userId: string }) {
  const walletState = useWallet();
  const wallet = walletState.status === "ready" ? walletState.wallet : null;
  const channel = useChannel(wallet);
  const canPay = channel.view?.state === "ChannelReady" && channel.view.balanceShannon > 0n;
  return (
    <>
      <WalletCard userId={userId} channel={channel} />
      <MeterPanel wallet={wallet} canPay={canPay} />
    </>
  );
}

function useChannel(wallet: Wallet | null) {
  const [view, setView] = useState<ChannelView | null>();
  const [onboarding, setOnboarding] = useState<OnboardingStatus>();
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    if (!wallet) return;
    try {
      const [channel, status] = await Promise.all([wallet.channel(), api<OnboardingStatus>("/onboarding/channel")]);
      setView(channel);
      setOnboarding(status);
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [wallet]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  async function setup() {
    try {
      setOnboarding(await wallet!.setup());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return { view, onboarding, error, setup };
}

function WalletCard({ userId, channel }: { userId: string; channel: ReturnType<typeof useChannel> }) {
  const state = useWallet();
  const [unlockError, setUnlockError] = useState<string>();

  async function unlock() {
    setUnlockError(undefined);
    try {
      const { user, keys } = await signIn();
      if (user.id !== userId) return location.reload();
      if (!keys) throw new Error("This passkey can't unlock a wallet.");
      await unlockWallet(keys, user.id);
    } catch (e) {
      setUnlockError(passkeyError(e));
    }
  }

  const { view, onboarding, error, setup } = channel;
  // "ready" here means the hub sees the channel; this browser's node may need a moment longer.
  const working = onboarding !== undefined && ["depositing", "opening", "ready"].includes(onboarding.state);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border p-5">
      <h2 className="font-medium">Wallet</h2>
      {(state.status === "locked" || state.status === "error") && (
        <>
          <p className="text-muted">Unlock your wallet with your passkey to pay for power.</p>
          {state.status === "error" && <Alert>{state.error}</Alert>}
          {unlockError && <Alert>{unlockError}</Alert>}
          <button type="button" onClick={unlock} className={button()}>
            Unlock wallet
          </button>
        </>
      )}
      {(state.status === "starting" || (state.status === "ready" && view === undefined)) && (
        <p className="text-muted">Starting your wallet…</p>
      )}
      {state.status === "ready" && view !== undefined && (
        <>
          {view?.state === "ChannelReady" ? (
            <>
              <p className="text-3xl font-semibold tabular-nums">{ckb(view.balanceShannon)} CKB</p>
              {view.balanceShannon === 0n && <p className="text-muted">Ask an agent to top up your wallet.</p>}
            </>
          ) : working ? (
            <p className="text-muted" aria-live="polite">
              {onboarding?.state === "depositing"
                ? "Sending your refundable 170 CKB deposit…"
                : "Opening your payment channel with the hub. This takes 1–3 minutes; keep this screen open."}
            </p>
          ) : (
            <>
              <p className="text-muted">
                Set up your wallet once. We add a refundable 170 CKB deposit and open a payment channel with the hub.
              </p>
              <button type="button" onClick={setup} className={button()}>
                Set up wallet
              </button>
            </>
          )}
          {onboarding?.state === "failed" && <Alert>{onboarding.error}</Alert>}
          {error && <Alert>{error}</Alert>}
        </>
      )}
    </div>
  );
}

function MeterPanel({ wallet, canPay }: { wallet: Wallet | null; canPay: boolean }) {
  const { reading, error } = useMeter();
  const power = usePowerSession(wallet);
  const [appliance, setAppliance] = useState<Appliance>();
  const selected = appliance ?? power.session?.appliance ?? reading?.appliance ?? "bulb";

  function pick(next: Appliance) {
    setAppliance(next);
    if (power.session) void power.start(next);
  }

  if (!reading || power.session === undefined) return error ? <Alert>{error}</Alert> : <Skeleton className="h-56" />;

  return (
    <>
      <div className="rounded-2xl bg-surface p-5">
        <div className="flex items-center justify-between">
          <h1 className="font-medium">{reading.name}</h1>
          <span
            aria-live="polite"
            className={`rounded-full px-3 py-1 text-sm font-medium ${
              reading.powerOn ? "bg-accent text-on-accent" : "border border-border text-muted"
            }`}
          >
            {reading.powerOn ? "Power on" : "Power off"}
          </span>
        </div>
        <p className="mt-6 text-sm text-muted">Energy credit</p>
        <p className="text-4xl font-semibold tabular-nums">{wh(reading.creditMwh)} Wh</p>
        <dl className="mt-6 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-muted">Drawing</dt>
            <dd className="text-lg font-medium tabular-nums">{reading.watts.toFixed(1)} W</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Used in total</dt>
            <dd className="text-lg font-medium tabular-nums">{wh(reading.totalMwh)} Wh</dd>
          </div>
        </dl>
        {power.session && (
          <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-4">
            <div>
              <dt className="text-sm text-muted">Payments</dt>
              <dd className="text-lg font-medium tabular-nums">{power.stats.payments}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Paid</dt>
              <dd className="text-lg font-medium tabular-nums">{ckb(power.stats.spentShannon, 6)} CKB</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Hub fees</dt>
              <dd className="text-lg font-medium tabular-nums">{ckb(power.stats.feesShannon, 6)} CKB</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Last payment</dt>
              <dd className="text-lg font-medium tabular-nums">
                {power.stats.lastMs === undefined ? "–" : `${power.stats.lastMs} ms`}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {power.session && !wallet && (
        <p className="text-muted">Unlock your wallet to keep paying. Power stops when your credit runs out.</p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">What are you powering?</legend>
        {(Object.keys(APPLIANCES) as Appliance[]).map((key) => (
          <label
            key={key}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border px-4 has-checked:bg-surface"
          >
            <input
              type="radio"
              name="appliance"
              checked={selected === key}
              onChange={() => pick(key)}
              className="size-5 accent-accent"
            />
            <span className="flex-1">{APPLIANCES[key].label}</span>
            <span className="text-muted tabular-nums">{APPLIANCES[key].watts} W</span>
          </label>
        ))}
      </fieldset>

      {power.error && <Alert>{power.error}</Alert>}
      {power.session ? (
        <button type="button" onClick={power.stop} className={button("secondary")}>
          Turn power off
        </button>
      ) : (
        <button type="button" onClick={() => power.start(selected)} disabled={!canPay} className={button()}>
          Turn power on
        </button>
      )}
      {power.session && <p className="text-center text-sm text-muted">Keep this screen open while your power is on.</p>}
    </>
  );
}
