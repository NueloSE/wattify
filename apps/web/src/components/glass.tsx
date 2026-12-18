import type { ReactNode } from "react";

/** The household look: dark tokens and see-through panels over a fixed dusk backdrop (globals.css). */
export function Glass({ children }: { children: ReactNode }) {
  return (
    <div data-glass className="ink flex flex-1 flex-col text-foreground">
      <div aria-hidden className="glass-sky fixed inset-0 -z-10" />
      {children}
    </div>
  );
}
