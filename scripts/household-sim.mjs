// Runs the phone's flow against a native household node:
// treasury deposit -> hub channel -> agent top-up -> 10 trampoline payments to the operator.
import { NODES, rpc, sleep, toCkb, toHex } from "./rpc.mjs";
import * as treasury from "./treasury.mjs";

const SIM = { url: process.env.SIM_RPC_URL ?? "http://127.0.0.1:8247" }; // test node: no RPC auth
const AMOUNT = 1_000_000n; // 0.01 CKB

const hub = (await rpc(NODES.hub, "node_info")).pubkey;
const operator = (await rpc(NODES.operator, "node_info")).pubkey;
let sim;
while (!(sim = await rpc(SIM, "node_info").catch(() => null))) await sleep(1000); // node may still be starting

const ready = async () =>
  (await rpc(SIM, "list_channels", { pubkey: hub })).channels.find((c) => c.state.state_name === "ChannelReady");

await rpc(SIM, "connect_peer", { address: "/dns4/fiber-nodes/tcp/8228", pubkey: hub, save: false });

if (!(await ready())) {
  const lock = treasury.lockOf(sim.default_funding_lock_script);
  if ((await treasury.balance(lock)) < 170n * 10n ** 8n) {
    console.log("deposit tx", await treasury.send([lock], 170));
  }
  await rpc(NODES.hub, "open_channel", { pubkey: sim.pubkey, funding_amount: toHex(200n * 10n ** 8n), public: false });
  while (!(await ready())) await sleep(10_000);
}

let channel = await ready();
if (BigInt(channel.local_balance) < 10n ** 8n) {
  const { payment_hash } = await rpc(NODES.hub, "send_payment", {
    target_pubkey: sim.pubkey, amount: toHex(5n * 10n ** 8n), keysend: true,
  });
  console.log("top-up", payment_hash);
  await sleep(2000);
  channel = await ready();
}
console.log(`household channel: mine ${toCkb(channel.local_balance)} CKB`);

// The household hands the payment to the hub (trampoline) and budgets exactly the hub's fee.
const [link] = (await rpc(NODES.hub, "list_channels", { pubkey: operator })).channels;
const hubFee = (AMOUNT * BigInt(link.tlc_fee_proportional_millionths) + 999_999n) / 1_000_000n;

const times = [];
for (let i = 1; i <= 10; i++) {
  const { invoice_address } = await rpc(NODES.operator, "new_invoice", {
    amount: toHex(AMOUNT), currency: "Fibt", expiry: toHex(120), allow_trampoline_routing: true,
  });
  const start = performance.now();
  let p = await rpc(SIM, "send_payment", {
    invoice: invoice_address,
    trampoline_hops: [hub],
    max_fee_amount: toHex(hubFee),
    max_fee_rate: toHex(20n), // per thousand: never more than 2%
    timeout: toHex(30n),
  });
  while (p.status !== "Success" && p.status !== "Failed") {
    await sleep(50);
    p = await rpc(SIM, "get_payment", { payment_hash: p.payment_hash });
  }
  const ms = Math.round(performance.now() - start);
  if (p.status === "Failed") throw new Error(`payment ${i} failed: ${p.failed_error}`);
  times.push(ms);
  console.log(`#${i} ${ms} ms fee=${BigInt(p.fee)} ${p.payment_hash}`);
}
times.sort((a, b) => a - b);
console.log(`median ${times[5]} ms, max ${times[9]} ms`);
process.exit(0);
