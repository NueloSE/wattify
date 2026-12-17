import { Fiber, type HexString } from "@nervosnetwork/fiber-js";
import { parseDocument } from "yaml";
import { ccc } from "@ckb-ccc/core";
import * as passkey from "./passkey";

type Config = { hubAddress: string; hubPubkey: string; operatorPubkey: string; hubFeeMillionths: number };

const $ = (id: string) => document.getElementById(id)!;
const hex = (n: bigint) => `0x${n.toString(16)}` as HexString;
const ckb = (v: string) => `${(Number(BigInt(v)) / 1e8).toFixed(4)} CKB`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Phones have no devtools, so the page keeps its own log.
function log(msg: string) {
  $("log").textContent += `${new Date().toISOString().slice(11, 19)} ${msg}\n`;
}
function enable(...ids: string[]) {
  for (const id of ids) ($(id) as HTMLButtonElement).disabled = false;
}
function show(id: string, rows: Record<string, string>) {
  $(id).innerHTML = Object.entries(rows).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
}

const token = $("token") as HTMLInputElement;
token.value = sessionStorage.getItem("spikeToken") ?? "";
token.onchange = () => sessionStorage.setItem("spikeToken", token.value);

async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-spike-token": token.value },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json;
}

let fiber: Fiber;
let cfg: Config;
let me: string;
let myAddress: string;

async function start(keys: passkey.NodeKeys) {
  if (!crossOriginIsolated) throw new Error("page is not cross-origin isolated");
  cfg = await api<Config>("/api/config");
  fiber = new Fiber();

  const config = parseDocument(fiber.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), { schema: "failsafe" });
  config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
  config.setIn(["fiber", "bootnode_addrs"], []);
  config.setIn(["fiber", "announce_listening_addr"], "false");

  await fiber.start(config.toString({ lineWidth: 0 }), keys.fiberKey, keys.ckbKey, undefined, "info", "/wattify");
  keys.fiberKey.fill(0);
  keys.ckbKey.fill(0);

  const info = await fiber.nodeInfo();
  me = info.pubkey;
  const s = info.default_funding_lock_script;
  const address = ccc.Address.fromScript(
    ccc.Script.from({ codeHash: s.code_hash, hashType: s.hash_type, args: s.args }),
    new ccc.ClientPublicTestnet(),
  );
  myAddress = address.toString();
  show("nodeInfo", { pubkey: me, address: myAddress });

  await fiber.connectPeer({ address: cfg.hubAddress, pubkey: cfg.hubPubkey });
  log(`connecting to hub via ${cfg.hubAddress}`);
  enable("btnChannel", "btnRefresh");
  setTimeout(refresh, 3000);
}

async function refresh() {
  const [{ peers }, { channels }] = await Promise.all([fiber.listPeers(), fiber.listChannels({})]);
  const rows: Record<string, string> = { peers: String(peers.length) };
  for (const c of channels) {
    rows[c.channel_id.slice(0, 10)] = `${c.state.state_name} · mine ${ckb(c.local_balance)} · hub ${ckb(c.remote_balance)}`;
  }
  show("chanInfo", rows);
  if (channels.some((c) => c.state.state_name === "ChannelReady")) enable("btnTopup", "btnPay", "btnPay10");
  return channels;
}

// PLAN §6.2: never pay an invoice we did not ask for, to someone else, for another amount.
async function pay(amount: bigint) {
  const { invoice, paymentHash } = await api<{ invoice: string; paymentHash: string }>("/api/invoice", {
    amountShannon: amount.toString(),
  });
  const parsed = (await fiber.parseInvoice({ invoice })).invoice;
  const payee = parsed.data.attrs.find((a) => "PayeePublicKey" in a) as { PayeePublicKey: string } | undefined;
  if (
    parsed.currency !== "Fibt" ||
    BigInt(parsed.amount ?? 0) !== amount ||
    parsed.data.payment_hash !== paymentHash ||
    (payee && payee.PayeePublicKey.replace(/^0x/, "") !== cfg.operatorPubkey.replace(/^0x/, ""))
  ) {
    throw new Error("invoice failed verification");
  }

  // A trampoline gets the payer's whole fee budget, so budget exactly the hub's fee (Fiber rounds up).
  const fee = (amount * BigInt(cfg.hubFeeMillionths) + 999_999n) / 1_000_000n;
  if (fee * 50n > amount) throw new Error("hub fee is above the 2% cap");

  const startedAt = performance.now();
  let payment = await fiber.sendPayment({
    invoice,
    // The hub finds the route to the operator; the phone only needs its own channel to the hub.
    trampoline_hops: [cfg.hubPubkey],
    max_fee_amount: hex(fee),
    max_fee_rate: hex(20n), // per thousand; the default (0.5%) is below the hub's fee
    timeout: hex(30n),
  });
  while (payment.status !== "Success" && payment.status !== "Failed") {
    await sleep(50);
    payment = await fiber.getPayment({ payment_hash: payment.payment_hash });
  }
  if (payment.status === "Failed") throw new Error(`payment failed: ${payment.failed_error}`);
  return { ms: Math.round(performance.now() - startedAt), fee: BigInt(payment.fee), hash: payment.payment_hash };
}

function action(id: string, fn: () => Promise<void>) {
  const button = $(id) as HTMLButtonElement;
  button.onclick = async () => {
    button.disabled = true;
    try {
      await fn();
    } catch (e) {
      log(`error: ${(e as Error).message}`);
    } finally {
      button.disabled = false;
    }
  };
}

action("btnCreate", async () => start(await passkey.create("Wattify household")));
action("btnUnlock", async () => start(await passkey.unlock()));
action("btnRefresh", async () => void (await refresh()));

action("btnChannel", async () => {
  // Requests that never got funded are dead on the hub's side; drop our copies too.
  for (const c of await refresh()) {
    if (c.state.state_name === "NegotiatingFunding") await fiber.abandonChannel({ channel_id: c.channel_id });
  }
  log("sending your 170 CKB deposit and opening the channel (1–3 min, keep this screen on)");
  log(`open-channel: ${JSON.stringify(await api("/api/open-channel", { pubkey: me, address: myAddress }))}`);
  while (!(await refresh()).some((c) => c.state.state_name === "ChannelReady")) await sleep(10_000);
  log("channel ready");
});

action("btnTopup", async () => {
  log(`top-up: ${JSON.stringify(await api("/api/topup", { pubkey: me }))}`);
  await refresh();
});

action("btnPay", async () => {
  const r = await pay(1_000_000n);
  show("payInfo", { latency: `${r.ms} ms`, fee: `${r.fee} shannons`, hash: r.hash });
  await refresh();
});

action("btnPay10", async () => {
  const times: number[] = [];
  for (let i = 1; i <= 10; i++) {
    const r = await pay(1_000_000n);
    times.push(r.ms);
    log(`#${i} ${r.ms} ms ${r.hash}`);
  }
  times.sort((a, b) => a - b);
  show("payInfo", { payments: "10", median: `${times[5]} ms`, max: `${times[9]} ms` });
  await refresh();
});
