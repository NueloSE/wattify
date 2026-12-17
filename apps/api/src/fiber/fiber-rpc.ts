/** JSON-RPC client for one fnn node. RPC is reachable only from the api (never public). */
export class FiberRpc {
  constructor(private readonly url: string) {}

  async call<T>(method: string, params?: object): Promise<T> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ? [params] : [] }),
      signal: AbortSignal.timeout(10_000),
    });
    const { result, error } = (await res.json()) as { result?: T; error?: { message: string } };
    if (error) throw new Error(`${method}: ${error.message}`);
    return result as T;
  }
}

export const hex = (n: bigint | number) => `0x${n.toString(16)}`;

export const HUB = Symbol("HUB");
export const OPERATOR = Symbol("OPERATOR");
