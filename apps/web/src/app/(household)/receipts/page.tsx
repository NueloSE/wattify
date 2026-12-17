"use client";

import { RECEIPTS_PER_PAGE, type Receipt, type ReceiptsPage, type Tariff } from "@wattify/shared";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { button, card } from "@/components/button";
import { Alert, Skeleton } from "@/components/header";
import { ChevronIcon } from "@/components/icons";
import { pageOf, Pager } from "@/components/pager";
import { applianceNames, ckb, dateTime, duration, energy, naira } from "@/lib/format";
import { useHousehold } from "@/lib/household";
import { useApi } from "@/lib/use-api";

export default function ReceiptsPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Receipts</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Receipts />
      </Suspense>
    </>
  );
}

function Receipts() {
  const { profile } = useHousehold();
  const page = pageOf(useSearchParams().get("page"));
  const receipts = useApi<ReceiptsPage>(`/receipts?page=${page}`);
  const tariff = profile.data?.tariff;

  return (
    <>
      {receipts.error ? (
        <div className="flex flex-col gap-3">
          <Alert>{receipts.error}</Alert>
          <button type="button" onClick={receipts.reload} className={button("secondary")}>
            Try again
          </button>
        </div>
      ) : !receipts.data || !tariff ? (
        <Skeleton className="h-64" />
      ) : receipts.data.total === 0 ? (
        <div className={`${card} flex flex-col gap-3`}>
          <p className="font-semibold">No receipts yet</p>
          <p className="text-muted">Every time you use power or your agent tops you up, the receipt shows here.</p>
          <Link href="/home" className={button("secondary")}>
            Go to power
          </Link>
        </div>
      ) : (
        <>
          <ul className={`${card} divide-y divide-border py-1`}>
            {receipts.data.receipts.map((r) => (
              <li key={`${r.kind}-${r.id}`}>
                <Row receipt={r} tariff={tariff} />
              </li>
            ))}
          </ul>
          <Pager
            page={page}
            pages={Math.ceil(receipts.data.total / RECEIPTS_PER_PAGE)}
            href={(n) => `/receipts?page=${n}`}
          />
        </>
      )}
    </>
  );
}

function Row({ receipt: r, tariff }: { receipt: Receipt; tariff: Tariff }) {
  if (r.kind === "topup") {
    return (
      <div className="flex items-center justify-between gap-3 py-4">
        <div>
          <p className="font-semibold">Top-up from your agent</p>
          <p className="text-sm text-muted">{dateTime(r.createdAt)}</p>
        </div>
        <div className="text-right">
          <p className="font-semibold tabular-nums">+₦{r.naira.toLocaleString("en-NG")}</p>
          <p className="text-sm text-muted tabular-nums">{ckb(BigInt(r.amountShannon))} CKB</p>
        </div>
      </div>
    );
  }
  return (
    <Link
      href={`/receipts/${r.id}`}
      className="flex items-center justify-between gap-3 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div>
        <p className="font-semibold">{applianceNames(r.appliances)}</p>
        <p className="text-sm text-muted">
          {dateTime(r.startedAt)} · {r.endedAt ? duration(r.startedAt, r.endedAt) : "running now"}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-right">
          <p className="font-semibold tabular-nums">{naira(BigInt(r.paidShannon), tariff)}</p>
          <p className="text-sm text-muted tabular-nums">{r.energyMwh === null ? "" : energy(r.energyMwh)}</p>
        </div>
        <ChevronIcon className="size-5 text-muted" />
      </div>
    </Link>
  );
}
