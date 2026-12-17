import Link from "next/link";
import { button } from "./button";

/** Previous and Next between pages numbered from 1; nothing when everything fits on one page. */
export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages < 2) return null;
  const to = (target: number, label: string) =>
    target < 1 || target > pages ? (
      <span aria-disabled="true" className={`${button("secondary")} pointer-events-none opacity-50`}>
        {label}
      </span>
    ) : (
      <Link href={href(target)} scroll={false} className={button("secondary")}>
        {label}
      </Link>
    );
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      {to(page - 1, "Previous")}
      <span className="text-sm text-muted tabular-nums">
        Page {page} of {pages}
      </span>
      {to(page + 1, "Next")}
    </nav>
  );
}

/** The `page` search param, from 1. */
export const pageOf = (param: string | null) => Math.max(1, Math.floor(Number(param)) || 1);
