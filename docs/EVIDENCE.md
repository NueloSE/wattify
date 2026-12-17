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
