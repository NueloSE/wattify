import type { SessionUser } from "@wattify/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "./api";
import { lockWallet } from "./wallet";

export const homeFor = (user: SessionUser) => ({ household: "/home", agent: "/agent", operator: "/operator" })[user.role];

/** The signed-in user; sends visitors to sign in, and other roles to their own page. */
export function useAccount(role: SessionUser["role"]) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    api<SessionUser>("/auth/me").then(
      (me) => (me.role === role ? setUser(me) : router.replace(homeFor(me))),
      (err: Error) => (err instanceof ApiError && err.status === 401 ? router.replace("/login") : setError(err.message)),
    );
  }, [role, router]);

  async function signOut() {
    await lockWallet();
    await api("/auth/logout", {});
    router.replace("/");
  }

  return { user, error, signOut };
}
