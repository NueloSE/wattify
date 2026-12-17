export const NODES = {
  hub: process.env.HUB_RPC_URL ?? "http://127.0.0.1:8227",
  operator: process.env.OPERATOR_RPC_URL ?? "http://127.0.0.1:8237",
};

export async function rpc(url, method, params) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ? [params] : [] }),
  });
  const { result, error } = await res.json();
  if (error) throw new Error(`${method}: ${error.message}`);
  return result;
}

export const toCkb = (shannons) => Number(BigInt(shannons)) / 1e8;
export const toHex = (n) => `0x${BigInt(n).toString(16)}`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
