// Phase 0 spike API, not the real backend. Every route except /api/config needs SPIKE_TOKEN,
// because open-channel spends the hub's CKB.
import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { ccc } from "@ckb-ccc/core";
import { NODES, rpc, sleep, toHex } from "../../scripts/rpc.mjs";
import * as treasury from "../../scripts/treasury.mjs";

const { SPIKE_TOKEN, HUB_PUBLIC_HOST } = process.env;
if (!SPIKE_TOKEN || !HUB_PUBLIC_HOST) throw new Error("SPIKE_TOKEN and HUB_PUBLIC_HOST must be set");

const PUBKEY = /^0[23][0-9a-f]{64}$/i;
const HASH = /^0x[0-9a-f]{64}$/i;
const MAX_INVOICE = 10_000_000n; // 0.1 CKB
// fnn makes the accepting side fund its own reserve (99 CKB cell + 1 CKB fee). The extra 70
// keeps the household's change above the 61 CKB minimum cell size.
const DEPOSIT_CKB = 170;
const TOPUP = 500_000_000n; // 5 CKB per simulated cash top-up
const opening = new Set();

const badRequest = (msg) => Object.assign(new Error(msg), { status: 400 });

const routes = {
  "GET /api/config": async () => {
    const hubPubkey = (await rpc(NODES.hub, "node_info")).pubkey;
    const operatorPubkey = (await rpc(NODES.operator, "node_info")).pubkey;
    const [link] = (await rpc(NODES.hub, "list_channels", { pubkey: operatorPubkey })).channels;
    return {
      hubAddress: `/dns4/${HUB_PUBLIC_HOST}/tcp/443/wss`,
      hubPubkey,
      operatorPubkey,
      // What the hub charges to forward to the operator; the phone budgets exactly this.
      hubFeeMillionths: Number(link.tlc_fee_proportional_millionths),
    };
  },

  "POST /api/open-channel": async (body) => {
    if (opening.has(body.pubkey)) throw Object.assign(new Error("already opening a channel for you"), { status: 409 });
    opening.add(body.pubkey);
    try {
      return await openChannel(body);
    } finally {
      opening.delete(body.pubkey);
    }
  },

  // The agent took cash; the hub sends the same value to the household over Fiber.
  "POST /api/topup": async ({ pubkey }) => {
    if (!PUBKEY.test(pubkey)) throw badRequest("bad pubkey");
    let { payment_hash, status } = await rpc(NODES.hub, "send_payment", {
      target_pubkey: pubkey, amount: toHex(TOPUP), keysend: true,
    });
    while (status !== "Success" && status !== "Failed") {
      await sleep(100);
      ({ status } = await rpc(NODES.hub, "get_payment", { payment_hash }));
    }
    return { status, payment_hash };
  },

  "POST /api/invoice": async ({ amountShannon }) => {
    const amount = BigInt(amountShannon);
    if (amount <= 0n || amount > MAX_INVOICE) throw badRequest("amount out of range");
    const { invoice_address, invoice } = await rpc(NODES.operator, "new_invoice", {
      amount: toHex(amount), currency: "Fibt", expiry: toHex(120),
      // Phones know no network graph, so they hand payments to the hub as a trampoline.
      allow_trampoline_routing: true,
    });
    return { invoice: invoice_address, paymentHash: invoice.data.payment_hash };
  },

  "GET /api/invoice-status": async (_, query) => {
    if (!HASH.test(query.get("hash"))) throw badRequest("bad hash");
    return rpc(NODES.operator, "get_invoice", { payment_hash: query.get("hash") });
  },
};

async function openChannel({ pubkey, address }) {
  if (!PUBKEY.test(pubkey)) throw badRequest("bad pubkey");
  const { script: lock } = await ccc.Address.fromString(address, new ccc.ClientPublicTestnet())
    .catch(() => { throw badRequest("bad address"); });
  const { channels: mine } = await rpc(NODES.hub, "list_channels", { pubkey });
  const usable = mine.find((c) => c.state.state_name !== "NegotiatingFunding");
  if (usable) return { channel_id: usable.channel_id, state: usable.state.state_name };
  // A request that never got past negotiation holds no funds; drop it and start over.
  for (const c of mine) await rpc(NODES.hub, "abandon_channel", { channel_id: c.channel_id });
  if ((await treasury.balance(lock)) < ccc.fixedPointFrom(DEPOSIT_CKB)) {
    await treasury.send([lock], DEPOSIT_CKB);
  }
  // The browser may have only just connected; give the P2P handshake time to finish.
  for (let attempt = 1; ; attempt++) {
    try {
      const { temporary_channel_id } = await rpc(NODES.hub, "open_channel", {
        pubkey, funding_amount: toHex(200n * 10n ** 8n), public: false,
      });
      return { temporary_channel_id };
    } catch (e) {
      if (attempt === 10 || !/Init message|Peer not found/.test(e.message)) throw e;
      await sleep(1500);
    }
  }
}

function authorized(req) {
  const got = Buffer.from(req.headers["x-spike-token"] ?? "");
  const want = Buffer.from(SPIKE_TOKEN);
  return got.length === want.length && timingSafeEqual(got, want);
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) if ((body += chunk).length > 4096) throw badRequest("body too large");
  return body ? JSON.parse(body) : {};
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const route = `${req.method} ${url.pathname}`;
    const handler = routes[route];
    res.setHeader("content-type", "application/json");
    try {
      if (!handler) throw Object.assign(new Error("not found"), { status: 404 });
      if (route !== "GET /api/config" && !authorized(req)) throw Object.assign(new Error("unauthorized"), { status: 401 });
      res.end(JSON.stringify(await handler(await readJson(req), url.searchParams)));
    } catch (e) {
      res.statusCode = e.status ?? 500;
      res.end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(8787, "127.0.0.1");
