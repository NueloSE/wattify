"use client";

import { useState } from "react";
import { shortHash } from "@/lib/format";
import { CheckIcon, CopyIcon } from "./icons";

/** A payment hash, shortened, that copies in full. */
export function CopyHash({ hash }: { hash: string }) {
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
      className="-mx-2 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 font-mono text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {shortHash(hash)}
      {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
    </button>
  );
}
