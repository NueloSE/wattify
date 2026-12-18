import { ServiceUnavailableException } from "@nestjs/common";

/** JSON-RPC client for one fnn node. RPC is reachable only from the api (never public). */
export class FiberRpc {
  /** `token`: a Biscuit with only the rights the api needs on this node (scripts/rpc-tokens.mjs). */
  constructor(
    private readonly url: string,
    private readonly token: string,
  ) {}

  async call<T>(method: string, params?: object): Promise<T> {
    // No answer (fnn queues calls behind on-chain work, or the node is down) is the network being busy, and
    // the call may still take effect; an answer with an error means the node refused it.
    const { result, error } = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ? [params] : [] }),
      signal: AbortSignal.timeout(10_000),
    })
      .then((res) => res.json() as Promise<{ result?: T; error?: { message: string } }>)
      .catch(() => {
        throw new ServiceUnavailableException("The payment network is busy. Try again in a moment.");
      });
    if (error) throw new Error(`${method}: ${error.message}`);
    return result as T;
  }
}

export const hex = (n: bigint | number) => `0x${n.toString(16)}`;

export const HUB = Symbol("HUB");
export const OPERATOR = Symbol("OPERATOR");
