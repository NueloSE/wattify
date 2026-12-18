import { ccc } from "@ckb-ccc/core";
import { Inject, Injectable } from "@nestjs/common";
import { ENV, type Env } from "../env.js";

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

  /** Sends `ckb` CKB to `lock` and waits until the transaction is committed. */
  async send(lock: ccc.Script, ckb: number) {
    const tx = ccc.Transaction.from({ outputs: [{ lock, capacity: ccc.fixedPointFrom(ckb) }] });
    await tx.completeInputsByCapacity(this.signer);
    await tx.completeFeeBy(this.signer);
    const hash = await this.signer.sendTransaction(tx);
    await this.client.waitTransaction(hash);
    return hash;
  }
}
