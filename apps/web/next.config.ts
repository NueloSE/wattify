import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

// One .env for the whole repo. Next exposes only NEXT_PUBLIC_* values to the browser.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const config: NextConfig = {
  // A self-contained server for the production image (apps/web/Dockerfile); the repo root holds the workspace.
  output: "standalone",
  outputFileTracingRoot: resolve("../.."),
  // The browser only ever talks to this origin. In production Caddy sends /api to the api before it gets here.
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
  // The dev server's badge would sit on the tab bar.
  devIndicators: false,
  allowedDevOrigins: ["*.trycloudflare.com"],
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
