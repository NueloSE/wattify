"use client";

import {
  PAGE_SIZE, TariffBody, type OperatorChannel, type OperatorChannels, type OperatorMeter, type OperatorOverview,
  type OperatorPayment, type Page, type Tariff, type TariffView,
} from "@wattify/shared";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent, type ReactNode } from "react";
import { button, card, input } from "@/components/button";
import { CopyHash } from "@/components/copy-hash";
import { Alert, Header, Skeleton } from "@/components/header";
import { pageOf, Pager } from "@/components/pager";
import { useAccount } from "@/lib/account";
import { api } from "@/lib/api";
import { applianceNames, ckb, dateTime, energy, explorerTx, naira, wh } from "@/lib/format";
import { useApi } from "@/lib/use-api";

const LIVE_MS = 2000;
const clock = new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit", second: "2-digit" });

export default function Operator() {
  const { user, error, signOut } = useAccount("operator");
  return (
    <div data-wide className="flex flex-1 flex-col gap-6">
      <Header title="Operator" onSignOut={user && signOut} />
      {error && <Alert>{error}</Alert>}
      {user ? (
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Dashboard />
        </Suspense>
      ) : (
        !error && <Skeleton className="h-96" />
      )}
    </div>
  );
}

function Dashboard() {
  const overview = useApi<OperatorOverview>("/operator/overview", LIVE_MS);
  if (!overview.data) return overview.error ? <Alert>{overview.error}</Alert> : <Skeleton className="h-96" />;
  const { tariff } = overview.data;
  return (
    <>
      <Overview overview={overview.data} />
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Payments tariff={tariff} />
        <Meters />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <TariffSettings tariff={tariff} onSaved={overview.reload} />
        <Channels tariff={tariff} revenue={BigInt(overview.data.revenueShannon)} />
      </div>
      <p className="text-sm text-muted">
        Testnet demo. Meters are simulated; every payment is a real Fiber payment to the operator node on the CKB
        testnet.
      </p>
    </>
  );
}

function Overview({ overview: o }: { overview: OperatorOverview }) {
  const paid = BigInt(o.paidTodayShannon);
  const revenue = BigInt(o.revenueShannon);
  return (
    <section aria-label="Today" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label="Power on now" value={`${o.metersOn} of ${o.meters}`} sub={`${o.sessions} paying sessions`} />
      <Stat label="Energy sold today" value={energy(o.energyTodayMwh)} sub={`${o.paymentsToday} payments`} />
      <Stat label="Paid today" value={naira(paid, o.tariff)} sub={`${ckb(paid, 6)} CKB`} />
      <Stat label="Ready to cash out" value={naira(revenue, o.tariff)} sub={`${ckb(revenue, 6)} CKB`} />
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className={card}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="text-sm text-muted tabular-nums">{sub}</p>
    </div>
  );
}

function Section({ id, title, aside, children }: { id: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`${card} flex flex-col gap-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Payments({ tariff }: { tariff: Tariff }) {
  const page = pageOf(useSearchParams().get("page"));
  // Only the newest page changes; older pages stay put while the operator reads them.
  const payments = useApi<Page<OperatorPayment>>(`/operator/payments?page=${page}`, page === 1 ? LIVE_MS : undefined);
  const now = Date.now();

  return (
    <Section
      id="payments"
      title="Payments"
      aside={page === 1 && <span className="text-sm text-muted">Live · every 5 s per home</span>}
    >
      {payments.error && <Alert>{payments.error}</Alert>}
      {!payments.data ? (
        <Skeleton className="h-96" />
      ) : payments.data.total === 0 ? (
        <p className="text-muted">No payments yet. They show here as soon as a household turns power on.</p>
      ) : (
        <>
          <ol className="-mx-2 divide-y divide-border">
            {payments.data.items.map((p) => (
              <li
                key={p.id}
                className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-lg px-2 py-2 motion-safe:transition-colors motion-safe:duration-1000 ${
                  now - Date.parse(p.paidAt) < 4000 ? "bg-accent-soft" : ""
                }`}
              >
                <span className="text-sm text-muted tabular-nums">{clock.format(new Date(p.paidAt))}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {p.household} · {p.meter}
                  </span>
                  <CopyHash hash={p.paymentHash} />
                </span>
                <span className="text-right tabular-nums">
                  <span className="block font-semibold">{naira(BigInt(p.amountShannon), tariff)}</span>
                  <span className="block text-sm text-muted">{wh(p.energyMwh)} Wh</span>
                </span>
              </li>
            ))}
          </ol>
          <Pager page={page} pages={Math.ceil(payments.data.total / PAGE_SIZE)} href={(n) => `/operator?page=${n}`} />
        </>
      )}
    </Section>
  );
}

