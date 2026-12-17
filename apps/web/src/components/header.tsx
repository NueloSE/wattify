import type { ReactNode } from "react";
import { button } from "./button";
import { Wordmark } from "./logo";

export function Header({ title, onSignOut }: { title?: string; onSignOut?: () => void }) {
  return (
    <header className="flex items-center justify-between">
      <p className="flex items-center gap-2">
        <Wordmark />
        {title && <span className="text-muted">· {title}</span>}
      </p>
      {onSignOut && (
        <button type="button" onClick={onSignOut} className={`${button("secondary")} min-h-10 px-4 text-sm`}>
          Sign out
        </button>
      )}
    </header>
  );
}

export function Skeleton({ className = "h-32" }: { className?: string }) {
  return <div aria-hidden className={`${className} rounded-2xl bg-surface motion-safe:animate-pulse`} />;
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-danger">
      {children}
    </p>
  );
}
