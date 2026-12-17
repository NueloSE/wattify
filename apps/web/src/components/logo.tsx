/** The Wattify mark, a sun disc with a bolt on ink. The same drawing as app/icon.svg. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden className={className}>
      <rect width="512" height="512" rx="112" fill="#211910" />
      <circle cx="256" cy="256" r="168" fill="#F9AD26" />
      <path d="M288 112 176 280h72l-24 120 112-172h-72z" fill="#211910" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight">
      <Mark className="size-7" />
      Wattify
    </span>
  );
}
