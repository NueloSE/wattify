"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { button } from "@/components/button";
import { Glass } from "@/components/glass";
import { Wordmark } from "@/components/logo";
import { homeFor } from "@/lib/account";
import { passkeyError, signIn } from "@/lib/passkey";
import { unlockWallet } from "@/lib/wallet";

export default function Login() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function login() {
    setBusy(true);
    setError(undefined);
    try {
      const { user, keys } = await signIn();
      if (keys) void unlockWallet(keys, user.id);
      router.replace(homeFor(user));
    } catch (err) {
      setError(passkeyError(err));
      setBusy(false);
    }
  }

  return (
    <Glass>
      <Link href="/" aria-label="Wattify home" className="self-start">
        <Wordmark />
      </Link>
      <section className="my-auto flex flex-col gap-5 py-12">
        <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <button type="button" onClick={login} disabled={busy} className={button("primary", "lg")}>
          {busy ? "Waiting for passkey…" : "Sign in with passkey"}
        </button>
        <p className="text-center text-muted">
          New here?{" "}
          <Link href="/join" className="font-medium text-foreground underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </section>
    </Glass>
  );
}
