// CKB testnet RPC for a restored node in the restore drill: reads pass, anything that would put a
// transaction on chain (send_*, submit_*) is refused and logged, so the copy can never close a channel.
import { createServer } from "node:http";

const UPSTREAM = "https://testnet.ckbapp.dev/";
const refused = (method) => /^(send|submit)_/.test(method);

createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const parsed = JSON.parse(body);
  const calls = [parsed].flat();
  const blocked = calls.filter((c) => refused(c.method));
  res.setHeader("content-type", "application/json");
  if (blocked.length) {
    for (const c of blocked) console.log(`refused ${c.method}`);
    const error = (c) => ({ jsonrpc: "2.0", id: c.id, error: { code: -32601, message: "refused in restore drill" } });
    return res.end(JSON.stringify(Array.isArray(parsed) ? calls.map(error) : error(calls[0])));
  }
  const upstream = await fetch(UPSTREAM, { method: "POST", headers: { "content-type": "application/json" }, body });
  res.statusCode = upstream.status;
  res.end(await upstream.text());
}).listen(8114);
