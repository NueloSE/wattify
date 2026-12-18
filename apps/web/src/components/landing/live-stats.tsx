"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Stats {
  payments: number;
  energyWh: number;
  homes: number;
}

const REFRESH_MS = 15_000;
const DIGITS = [..."0123456789"];

/** Digits roll from 0 into place, and roll again whenever the value changes. */
function Odometer({ value }: { value: string }) {
  const [shown, setShown] = useState(() => value.replace(/\d/g, "0"));
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span role="img" aria-label={value} className="inline-flex">
      {[...shown].map((c, i) =>
        /\d/.test(c) ? (
          <span key={i} aria-hidden className="odo-col">
            <span className="invisible">{c}</span>
            <span className="odo-strip" style={{ transform: `translateY(-${c}em)`, transitionDelay: `${i * 70}ms` }}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden>
            {c}
          </span>
        ),
      )}
    </span>
  );
}

/** Real totals from this deployment's database, refreshed while the page is open. */
export function LiveStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = () => api<Stats>("/stats").then(setStats, () => setFailed(true));
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (failed && !stats) return null;
  const items: [number | undefined, string, string][] = [
    [stats?.payments, "", "Payments over Fiber"],
    [stats?.energyWh, "Wh", "Energy paid for"],
    [stats?.homes, "", "Homes signed up"],
  ];

  return (
    <dl className="grid grid-cols-3 gap-4">
      {items.map(([value, unit, label]) => (
        <div key={label} className="flex flex-col-reverse items-center gap-1.5">
          <dt className="text-xs text-muted sm:text-sm">{label}</dt>
          <dd className="flex h-10 items-end gap-1 text-3xl font-medium tracking-tight tabular-nums sm:text-[40px]">
            {value === undefined ? (
              <span className="h-8 w-20 rounded-md bg-surface motion-safe:animate-pulse" />
            ) : (
              <>
                <Odometer value={value.toLocaleString("en-NG")} />
                {unit && <span className="pb-1 text-base text-muted">{unit}</span>}
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
