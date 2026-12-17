"use client";

import { APPLIANCES, type Appliance, type MeterReading, type SessionUser } from "@wattify/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { button } from "@/components/button";
import { api, ApiError } from "@/lib/api";
import { useMeter } from "@/lib/use-meter";

const wh = (mwh: number) =>
  (mwh / 1000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    api<SessionUser>("/auth/me").then(setUser, (err: Error) =>
      err instanceof ApiError && err.status === 401 ? router.replace("/login") : setError(err.message),
    );
  }, [router]);

  async function signOut() {
    await api("/auth/logout", {});
    router.replace("/");
  }

  return (
    <>
      <header className="flex items-center justify-between">
        <p className="font-semibold tracking-tight">Wattify</p>
        {user && (
          <button type="button" onClick={signOut} className={`${button("secondary")} min-h-10 px-4 text-sm`}>
            Sign out
          </button>
        )}
      </header>
      <section className="flex flex-1 flex-col gap-6 py-8">
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {!user && !error && <Skeleton />}
        {user?.role === "household" && <MeterPanel />}
        {user && user.role !== "household" && (
          <p className="text-muted">
            Signed in as {user.displayName} ({user.role}). The {user.role} console is not available yet.
          </p>
        )}
      </section>
    </>
  );
}

function MeterPanel() {
  const { reading, setReading, error } = useMeter();
  const [appliance, setAppliance] = useState<Appliance>("bulb");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string>();

  async function setPower(on: boolean, load: Appliance) {
    setBusy(true);
    setActionError(undefined);
    try {
      setReading(await api<MeterReading>("/meter/power", { on, appliance: load }));
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function pick(next: Appliance) {
    setAppliance(next);
    if (reading?.powerOn) void setPower(true, next);
  }

  if (!reading) {
    return error ? (
      <p role="alert" className="text-danger">
        {error}
      </p>
    ) : (
      <Skeleton />
    );
  }

  const outOfCredit = reading.creditMwh === 0;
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
        <p className="mt-6 text-sm text-muted">Credit left</p>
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
      </div>

      {outOfCredit && <p className="text-muted">Credit used up, so the meter switched your power off. Top up to continue.</p>}

      <fieldset className="flex flex-col gap-2" disabled={busy}>
        <legend className="mb-2 font-medium">What are you powering?</legend>
        {(Object.keys(APPLIANCES) as Appliance[]).map((key) => (
          <label
            key={key}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border px-4 has-checked:bg-surface"
          >
            <input
              type="radio"
              name="appliance"
              checked={appliance === key}
              onChange={() => pick(key)}
              className="size-5 accent-accent"
            />
            <span className="flex-1">{APPLIANCES[key].label}</span>
            <span className="text-muted tabular-nums">{APPLIANCES[key].watts} W</span>
          </label>
        ))}
      </fieldset>

      {actionError && (
        <p role="alert" className="text-danger">
          {actionError}
        </p>
      )}
      <button
        type="button"
        onClick={() => setPower(!reading.powerOn, appliance)}
        disabled={busy || (!reading.powerOn && outOfCredit)}
        className={button(reading.powerOn ? "secondary" : "primary")}
      >
        {reading.powerOn ? "Turn power off" : "Turn power on"}
      </button>
    </>
  );
}

function Skeleton() {
  return <div aria-hidden className="h-56 rounded-2xl bg-surface motion-safe:animate-pulse" />;
}
