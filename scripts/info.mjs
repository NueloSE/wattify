import { ccc } from "@ckb-ccc/core";
import { NODES, rpc, toCkb } from "./rpc.mjs";

const client = new ccc.ClientPublicTestnet();

for (const [name, node] of Object.entries(NODES)) {
  const { pubkey, default_funding_lock_script: s } = await rpc(node, "node_info");
  const lock = ccc.Script.from({ codeHash: s.code_hash, hashType: s.hash_type, args: s.args });
  const { channels } = await rpc(node, "list_channels", {});

  console.log(`\n${name}\n  pubkey  ${pubkey}`);
  console.log(`  address ${ccc.Address.fromScript(lock, client)}`);
  console.log(`  balance ${toCkb(await client.getBalance([lock]))} CKB on-chain`);
  for (const c of channels) {
    console.log(`  channel ${c.channel_id} ${c.state.state_name} local=${toCkb(c.local_balance)} remote=${toCkb(c.remote_balance)}`);
  }
}
process.exit(0); // ccc keeps a socket open
