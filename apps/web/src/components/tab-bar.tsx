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
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="group flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-foreground"
              >
                <span className="rounded-full px-5 py-1 transition-colors group-aria-[current=page]:bg-accent-soft">
                  <Icon className="size-6" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
