"use client";

import type { ReactNode } from "react";
import { Alert, Skeleton } from "@/components/header";
import { TabBar } from "@/components/tab-bar";
import { useAccount } from "@/lib/account";
import { HouseholdProvider } from "@/lib/household";

export default function HouseholdLayout({ children }: { children: ReactNode }) {
  const { user, error, signOut } = useAccount("household");
  if (error) return <Alert>{error}</Alert>;
  if (!user) return <Skeleton className="h-72" />;
  return (
    <HouseholdProvider user={user} signOut={signOut}>
      <div className="flex flex-1 flex-col gap-6 pb-24">{children}</div>
      <TabBar />
    </HouseholdProvider>
  );
}
