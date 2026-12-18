// Gives each Fiber node a new Biscuit root key and writes its RPC tokens to .env (PLAN §6.3). The api's
// token carries only the rights it uses; the admin token is for these scripts and the nodes' start-up.
// The root private keys are not kept: to rotate, run this again, then restart the nodes and the api.
// Needs the biscuit CLI: cargo install biscuit-cli --version 0.7.0 --locked
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ENV = new URL("../.env", import.meta.url);
const rights = (facts) => facts.map((f) => `${f};\n`).join("");
const both = (...scopes) => scopes.flatMap((s) => [`read("${s}")`, `write("${s}")`]);

// The rights each method needs are fixed by fnn (crates/fiber-lib/src/rpc/biscuit.rs, v0.10.1).
const API = {
  // node_info, list_channels, list_peers, open_channel, abandon_channel, send_payment, get_payment
  HUB: [...both("channels", "payments"), 'read("node")', 'read("peers")'],
  // node_info, list_channels, shutdown_channel, new_invoice, get_invoice, cancel_invoice
  OPERATOR: [...both("channels", "invoices"), 'read("node")'],
};
const ADMIN = [...both("node", "channels", "payments", "invoices", "peers"), 'read("graph")'];

const dir = mkdtempSync(join(tmpdir(), "wattify-rpc-")); // private to this user; removed below
const biscuit = (...args) => execFileSync("biscuit", args, { encoding: "utf8" }).trim();
let env = readFileSync(ENV, "utf8");
const set = (key, value) => {
  const line = new RegExp(`^${key}=.*$`, "m");
  env = line.test(env) ? env.replace(line, `${key}=${value}`) : `${env.trimEnd()}\n${key}=${value}\n`;
};
try {
  for (const node of ["HUB", "OPERATOR"]) {
    const key = join(dir, "key");
    writeFileSync(key, biscuit("keypair", "--only-private-key"), { mode: 0o600 });
    const token = (facts) => {
      writeFileSync(join(dir, "rights.dl"), rights(facts));
      return biscuit("generate", "--private-key-file", key, join(dir, "rights.dl"));
    };
    set(`${node}_BISCUIT_PUBLIC_KEY`, biscuit("keypair", "--from-file", key, "--only-public-key"));
    set(`${node}_RPC_TOKEN`, token(API[node]));
    set(`${node}_ADMIN_TOKEN`, token(ADMIN));
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
writeFileSync(ENV, env, { mode: 0o600 });
console.log("New node RPC keys and tokens are in .env. Restart the nodes (pnpm nodes:up) and the api.");
