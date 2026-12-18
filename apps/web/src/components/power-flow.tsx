import { HomeIcon, SunIcon } from "./icons";

const FLOW_DOTS = 8;

/** Power coming in from the mini-grid and payments going out: moving while power is on, still when it is off. */
export function PowerFlow({ on }: { on: boolean }) {
  const dots = (colour: string, outwards: boolean) =>
    Array.from({ length: FLOW_DOTS }, (_, i) => (
      <span
        key={i}
        className={`size-1.5 rounded-full ${colour} ${on ? "motion-safe:animate-chase" : "opacity-25"}`}
        style={{ animationDelay: `${(outwards ? FLOW_DOTS - i : i) * 0.11}s` }}
      />
    ));
  return (
    <div aria-hidden className="mt-4 flex items-center gap-3 text-xs text-muted">
      <span className="flex flex-col items-center gap-1">
        <SunIcon className="size-6 text-foreground" />
        Mini-grid
      </span>
      <span className="flex flex-1 flex-col gap-2">
        <span className="flex justify-between">{dots("bg-brand", false)}</span>
        <span className="flex justify-between">{dots("bg-foreground", true)}</span>
      </span>
      <span className="flex flex-col items-center gap-1">
        <HomeIcon className="size-6 text-foreground" />
        Your home
      </span>
    </div>
  );
}
