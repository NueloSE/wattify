import { defineConfig } from "vite";

// COOP/COEP make the page cross-origin isolated, which the Fiber WASM node needs
// (SharedArrayBuffer). In production Caddy sets the same headers.
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    headers: isolation,
    allowedHosts: [".trycloudflare.com"],
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  optimizeDeps: { exclude: ["@nervosnetwork/fiber-js"] },
  build: { target: "esnext" },
});
