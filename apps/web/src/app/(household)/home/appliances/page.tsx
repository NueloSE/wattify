"use client";

import { ApplianceBody, MAX_LOAD_W, type ApplianceView } from "@wattify/shared";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { button, card, input } from "@/components/button";
import { Alert, Skeleton } from "@/components/header";
import { api } from "@/lib/api";
import { useHousehold } from "@/lib/household";

export default function Appliances() {
  const { profile } = useHousehold();
  return (
    <>
      <Link href="/home" className="self-start py-2 font-medium text-muted underline-offset-4 hover:underline">
        ← Power
      </Link>
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Your appliances</h1>
        <p className="mt-2 text-muted">
          A real meter measures whatever is plugged in. This one is simulated, so tell it what you have.
        </p>
      </div>
      {profile.error && <Alert>{profile.error}</Alert>}
      {profile.data ? <List appliances={profile.data.appliances} /> : !profile.error && <Skeleton className="h-72" />}
      <Add />
    </>
  );
}

function List({ appliances }: { appliances: ApplianceView[] }) {
  const { profile, power } = useHousehold();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();
  const on = new Set(power.session?.load.map((a) => a.id));

  async function remove(a: ApplianceView) {
    setBusy(a.id);
    setError(undefined);
    try {
      await api(`/household/appliances/${a.id}`, undefined, "DELETE");
      await profile.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  }

  if (appliances.length === 0) {
    return <p className={`${card} text-muted`}>No appliances yet. Add the first one below.</p>;
  }
  return (
    <section aria-label="Appliances" className="flex flex-col gap-3">
      <ul className={`${card} divide-y divide-border py-1`}>
        {appliances.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="font-medium">{a.name}</p>
              <p className="text-sm text-muted tabular-nums">{a.watts.toLocaleString("en-NG")} W</p>
            </div>
            {on.has(a.id) ? (
              <span className="text-sm text-muted">On now</span>
            ) : (
              <button
                type="button"
                onClick={() => remove(a)}
                disabled={busy !== undefined}
                aria-label={`Remove ${a.name}`}
                className={`${button("secondary")} min-h-10 text-sm`}
              >
                {busy === a.id ? "Removing…" : "Remove"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <Alert>{error}</Alert>}
    </section>
  );
}

function Add() {
  const { profile } = useHousehold();
  const [name, setName] = useState("");
  const [watts, setWatts] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [added, setAdded] = useState<string>();

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setAdded(undefined);
    const body = ApplianceBody.safeParse({ name, watts: Number(watts) });
    if (!body.success) {
      return setError(
        body.error.issues[0].path[0] === "name"
          ? "Give it a name of up to 30 letters."
          : `Enter its power in watts, from 1 to ${MAX_LOAD_W.toLocaleString("en-NG")}.`,
      );
    }
    setBusy(true);
    try {
      await api("/household/appliances", body.data);
      await profile.reload();
      setAdded(body.data.name);
      setName("");
      setWatts("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={add} noValidate className={`${card} flex flex-col gap-4`} aria-labelledby="add-appliance">
      <h2 id="add-appliance" className="text-xl font-semibold">
        Add an appliance
      </h2>
      <label className="flex flex-col gap-2">
        <span className="font-medium">Name</span>
        <input
          name="name"
          required
          maxLength={30}
          autoComplete="off"
          placeholder="Iron, radio, phone charger…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={input}
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="font-medium">Power (watts)</span>
        <input
          name="watts"
          required
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          value={watts}
          onChange={(e) => setWatts(e.target.value.replace(/\D/g, ""))}
          className={`${input} tabular-nums`}
        />
        <span className="text-sm text-muted">Look for the number with a W on its label or plug.</span>
      </label>
      {error && <Alert>{error}</Alert>}
      <p className="text-sm text-muted" aria-live="polite">
        {added && `Added ${added}. It is on the Power tab now.`}
      </p>
      <button type="submit" disabled={busy} className={button()}>
        {busy ? "Adding…" : "Add appliance"}
      </button>
    </form>
  );
}
