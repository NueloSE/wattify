import type { Metadata } from "next";
import { Space_Grotesk, Space_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// ₦ ships in latin-ext and the Yoruba/Igbo underdot vowels in vietnamese.
const sans = Space_Grotesk({ subsets: ["latin", "latin-ext", "vietnamese"], variable: "--font-grotesk" });
const mono = Space_Mono({ weight: "400", subsets: ["latin"], variable: "--font-space-mono", preload: false });

export const metadata: Metadata = {
  title: "Wattify",
  description: "Solar power, paid for by the watt-hour over the Fiber Network.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="bg-background text-foreground antialiased">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">{children}</main>
      </body>
    </html>
  );
}
