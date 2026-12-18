"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BoltIcon, ReceiptIcon, SlidersIcon } from "./icons";

const TABS = [
  { href: "/home", label: "Power", Icon: BoltIcon },
  { href: "/receipts", label: "Receipts", Icon: ReceiptIcon },
  { href: "/settings", label: "Settings", Icon: SlidersIcon },
];

export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex max-w-sm gap-1 rounded-full border border-border bg-surface p-1.5 shadow-[inset_0_1px_0_oklch(1_0_0/0.08),0_12px_32px_-8px_oklch(0_0_0/0.6)] backdrop-blur-xl">
        {TABS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="flex min-h-12 items-center justify-center gap-2 rounded-full text-sm font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-foreground aria-[current=page]:text-background"
              >
                <Icon className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
