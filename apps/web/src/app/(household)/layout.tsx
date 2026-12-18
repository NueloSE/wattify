import type { Viewport } from "next";
import type { ReactNode } from "react";
import { HouseholdShell } from "./shell";

export const viewport: Viewport = { themeColor: "#1E1813" };

export default function HouseholdLayout({ children }: { children: ReactNode }) {
  return <HouseholdShell>{children}</HouseholdShell>;
}
