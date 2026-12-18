"use client";

import type { ReactNode } from "react";
import { Glass } from "@/components/glass";
import { Alert, Skeleton } from "@/components/header";
import { TabBar } from "@/components/tab-bar";
import { useAccount } from "@/lib/account";
import { HouseholdProvider } from "@/lib/household";

export function HouseholdShell({ children }: { children: ReactNode }) {
  const { user, error, signOut } = useAccount("household");
  return (
    <Glass>
      {error ? (
        <Alert>{error}</Alert>
      ) : !user ? (
        <Skeleton className="h-72" />
      ) : (
        <HouseholdProvider user={user} signOut={signOut}>
          <div className="flex flex-1 flex-col gap-6 pb-28">{children}</div>
          <TabBar />
        </HouseholdProvider>
      )}
    </Glass>
  );
}
