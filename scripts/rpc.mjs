// Admin tokens from .env (pnpm rpc:tokens): the nodes refuse RPC calls without one.
export const NODES = {
  hub: { url: process.env.HUB_RPC_URL ?? "http://127.0.0.1:8227", token: process.env.HUB_ADMIN_TOKEN },
  operator: { url: process.env.OPERATOR_RPC_URL ?? "http://127.0.0.1:8237", token: process.env.OPERATOR_ADMIN_TOKEN },
};

export async function rpc({ url, token }, method, params) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: params ? [params] : [] }),
  });
  const { result, error } = await res.json();
  if (error) throw new Error(`${method}: ${error.message}`);
  return result;
}

export const toCkb = (shannons) => Number(BigInt(shannons)) / 1e8;
export const toHex = (n) => `0x${BigInt(n).toString(16)}`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
