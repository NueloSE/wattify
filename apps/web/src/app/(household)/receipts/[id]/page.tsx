"use client";

import { forwardFee, RECEIPTS_PER_PAGE, type FiberConfig, type ReceiptDetail, type Tariff } from "@wattify/shared";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { card } from "@/components/button";
import { Alert, Skeleton } from "@/components/header";
import { CheckIcon, CopyIcon } from "@/components/icons";
import { pageOf, Pager } from "@/components/pager";
import { ckb, dateTime, duration, energy, naira, shortHash, wh } from "@/lib/format";
import { useHousehold } from "@/lib/household";
import { useApi } from "@/lib/use-api";

const clock = new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit", second: "2-digit" });

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useHousehold();
  const detail = useApi<ReceiptDetail>(`/receipts/${id}`);
  const config = useApi<FiberConfig>("/onboarding/config");
  const error = detail.error ?? config.error;

  return (
    <>
      <Link href="/receipts" className="self-start py-2 font-medium text-muted underline-offset-4 hover:underline">
        ← Receipts
      </Link>
      {error ? (
        <Alert>{error}</Alert>
      ) : !detail.data || !config.data || !profile.data ? (
        <Skeleton className="h-72" />
      ) : (
        <Receipt detail={detail.data} hubFeeMillionths={config.data.hubFeeMillionths} tariff={profile.data.tariff} />
      )}
    </>
  );
}

function Receipt({ detail, hubFeeMillionths, tariff }: { detail: ReceiptDetail; hubFeeMillionths: number; tariff: Tariff }) {
  const { session, payments } = detail;
  const pages = Math.ceil(payments.length / RECEIPTS_PER_PAGE);
  const page = Math.min(pageOf(useSearchParams().get("page")), Math.max(pages, 1));
  const shown = payments.slice((page - 1) * RECEIPTS_PER_PAGE, page * RECEIPTS_PER_PAGE);
  const paid = BigInt(session.paidShannon);
  // The wallet budgets each payment exactly the hub's forwarding fee, so the fee follows from the amounts.
  const fee = payments.reduce((sum, p) => sum + forwardFee(BigInt(p.amountShannon), hubFeeMillionths), 0n);
  const rows: [string, string, string?][] = [
    ["Energy used", session.energyMwh === null ? "Still running" : energy(session.energyMwh)],
    ["Power", naira(paid, tariff), `${ckb(paid, 6)} CKB`],
    [`Agent fee (${hubFeeMillionths / 10_000}%)`, naira(fee, tariff), `${ckb(fee, 6)} CKB`],
    ["Total", naira(paid + fee, tariff), `${ckb(paid + fee, 6)} CKB`],
  ];

  return (
    <>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{session.appliances.join(", ") || "Power"}</h1>
        <p className="mt-1 text-muted">
          {dateTime(session.startedAt)} · {session.endedAt ? duration(session.startedAt, session.endedAt) : "running now"}
        </p>
      </header>

      <dl className={`${card} divide-y divide-border py-1`}>
        {rows.map(([label, value, sub]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className={label === "Total" ? "font-semibold" : "text-muted"}>{label}</dt>
            <dd className="text-right">
              <span className="font-semibold tabular-nums">{value}</span>
              {sub && <span className="block text-sm text-muted tabular-nums">{sub}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="payments">
        <h2 id="payments" className="text-xl font-semibold">
          {payments.length} payments
        </h2>
        <p className="mt-1 text-sm text-muted">
          Each one paid the mini-grid over the Fiber Network. The payment hash is its proof.
        </p>
        <ol className={`${card} mt-3 divide-y divide-border py-1`}>
          {shown.map((p) => (
            <li key={p.paymentHash} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="text-muted tabular-nums">{clock.format(new Date(p.paidAt))}</span>
              <span className="tabular-nums">+{wh(p.energyMwh)} Wh</span>
              <CopyHash hash={p.paymentHash} />
            </li>
          ))}
        </ol>
        <div className="mt-3">
          <Pager page={page} pages={pages} href={(n) => `/receipts/${session.id}?page=${n}`} />
        </div>
      </section>
    </>
  );
}

function CopyHash({ hash }: { hash: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : `Copy payment hash ${hash}`}
      className="-mr-2 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 font-mono text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {shortHash(hash)}
      {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
    </button>
  );
}
