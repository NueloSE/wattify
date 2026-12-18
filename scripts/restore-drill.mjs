// Restore drill (PLAN §6.5): restores a node's newest encrypted backup into a throwaway container and
// compares it with the live node, without letting the copy resume any channel. The copy runs on a Docker
// network with no way out except ckb-readonly-proxy.mjs, so it can neither reach a Fiber peer nor put a
// transaction on chain. Usage: pnpm restore:drill <age identity file> [hub|operator]
import { execSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { NODES, rpc } from "./rpc.mjs";

const [identity, node = "hub"] = process.argv.slice(2);
if (!identity || !(node in NODES)) throw new Error("usage: restore-drill.mjs <age identity file> [hub|operator]");
// docker run -e passes it on to the restored node.
process.env.FIBER_SECRET_KEY_PASSWORD = process.env[`${node.toUpperCase()}_KEY_PASSWORD`];
const repo = new URL("..", import.meta.url).pathname;
const backup = readdirSync(`${repo}backups`).filter((f) => f.startsWith(`${node}-`)).sort().at(-1);
if (!backup) throw new Error(`no ${node} backup in backups/: run pnpm backup first`);

const IMAGE = "wattify-fiber-nodes";
const name = `wattify-drill-${node}`;
const sh = (cmd) => execSync(cmd, { encoding: "utf8", shell: "/bin/bash" }).trim();
const attempt = (f) => {
  try {
    return f();
  } catch {
    return null;
  }
};
const quiet = (cmd) => execSync(`${cmd} >/dev/null 2>&1 || true`, { shell: "/bin/bash" });
const cleanup = () => {
  quiet(`docker rm -f ${name} ${name}-ckb`);
  quiet(`docker network rm ${name}`);
  quiet(`docker volume rm -f ${name}`);
};

cleanup();
try {
  // fnn v0.10.1's own --restore deletes the restored tables (nervosnetwork/fiber#1729), so restore by hand:
  // the checkpoint becomes the store, with the backed-up key and node identity.
  sh(`docker volume create ${name}`);
  sh(
    `set -o pipefail; age -d -i ${identity} ${repo}backups/${backup} | docker run --rm -i --network none --user 0 \
      -v ${name}:/drill --entrypoint bash ${IMAGE} -c 'mkdir /drill/backup && tar -xz -C /drill/backup \
      && b=$(ls -d /drill/backup/*) && mkdir -p /drill/node/ckb /drill/node/fiber && cp $b/key /drill/node/ckb/key \
      && cp $b/sk /drill/node/fiber/sk && cp -r $b/db /drill/node/fiber/store && chown -R fiber:fiber /drill'`,
  );
  sh(`docker network create --internal ${name}`);
  sh(`docker run -d --name ${name}-ckb -v ${repo}scripts/ckb-readonly-proxy.mjs:/proxy.mjs:ro node:22-bookworm-slim node /proxy.mjs`);
  sh(`docker network connect --alias ckb ${name} ${name}-ckb`);
  sh(
    `docker run -d --name ${name} --network ${name} -e FIBER_SECRET_KEY_PASSWORD -v ${name}:/drill --entrypoint /opt/fnn/fnn \
      ${IMAGE} -c /etc/wattify/${node}.yml -d /drill/node --ckb-node-rpc-url http://ckb:8114 \
      --rpc-listening-addr 127.0.0.1:8227 --fiber-listening-addr /ip4/127.0.0.1/tcp/8228`,
  );
  const restored = (method, params) =>
    JSON.parse(
      sh(
        `docker exec ${name} curl -sf -H 'content-type: application/json' -d '${JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [params ?? {}] })}' http://127.0.0.1:8227`,
      ),
    ).result;
  const deadline = Date.now() + 120_000;
  let info;
  while (!(info = attempt(() => restored("node_info")))) {
    if (Date.now() > deadline) throw new Error(`the restored node did not start:\n${sh(`docker logs --tail 20 ${name} 2>&1`)}`);
    await sleep(2000);
  }

  const live = await rpc(NODES[node], "node_info");
  const was = (await rpc(NODES[node], "list_channels", {})).channels;
  const now = restored("list_channels").channels;
  const byId = new Map(was.map((c) => [c.channel_id, c]));
  const same = now.filter((c) => byId.get(c.channel_id)?.local_balance === c.local_balance).length;
  const check = (label, ok, detail) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${label}: ${detail}`);
    if (!ok) process.exitCode = 1;
  };
  console.log(`Restored ${backup} into ${name} (no route to any Fiber peer; chain writes refused)`);
  check("node identity", info.pubkey === live.pubkey, info.pubkey);
  check("CKB key", info.default_funding_lock_script.args === live.default_funding_lock_script.args,
    `funding lock args ${info.default_funding_lock_script.args}`);
  check("channels", now.length === was.length && now.every((c) => byId.has(c.channel_id)),
    `${now.length} restored, ${was.length} live; ${same} with the same balance as now`);
  check("peers", restored("list_peers").peers.length === 0, "none connected");
  const refused = sh(`docker logs ${name}-ckb 2>&1`);
  check("chain writes", !refused, refused || "none attempted");
} finally {
  cleanup();
}
