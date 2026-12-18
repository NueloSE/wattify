// Testnet treasury: a plain CKB wallet that fnn cannot be (fnn has no on-chain send).
// It funds households' channel reserves and splits liquidity into cells for the hub.
import { ccc } from "@ckb-ccc/core";

const client = new ccc.ClientPublicTestnet();
const signer = new ccc.SignerCkbPrivateKey(client, process.env.TREASURY_KEY);

export async function balance(lock) {
  return client.getBalance([lock]);
}

export function lockOf(script) {
  return ccc.Script.from({ codeHash: script.code_hash, hashType: script.hash_type, args: script.args });
}

/** Send `ckb` CKB to each lock in one transaction and wait until it is committed. */
export async function send(locks, ckb) {
  const tx = ccc.Transaction.from({
    outputs: locks.map((lock) => ({ lock, capacity: ccc.fixedPointFrom(ckb) })),
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);
  const hash = await signer.sendTransaction(tx);
  await client.waitTransaction(hash, 0, 5 * 60_000); // testnet can take minutes to commit
  return hash;
}

// `pnpm treasury` prints address and balance; `pnpm treasury split <count> <ckb>` gives the
// hub <count> separate cells so it can fund several channels at once.
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, count, ckb] = process.argv.slice(2);
  if (cmd === "split") {
    const { NODES, rpc } = await import("./rpc.mjs");
    const hub = lockOf((await rpc(NODES.hub, "node_info")).default_funding_lock_script);
    console.log("tx", await send(Array(Number(count)).fill(hub), Number(ckb)));
  } else {
    const { script } = await signer.getRecommendedAddressObj();
    console.log(`${await signer.getRecommendedAddress()}\n${ccc.fixedPointToString(await balance(script))} CKB`);
  }
  process.exit(0);
}
