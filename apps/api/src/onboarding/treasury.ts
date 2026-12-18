import { ccc } from "@ckb-ccc/core";
import { Inject, Injectable } from "@nestjs/common";
import { ENV, type Env } from "../env.js";

/** Testnet commits a transaction a few blocks after proposing it: usually within a minute, at times several. */
const COMMIT_WAIT_MS = 5 * 60_000;

/** Testnet CKB wallet that funds channel reserves (fnn has no on-chain send). */
@Injectable()
export class Treasury {
  private readonly client = new ccc.ClientPublicTestnet();
  private readonly signer: ccc.SignerCkbPrivateKey;

  constructor(@Inject(ENV) env: Env) {
    this.signer = new ccc.SignerCkbPrivateKey(this.client, env.TREASURY_KEY);
  }

  /** The standard secp256k1 lock, which is what a Fiber node funds channels from. */
  lock(args: string) {
    return ccc.Script.fromKnownScript(this.client, ccc.KnownScript.Secp256k1Blake160, args);
  }

  balance(lock: ccc.Script) {
    return this.client.getBalance([lock]);
  }

  async own() {
    const { script } = await this.signer.getRecommendedAddressObj();
    return { address: await this.signer.getRecommendedAddress(), balance: await this.balance(script) };
  }

  /** Sends `ckb` CKB to `lock` and returns the transaction hash, before it is committed. */
  async send(lock: ccc.Script, ckb: number) {
    const tx = ccc.Transaction.from({ outputs: [{ lock, capacity: ccc.fixedPointFrom(ckb) }] });
    await tx.completeInputsByCapacity(this.signer);
    await tx.completeFeeBy(this.signer);
    return this.signer.sendTransaction(tx);
  }

  async status(hash: string) {
    return (await this.client.getTransaction(hash))?.status ?? "unknown";
  }

  async waitCommitted(hash: string) {
    await this.client.waitTransaction(hash, 0, COMMIT_WAIT_MS);
  }
}