function Meters() {
  const meters = useApi<OperatorMeter[]>("/operator/meters", LIVE_MS);
  return (
    <Section id="meters" title="Meters" aside={<span className="text-sm text-muted">Simulated</span>}>
      {meters.error && <Alert>{meters.error}</Alert>}
      {!meters.data ? (
        <Skeleton className="h-96" />
      ) : (
        <ul className="divide-y divide-border">
          {meters.data.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden
                  className={`size-2.5 shrink-0 rounded-full ${m.powerOn ? "bg-brand motion-safe:animate-pulse" : "bg-border"}`}
                />
                <div className="min-w-0">
                  <p className="font-medium">
                    {m.name}
                    <span className="font-normal text-muted"> · {m.household ?? "free"}</span>
                  </p>
                  <p className="truncate text-sm text-muted">
                    {m.powerOn ? applianceNames(m.appliances) : `Off · ${energy(m.totalMwh)} used in all`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-right text-sm tabular-nums">
                {m.powerOn ? `${Math.round(m.watts)} W` : <span className="text-muted">Off</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function TariffSettings({ tariff, onSaved }: { tariff: Tariff; onSaved: () => Promise<unknown> }) {
  const history = useApi<TariffView[]>("/operator/tariffs");
  const [price, setPrice] = useState(String(tariff.nairaPerKwh));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const { minValue: min, maxValue: max } = TariffBody.shape.nairaPerKwh;

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSaved(false);
    const body = TariffBody.safeParse({ nairaPerKwh: Number(price) });
    if (!body.success) return setError(`Enter a price from ₦${min} to ₦${max} per kWh.`);
    setBusy(true);
    try {
      await api("/operator/tariff", body.data, "PUT");
      await Promise.all([onSaved(), history.reload()]);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section id="tariff" title="Tariff">
      <form onSubmit={save} noValidate className="flex flex-col gap-2">
        <label htmlFor="price" className="font-medium">
          Price per kWh (₦)
        </label>
        <div className="flex gap-2">
          <input
            id="price"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
            className={`${input} tabular-nums`}
          />
          <button type="submit" disabled={busy} className={button()}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
        <p className="text-sm text-muted">
          From ₦{min} to ₦{max}. Applies to power sessions that start after you save. Demo rate: ₦{tariff.nairaPerCkb}{" "}
          per CKB.
        </p>
        {error && <Alert>{error}</Alert>}
        <p className="text-sm" aria-live="polite">
          {saved && `Saved: ₦${tariff.nairaPerKwh} per kWh.`}
        </p>
      </form>
      {history.data && history.data.length > 1 && (
        <div>
          <h3 className="text-sm text-muted">Recent prices</h3>
          <ul className="mt-1 text-sm tabular-nums">
            {history.data.map((t) => (
              <li key={t.effectiveFrom} className="flex justify-between py-1">
                <span>₦{t.nairaPerKwh} per kWh</span>
                <span className="text-muted">from {dateTime(t.effectiveFrom)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

const STATES: Record<string, string> = { ChannelReady: "Open", ShuttingDown: "Closing", Closed: "Closed" };

function Channels({ tariff, revenue }: { tariff: Tariff; revenue: bigint }) {
  const channels = useApi<OperatorChannels>("/operator/channels", 5000);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const cashout = channels.data?.cashout;
  const running = cashout && cashout.state !== "failed";

  async function cashOut() {
    setBusy(true);
    setError(undefined);
    try {
      await api("/operator/cashout", {});
      setConfirming(false);
      await channels.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section id="channels" title="Channels and cash-out">
      <p className="text-muted">
        Households pay you through your channel with the agent hub. Cashing out closes that channel and sends your side
        to your CKB address on-chain. The hub opens a new channel first, so power keeps flowing.
      </p>
      {channels.error && <Alert>{channels.error}</Alert>}
      {!channels.data ? (
        <Skeleton className="h-40" />
      ) : (
        <ul className="divide-y divide-border">
          {channels.data.channels.map((c) => (
            <ChannelRow key={c.channelId} channel={c} tariff={tariff} />
          ))}
        </ul>
      )}
      {running ? (
        <p role="status" className="rounded-xl bg-accent-soft p-4 font-medium">
          {cashout.state === "opening"
            ? "Opening a new channel so households keep paying… This takes 1–3 minutes."
            : "Closing the old channel and sending your revenue on-chain…"}
        </p>
      ) : confirming ? (
        <div className="flex flex-col gap-3 rounded-xl bg-accent-soft p-4">
          <p className="font-semibold">
            Cash out {naira(revenue, tariff)} ({ckb(revenue, 6)} CKB) to your CKB address?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={button("secondary")}>
              Cancel
            </button>
            <button type="button" onClick={cashOut} disabled={busy} className={button()}>
              {busy ? "Starting…" : "Cash out"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={revenue === 0n}
          className={button("secondary")}
        >
          Cash out {naira(revenue, tariff)}
        </button>
      )}
      {cashout?.state === "failed" && <Alert>Cash-out stopped: {cashout.error}</Alert>}
      {error && <Alert>{error}</Alert>}
    </Section>
  );
}

function ChannelRow({ channel: c, tariff }: { channel: OperatorChannel; tariff: Tariff }) {
  const local = BigInt(c.localShannon);
  const open = c.state === "ChannelReady";
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-medium">
          <span aria-hidden className={`size-2.5 rounded-full ${open ? "bg-brand" : "bg-border"}`} />
          {STATES[c.state] ?? "Opening"}
        </span>
        <span className="text-sm text-muted">opened {dateTime(c.createdAt)}</span>
      </div>
      <p className="text-sm text-muted tabular-nums">
        {c.state === "Closed" ? "Cashed out" : "Your side"} {naira(local, tariff)} ({ckb(local, 6)} CKB)
        {open && ` · can still receive ${ckb(BigInt(c.remoteShannon))} CKB`}
      </p>
      {c.closeTx && (
        <a
          href={explorerTx(c.closeTx)}
          target="_blank"
          rel="noreferrer"
          className="self-start text-sm font-medium underline underline-offset-4"
        >
          See the cash-out on the CKB explorer
        </a>
      )}
    </li>
  );
}
