import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Space_Mono } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";

// ₦ ships in latin-ext and the Yoruba/Igbo underdot vowels in vietnamese.
const sans = Space_Grotesk({ subsets: ["latin", "latin-ext", "vietnamese"], variable: "--font-grotesk" });
const mono = Space_Mono({ weight: "400", subsets: ["latin"], variable: "--font-space-mono", preload: false });

export const metadata: Metadata = {
  title: "Wattify",
  description: "Electricity for your home, paid for by the watt-hour.",
  appleWebApp: { capable: true, title: "Wattify", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF6EE" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0805" },
  ],
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Rendered per request so every page carries this response's CSP nonce (src/proxy.ts).
  await connection();
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="bg-background text-foreground antialiased">
        {/* Phone-width by default; a page marked data-wide (the operator dashboard) gets the full desk, and
            one marked data-full (the landing page) the whole window. */}
        <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-8 has-[[data-wide]]:max-w-6xl has-[[data-full]]:max-w-none has-[[data-full]]:p-0">
          {children}
        </main>
      </body>
    </html>
  );
}
