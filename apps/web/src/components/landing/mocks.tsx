import type { ReactNode } from "react";
import { Mark } from "../logo";
import { PowerFlow } from "../power-flow";

// The real screens, drawn with example figures at the demo tariff (₦300 per kWh, ₦10 per CKB).

function Mock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left text-[13px] shadow-[0_1px_2px_oklch(0.2_0.02_70/0.06),0_12px_32px_-12px_oklch(0.2_0.02_70/0.18)]">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <span className="flex items-center gap-2 font-medium">
          <Mark className="size-4" />
          {title}
        </span>
        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted">Example</span>
      </div>
      {children}
    </div>
  );
}

const Dot = ({ on }: { on: boolean }) => <span className={`size-1.5 shrink-0 rounded-full ${on ? "bg-brand" : "bg-border"}`} />;

const HOMES: [string, string, boolean][] = [
  ["Adébáyọ̀", "Home 2", true],
  ["Ngozi", "Home 4", true],
  ["Chidi", "Home 5", false],
];

export function AgentMock() {
  return (
    <Mock title="Agent">
      <div className="grid flex-1 sm:grid-cols-[1fr_1.1fr] sm:divide-x sm:divide-border">
        <ul className="hidden flex-col gap-1 p-3 sm:flex">
          {HOMES.map(([name, meter, online], i) => (
            <li key={name} className={`flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 ${i === 0 ? "bg-accent-soft" : ""}`}>
              <span className="truncate">
                <span className="font-medium">{name}</span> <span className="text-muted">· {meter}</span>
              </span>
              <span className={`flex items-center gap-1.5 text-[11px] ${online ? "" : "text-muted"}`}>
                <Dot on={online} />
                {online ? "Online" : "Offline"}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-muted">
            Cash from <span className="font-medium text-foreground">Adébáyọ̀ · Home 2</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {["₦100", "₦200", "₦500", "₦1,000"].map((amount) => (
              <span
                key={amount}
                className={`rounded-lg border px-2.5 py-1 tabular-nums ${amount === "₦500" ? "border-foreground bg-foreground text-background" : "border-border"}`}
              >
                {amount}
              </span>
            ))}
          </div>
          <p className="text-muted tabular-nums">= 50 CKB at ₦10 per CKB</p>
          <span className="flex h-9 items-center justify-center rounded-lg bg-accent font-semibold text-on-accent">Send ₦500</span>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 border-t border-border p-4">
        {[
          ["Cash taken today", "₦4,300", "12 top-ups"],
          ["Hub fees today", "₦1.86", "1% of each payment"],
        ].map(([label, value, sub]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className="text-xl font-semibold tracking-tight tabular-nums">{value}</dd>
            <dd className="text-[11px] text-muted">{sub}</dd>
          </div>
        ))}
      </dl>
    </Mock>
  );
}

const PAYMENTS: [string, string][] = [
  ["0x8c1e…0b9f", "19:48:05"],
  ["0x41d7…e2a0", "19:48:00"],
  ["0x9b02…7c13", "19:47:55"],
];

export function PowerMock() {
  return (
    <Mock title="Home">
      <div className="flex flex-col p-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 font-semibold">
            <span className="size-2 rounded-full bg-brand motion-safe:animate-pulse" />
            Power on
          </span>
          <span className="text-muted tabular-nums">130 W</span>
        </div>
        <PowerFlow on />
        <p className="mt-4 text-muted">Used this session</p>
        <p className="text-3xl font-semibold tracking-tight tabular-nums">2.3 Wh</p>
        <p className="text-muted tabular-nums">₦0.70 paid · 13 payments</p>
        <div className="mt-3 flex justify-between">
          <span className="text-muted">Paid ahead</span>
          <span className="tabular-nums">8 s</span>
        </div>
        <span className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border">
          <span className="block h-full w-4/5 rounded-full bg-brand" />
        </span>
        <ol className="mt-3 divide-y divide-border">
          {PAYMENTS.map(([hash, time]) => (
            <li key={hash} className="flex items-center justify-between gap-2 py-1.5 tabular-nums">
              <span className="text-muted">{time}</span>
              <span className="font-mono text-[11px] text-muted">{hash}</span>
              <span>₦0.05</span>
            </li>
          ))}
        </ol>
      </div>
    </Mock>
  );
}

export function ReceiptMock() {
  const rows = [
    ["Energy used", "13.0 Wh"],
    ["Power", "₦3.90"],
    ["Agent fee (1%)", "₦0.04"],
    ["Total", "₦3.94"],
  ];
  return (
    <Mock title="Receipt">
      <div className="flex flex-col p-4">
        <p className="text-base font-semibold">Fan, TV</p>
        <p className="text-muted">Today, 19:42 · 6 min</p>
        <dl className="mt-3 divide-y divide-border">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between py-1.5 tabular-nums">
              <dt className={label === "Total" ? "font-semibold" : "text-muted"}>{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-muted">72 payments</p>
        <ul className="mt-1 font-mono text-[11px] text-muted">
          {["0x8c1e94d2…41e70b9f", "0x41d7a03c…9b5de2a0", "0x9b02f6e1…c4a17c13"].map((hash) => (
            <li key={hash} className="py-0.5">
              {hash}
            </li>
          ))}
        </ul>
      </div>
    </Mock>
  );
}

const METERS: [string, string, string, number][] = [
  ["Home 2", "Adébáyọ̀", "Fan, TV", 130],
  ["Home 4", "Ngozi", "Fridge, bulbs", 95],
  ["Home 1", "Fúnmi", "Bulbs", 20],
  ["Home 5", "Chidi", "Off", 0],
];

export function OperatorMock() {
  return (
    <Mock title="Operator">
      <div className="grid flex-1 gap-4 p-4 sm:grid-cols-[0.8fr_1.2fr]">
        <div className="grid grid-cols-2 content-start gap-3 sm:grid-cols-1">
          {[
            ["Power on now", "3 of 5", "3 paying sessions"],
            ["Paid today", "₦412.80", "1.38 kWh sold"],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-xl border border-border p-3">
              <p className="text-muted">{label}</p>
              <p className="text-xl font-semibold tracking-tight tabular-nums">{value}</p>
              <p className="text-[11px] text-muted">{sub}</p>
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <p className="font-semibold">Meters</p>
            <p className="text-[11px] text-muted">Simulated</p>
          </div>
          <ul className="mt-1 divide-y divide-border">
            {METERS.map(([meter, name, load, watts]) => (
              <li key={meter} className="flex items-center justify-between gap-3 py-2">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className={`size-2 shrink-0 rounded-full ${watts ? "bg-brand motion-safe:animate-pulse" : "bg-border"}`} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {meter} <span className="font-normal text-muted">· {name}</span>
                    </span>
                    <span className="block text-[11px] text-muted">{load}</span>
                  </span>
                </span>
                <span className={`tabular-nums ${watts ? "" : "text-muted"}`}>{watts ? `${watts} W` : "Off"}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Mock>
  );
}
