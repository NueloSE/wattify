# Testnet evidence

## 2026-12-17 · Phase 0 · hub → operator (server nodes, fnn v0.10.1)

| Item | Value |
|---|---|
| Hub pubkey | `031db9956a4a701c6e346d7ae7cde7f0f695eedd4491c31d8949220676a4dac823` |
| Operator pubkey | `039ff420ac3db6c2c2c4002767b1239bb0080877499fe8f102ae3bd43e78b50b33` |
| Channel | `0x7cc65ec22bd45272eb6e94361ec06f600be3c34d3a9b2c43f7205ecbe498260c`, 1,000 CKB, ready in ~90 s |
| Invoice payment, 0.01 CKB | Success in 123 ms · `0xccb28e5aad1e4ac338d08f8078ff5def316c59c9097e1f0870f0e3b97625242e` |
| Keysend, 0.01 CKB | Success in 168 ms · `0xfe39d1f0fe19669d273c338829d1b2439fd0698867e6d4bcce6379e07a20331f` |

Finding: the payee's `get_invoice` reports `Received` when the sender already sees `Success`,
and `Paid` shortly after. The billing loop credits energy only on `Paid`.

## 2026-12-17 · Phase 0 · phone (Android Chrome) browser node
- Passkey with the PRF extension works; keys derived on the phone; WASM node starts and connects to the
  hub over `wss` through Cloudflare Tunnel.
- **Go/no-go result:** zero-contribution accept is impossible in fnn v0.10.1. Auto-accept is off when
  `auto_accept_channel_ckb_funding_amount` is 0 (`network.rs`), and a manual accept must fund at least the
  reserve (`get_funding_and_reserved_amount`, 99 CKB + 1 CKB). Switched to the treasury deposit (PLAN §4.3).
- The hub's CKB sat in one cell, so a failed funding attempt blocked later ones; fixed by splitting into cells.

## 2026-12-17 · Phase 0 · household → hub → operator (household simulator, `pnpm sim`)
A native node running the phone's flow: treasury deposit → hub channel (200 CKB) → agent top-up (5 CKB)
→ 10 × 0.01 CKB operator invoices paid with `trampoline_hops: [hub]`. All 10 succeeded; operator invoices `Paid`.

