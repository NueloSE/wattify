import type { NextConfig } from "next";

const config: NextConfig = {
  // The browser only ever talks to this origin; the api listens on loopback.
  rewrites: async () => [{ source: "/api/:path*", destination: "http://127.0.0.1:4000/api/:path*" }],
  allowedDevOrigins: ["*.trycloudflare.com"],
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
