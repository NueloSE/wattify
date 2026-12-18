// Hub opens a public 1,000 CKB channel to the operator (same container, so localhost).
import { NODES, rpc, sleep, toCkb, toHex } from "./rpc.mjs";

const { pubkey } = await rpc(NODES.operator, "node_info");
const channel = async () =>
  (await rpc(NODES.hub, "list_channels", { pubkey })).channels.find((c) => !/closed/i.test(c.state.state_name));

if (!(await channel())) {
  await rpc(NODES.hub, "connect_peer", { address: "/ip4/127.0.0.1/tcp/8238", pubkey, save: false });
  await sleep(2000);
  await rpc(NODES.hub, "open_channel", { pubkey, funding_amount: toHex(1000n * 10n ** 8n), public: true });
}

for (let c = await channel(); !/ready/i.test(c?.state.state_name); c = await channel()) {
  console.log(c?.state.state_name ?? "waiting for peer");
  await sleep(10_000);
}
const c = await channel();
console.log(`ready ${c.channel_id} hub=${toCkb(c.local_balance)} CKB`);