| | |
|---|---|
| Deposit tx | `0xdfb802d3664b5376a7aeaff62b33f7fe4c43d5a05573cb072588fd58c5da63da` |
| Top-up (keysend) | `0x69060620871fd0d6e155021040994ccd8f2775995331633970aba3158d72d151` |
| Latency | median 217 ms, max 226 ms |
| Fee per payment | 10,000 shannons (exactly the hub's 1%) |
| First / last payment | `0xcef18bd55f457cee5ee3fd2c493cd348eec6c371d8b9bc16af7961c1bac3605b` / `0x3c492c9ff2e77f76e6b2e0b4530db7fcbd432a1ff5593d2d9719c824f9cd8994` |

Findings that shaped the payment code:
- Phones have no network graph, so they pay by trampoline through the hub; invoices must set
  `allow_trampoline_routing`.
- The payer's fee cap is `min(max_fee_amount, amount × max_fee_rate)`, and `max_fee_rate` defaults to 0.5%,
  below the hub's 1%. The payer also hands the trampoline its whole budget, so it budgets exactly the hub's fee.

## 2026-12-17 · Phase 0 result · phone (Android Chrome, Wi-Fi, through Cloudflare Tunnel)
Browser node with passkey-derived keys: 10/10 payments of 0.01 CKB to the operator through the hub
(trampoline), median 1,227 ms, max 1,274 ms. Channel balances after: household 4.9596 + 4.9495 CKB.
Household node `03dd829dd29ab904f6e0aa1b66abd7705f46ebb5fa2b0bd7837984ac5ae223837f`.
Last payment hash (from the page log): `0x0c28733cf66310020638596f53a8b420d88972c1ae0343…`.
**Phase 0 decision: GO with browser-held keys.**

## 2026-12-17 · Phase 2 · household app in a browser (headless Chrome, virtual passkey with PRF, via the tunnel)
The full product path, with the Fiber node running in the page: sign up (the passkey derives the wallet
keys) → **Set up wallet** (treasury deposit, hub channel) → agent top-up from the agent page → 60 s of
power for a 50 W fan, paid every tick.

| | |
|---|---|
| Deposit tx (170 CKB) | `0x31d7d05c3ab976c3eb760f2ca500116942b75a1665f581e8ea49adf27ee225b9` |
| Channel ready | about 96 s after **Set up wallet** |
| Agent top-up (₦50 → 5 CKB, keysend) | `0x01b39f9c7c75480c9e9c476e3eef2485356856dffe58c3f9882662de9b501799` |
| Payments | 12 in 60 s, about 1 s each (in-page node through the tunnel); power on throughout |
| Last payment | `0x93111cef05ac2fa2f66681249f1033dd828e46d2693f77c69f6ae79854ea0a25` |

## 2026-12-17 · Phase 2 acceptance · 10-minute session (household simulator node)
Session `99491e40-cf0f-4a33-9041-3875492d7f0f`, 50 W fan. The api quotes a block every 5 s that tops
credit up to 9 s of load; the household checks each invoice (operator pubkey, amount, cap, expiry, hash)
and pays it through the hub as trampoline. Credit is added only when the operator node reports `Paid`.

| Criterion | Result |
|---|---|
| Ticks every 5 s for 10 minutes | 120 invoices, 120 paid, 0 unpaid; power on throughout; median payment 130 ms, max 241 ms |
| Power off after payments stop | 5.8 s after the missed payment was due. The 9 s credit target keeps power steady on a phone, where an invoice, payment and confirmation take about 3 s |
| Energy billed = energy deducted | billed 8,358 mWh = used 8,371 mWh + credit change −13 mWh; difference 0 mWh. The last second before cut-off is owed as negative credit and paid by the next purchase |
| Paid | 0.25074 CKB to the operator, plus exactly the hub's 1% |
| First / last payment | `0x1579ca0fe4f9ce6a245f1de7e5d89d7ddb8299636476f28e94b298d247262fc4` / `0xabbcc4bed8995adacf5997b55ef13dcfb543d2f54335e9dc9db086668ceda4d8` |

## 2026-12-17 · Phase 3 · household app end to end on a phone-sized screen (headless Chrome 390×844, virtual passkey with PRF, via the tunnel)
One run, no taps beyond the user's own: link → **Create account** → wallet sets itself up → agent
top-up → power on → receipts → spending limit → cash out. Script: `e2e/phase3.mjs` (outside the repo),
PASS in 279 s.

| Step | Result |
|---|---|
| Wallet setup | started by itself after sign-up; ready (balance shown) 156 s after the landing page |
| Agent top-up (₦100 → 10 CKB) | balance on the phone 1.1 s after the agent saw "Sent" |
| Live power (50 W fan) | payments about 1.0 s each; "About 7 hours with the fan on" |
| Payments keep going on other tabs | 5 → 9 payments while the household read Receipts and a receipt |
| Receipt | 0.54 Wh, power ₦0.19 (0.01911 CKB), agent fee 0.000191 CKB (1%), 9 payments, each with its hash |
| Spending limit | ₦20 per session saved (phone and api) |
| Cash out | channel closed in about 56 s, tx `0x280c15e284cd36e1db390722c7f765db78fcf4dc02f03f01b8ea451b99aa943a`, committed: 109.98 CKB to the household's own lock (the 100 CKB channel reserve from its deposit plus its 9.98 CKB balance; the other 70 CKB of the deposit never left that address), 190.02 CKB to the hub |

## 2026-12-17 · Phase 3 follow-up · several appliances, the household's own, paged receipts (same setup)
`e2e/phase3b.mjs`, PASS in 381 s.

| Step | Result |
|---|---|
| Several at once | light bulb + fan = 60 W; a 1,000 W iron the household added is not selectable while 60 W is on |
| Changed while running | TV and radio switched on mid-session: 155 W chosen, meter read 152 W, payments kept going |
| Appliances | added Iron (1,000 W) and Radio (15 W); 1,500 W refused; Fan shows "On now" instead of Remove while on |
| Receipt | "Light bulb, Fan, TV, Radio", 4.15 Wh, ₦1.32 + ₦0.01 fee, 22 payments on 2 pages |
| Spending limit | ₦5,000 refused ("from ₦10 to ₦2,000"); ₦2,000 saved |
| Cash out | tx `0xd77cb4661bcd726ecdc4d5851e8159c52cf8906260bafaf34f146a7aa2ed94a0` |

## 2026-12-17 · Phase 4 · agent console and operator dashboard (headless Chrome via the tunnel; operator 1280×900, agent 390×844)
`e2e/phase4.mjs` (outside the repo), PASS in 311 s. The household pays from the household simulator
node (Fan + TV, 130 W), so the operator sees a home paying every 5 s.

| Step | Result |
|---|---|
| Agent top-up | found "Sim 4094" by name; wallet room shown (up to ₦904, so the ₦1,000 chip was off); preview "= 10.00 CKB at ₦10 per CKB"; confirm; "Sent ₦100" 1.4 s after the tap, with its payment hash. Today card after: ₦100 cash, 1 top-up, hub fees ₦0.11 |
| Every payment live, with its hash | 9 of 9 payments the household made showed on the dashboard; median 2.4 s, max 2.7 s from the payer seeing Success to the row on screen (the dashboard polls every 2 s; quick tunnels buffer server-sent events) |
| Meters | Home 11 · Sim 4094 "Fan and TV", 130 W live; the other 10 meters off with their totals |
| Tariff | ₦320 saved, ₦900 refused ("from ₦50 to ₦500"), back to ₦300; running sessions keep their start price |
| Cash-out while a home keeps paying | hub opened a new 1,000 CKB channel first, then the old one closed cooperatively; 175 s from the tap to the transaction; 33 payments during the switch, 0 failed |
| On chain | tx `0x3902704ed60e5d980952098517ff6ded215bb7cb71ed3df4af4b8885f648f526`, committed in block 23,418,211: 101.30723472 CKB to the operator's own lock (the 100 CKB it locked when the channel opened, plus 1.30724 CKB of revenue), 998.69 CKB back to the hub |
| Second cash-out | after a fix (the dashboard misread the api's empty 202 reply as an error, though the cash-out ran): no error shown, done in 134 s, tx `0xa49508329d792e34c678cb9caeb5c7c129f27090a2e8fb4d9314dfb9d869fcc7` committed, 100.09644472 CKB to the operator (0.09645 CKB of revenue) |
| Wallet offline at top-up time | found on a Safari test: the hub cannot pay a household's browser wallet while it is disconnected, and the agent saw "Internal server error". Now the agent's list shows **Offline**, a top-up is refused with "…wallet is offline. Ask them to open Wattify", and an open app reconnects on its own. `e2e/offline.mjs`: hub dropped a fresh wallet; refused (409) at once; back online 10.1 s later; ₦100 then sent in 2.0 s and shown on the phone |

## 2026-12-17 · Phase 5 · security hardening (production stack in Docker: Caddy, web, api, Fiber nodes; via the tunnel)

| Check | Result |
|---|---|
| Fiber RPC auth (Biscuit, a separate key per node) | refused with "Unauthorized": no token; the hub's token on the operator and the reverse; the api's hub token for `connect_peer`, `new_invoice` and `backup`; the api's operator token for `send_payment`. Allowed: what the api uses (`node_info`, `list_peers`, `list_channels`, …) |
| Database role | the api connects as `wattify_app` (TLS `verify-full`, channel binding). Allowed: read and write rows, add to `audit_log`. Refused: change or delete `audit_log` rows, create, alter or drop tables, read the migrations table. Migrations run as the owner |
| Rate limits (through Cloudflare and Caddy) | sign-in: 10 calls a minute per client address, the 11th got `429` "Too many requests. Wait a minute, then try again."; a forged `X-Forwarded-For` still counted against the real address; a different address was counted apart. Money and channel routes: 20 a minute per account; any route: 300 |
| Headers | pages: Content-Security-Policy with a new nonce per request (`script-src 'self' 'nonce-…' 'strict-dynamic' 'wasm-unsafe-eval'`, no `unsafe-eval`; `connect-src` only the app, the hub's WebSocket and the CKB RPC; `frame-ancestors 'none'`), 0 scripts without the nonce. Every response: HSTS (1 year), `nosniff`, `Referrer-Policy: same-origin`, Permissions-Policy, Cross-Origin-Resource-Policy; COOP and COEP on pages; no `Server`, `X-Powered-By` or `Via` from our side |
| Browser wallet under that policy | `e2e/offline.mjs` PASS on the production stack: new wallet and channel; top-up while offline refused (409) at once; back online 4.4 s after the hub dropped it; ₦100 then arrived in 2.3 s |
| Phase 4 flow on the production stack | `e2e/phase4.mjs` PASS in 358 s: ₦100 top-up in 1.5 s; 8 of 8 payments live on the dashboard (median 2.2 s, max 2.5 s); tariff checks; cash-out while a home kept paying, 205 s, 27 payments during the switch, 0 failed; tx `0xefc041fdbfa22aa77f856b38e7dd00b5e97b85fdd7bbff366a661b2ef7f95544` committed in block 23,420,178, 100.23324472 CKB to the operator |
| Hub too busy to answer | found in that run: while the hub funded the cash-out's new channel (retrying the CKB RPC), it took over 10 s to answer `list_peers`, and the agent's list got a bare 500. A top-up could hit the same wall after the hub had taken the payment: unrecorded, and the agent free to send it twice. Now a node that does not answer is a 503 ("The payment network is busy. Try again in a moment."); a top-up is recorded as pending before any money moves, its payment carries the top-up's id, the agent is told not to send it again, and a check every 30 s settles it. `e2e/settle.mjs` PASS: a payment whose hash the api never got was found by that id and marked succeeded 8 s later with the right hash; a top-up the hub never sent was marked failed after 10 minutes; one audit row each |
| No secrets shipped | `pnpm secret:scan`: none of the 14 secrets in `.env` in 3,348 files of the web image (the browser bundle included), 54,756 files of the api image, or the logs of 5 containers. Control: the operator's public key, which the page needs, is found in 2 web files. None in the 156 files git would commit |
| Encrypted backups | `pnpm backup`: the newest fnn backup of each node (store, CKB key, node key) encrypted with age to an ML-KEM-768 + X25519 recipient: hub 2.1 MB, operator 0.9 MB. The identity that decrypts them is kept off the repo |
| Restore drill | `pnpm restore:drill`: each backup decrypted into a throwaway container whose only network reaches a CKB RPC proxy that refuses `send_*`/`submit_*`. Hub: same node identity, CKB key decrypts (same funding lock args), 10 of 10 channels with the same balances as the live node, no peers, no chain writes. Operator: same, 1 of 1 channel. fnn 0.10.1's own `--restore` loses the store (nervosnetwork/fiber#1729), so the drill and the runbook copy the files back by hand |
| Cash-out cut off by a restart | Docker Desktop quit 3 minutes into a cash-out. The cash-out had finished: tx `0x7a347d5b2c50366e047da39a310e3b4ccd812b08b66a0acf832300b196b02672`, committed in block 23,419,259, 100.30908472 CKB to the operator (0.30909 CKB of revenue), 999.69091 CKB back to the hub |
| Host (stage A, this Mac) | every Wattify container listens on 127.0.0.1 only; FileVault on; automatic macOS updates on. The macOS firewall is off |

## 2026-12-18 · Phase 6 · production on Railway (checks from this Mac and from GitHub)

| Check | Result |
|---|---|
| Nodes moved from the Mac | `/data` copied once over `railway ssh`: 920 files, every SHA-256 identical, again after a redeploy. The Mac's nodes stay off (`NODES_PAUSED`). Same hub `031db995…dac823` and operator `039ff420…b50b33`; 11 and 1 channels, all ChannelReady, no balance changed; "hub connected to operator", no new key |
| Clean stop | a redeploy's SIGTERM reaches the nodes through Podman's init and tini; both RocksDB logs end "Shutdown complete" (no stop on the Mac ever did); same identities and channels after it |
| Public addresses | `https://wattify.up.railway.app`: pages, `/api/health` all true, `/api/health/funds` no warnings. `wss://wattify-hub.up.railway.app`: WebSocket upgrade answered (101) through Railway's edge |
| Rate limits (through Railway's edge and Caddy) | found: the edge adds one of its own addresses to `X-Forwarded-For` and reaches Caddy from many unpublished 100.64.0.x addresses, so 41 sign-in calls in a minute all passed. Now Caddy takes the client from the edge's `X-Real-IP` (it replaces any the client sends) and gives the api exactly that: the 11th call got `429` though every call forged `X-Forwarded-For`, `X-Real-IP` and `CF-Connecting-IP`; another client was counted apart |
| Uptime | the GitHub Actions check (every 10 minutes) against the public address: health and funds passed |
| Encrypted backups | `pnpm backup --railway`: hub 2.3 MB, operator 1.0 MB; both decrypt to the database checkpoint, the encrypted CKB key and the node key. A daily volume backup is scheduled on Railway too |
| Wallet setup | found on a phone: testnet committed a household's deposit just after the api stopped waiting (CCC's default, 60 s), so setup failed though the 170 CKB arrived (tx `0xa3af1d09cb7c0a3c22fa83b0ae67ffda66e8e0dc7c8dd4fc524a788209601c9a`). Now the deposit is recorded once sent and waited for up to 5 minutes; a retry or an api restart waits for it instead of sending another |
| Household flow (headless Chrome 390×844, virtual passkey with PRF) | `e2e/railway.mjs` PASS in 186 s: sign-up; deposit committed in about 43 s; channel over the hub's public WebSocket ready 2 min 13 s after sign-up; ₦100 top-up reached the wallet over Fiber in 0.9 s; 30 s of power (Fan, 60 W): 7 payments, 0.7–0.8 s each |
