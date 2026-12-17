import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wattify",
  description: "Solar power, paid for by the watt-hour over the Fiber Network.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground antialiased">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">{children}</main>
      </body>
    </html>
  );
}
