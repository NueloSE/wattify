import type { NextConfig } from "next";
import { existsSync } from "node:fs";

// One .env for the whole repo. Next exposes only NEXT_PUBLIC_* values to the browser.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const config: NextConfig = {
  // The browser only ever talks to this origin; the api listens on loopback.
  rewrites: async () => [{ source: "/api/:path*", destination: "http://127.0.0.1:4000/api/:path*" }],
  // The in-browser Fiber node needs SharedArrayBuffer, which needs a cross-origin isolated page.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
      ],
    },
  ],
  // The demo runs on the dev server; its badge would sit on the tab bar.
  devIndicators: false,
  allowedDevOrigins: ["*.trycloudflare.com"],
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
