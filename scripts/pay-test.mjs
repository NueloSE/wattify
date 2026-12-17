// Hub pays the operator 0.01 CKB by invoice, then by keysend; prints status, latency, hash.
import { NODES, rpc, sleep, toCkb, toHex } from "./rpc.mjs";

const amount = toHex(1_000_000n);
const { pubkey } = await rpc(NODES.operator, "node_info");

async function pay(params) {
  const start = performance.now();
  let { payment_hash, status } = await rpc(NODES.hub, "send_payment", params);
  while (status !== "Success" && status !== "Failed") {
    await sleep(50);
    ({ status } = await rpc(NODES.hub, "get_payment", { payment_hash }));
  }
  return { status, ms: Math.round(performance.now() - start), payment_hash };
}

const { invoice_address } = await rpc(NODES.operator, "new_invoice", { amount, currency: "Fibt", expiry: toHex(600) });
const byInvoice = await pay({ invoice: invoice_address });
const { status } = await rpc(NODES.operator, "get_invoice", { payment_hash: byInvoice.payment_hash });
console.log("invoice", byInvoice, "operator sees", status);
console.log("keysend", await pay({ target_pubkey: pubkey, amount, keysend: true }));

const [c] = (await rpc(NODES.hub, "list_channels", { pubkey })).channels;
console.log(`channel hub=${toCkb(c.local_balance)} operator=${toCkb(c.remote_balance)} CKB`);
