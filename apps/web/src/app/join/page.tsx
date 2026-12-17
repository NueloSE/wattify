"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { button } from "@/components/button";
import { createAccount, passkeyError } from "@/lib/passkey";

const input =
  "min-h-12 w-full rounded-xl border border-border bg-background px-4 text-base " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function Join() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      await createAccount(String(form.get("displayName")), String(form.get("inviteCode") ?? ""));
      router.replace("/home");
    } catch (err) {
      setError(passkeyError(err));
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/" className="font-semibold tracking-tight">
        Wattify
      </Link>
      <form onSubmit={submit} className="my-auto flex flex-col gap-5 py-12">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Create your account</h1>
          <p className="mt-2 text-muted">A passkey on this phone signs you in and protects your wallet. No password.</p>
        </div>
        <label className="flex flex-col gap-2">
          <span className="font-medium">Your name</span>
          <input name="displayName" required maxLength={40} autoComplete="name" className={input} />
        </label>
        <details className="group">
          <summary className="cursor-pointer py-2 text-muted">I have an invite code</summary>
          <label className="mt-2 flex flex-col gap-2">
            <span className="font-medium">Invite code</span>
            <input name="inviteCode" maxLength={64} autoComplete="off" spellCheck={false} className={input} />
            <span className="text-sm text-muted">For agents and operators only.</span>
          </label>
        </details>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={button()}>
          {busy ? "Waiting for passkey…" : "Create account"}
        </button>
        <p className="text-center text-muted">
          Already have one?{" "}
          <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </form>
    </>
  );
}
