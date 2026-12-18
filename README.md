# Wattify

**Electricity for Nigerian homes, paid for by the watt-hour as the meter measures it, with Fiber Network micropayments.**

[Live app](https://wattify.up.railway.app) · [How it works](https://wattify.up.railway.app/how-it-works)

[![Uptime](https://github.com/NueloSE/wattify/actions/workflows/uptime.yml/badge.svg)](https://github.com/NueloSE/wattify/actions/workflows/uptime.yml)

A family opens Wattify on their phone and taps **Turn power on**. From then on, the phone pays their power
supplier every 5 seconds for the next few seconds of power. For a fan, each payment is about ₦0.02. The payments
stop when the family switches off, runs out of credit or closes the app. A few seconds later the power goes off.
Nobody pays for power their meter didn't measure, nobody gets an estimated bill, and the supplier is never owed
for power it delivered.

In this demo the supplier is a solar mini-grid: its operator owns the meters, so it could start today. The same
app works for anyone who sells power through a meter. Next come estates and compounds that share a generator or
a solar system, and later the electricity distribution companies (DisCos).

Each of those payments is a real Fiber Network payment on CKB testnet. It is made by a Fiber node running
inside the household's browser, with keys that come from the household's passkey.

Built for **Show Me the Use Case: Fiber Network Product Hackathon** (Nervos, December 2026).

---

- [Who it's for](#who-its-for)
- [Try it](#try-it)
- [What is live and what is simulated](#what-is-live-and-what-is-simulated)
- [How Wattify uses Fiber](#how-wattify-uses-fiber)
- [Architecture](#architecture)
- [Security](#security)
- [Measured on testnet](#measured-on-testnet)
- [Run it yourself](#run-it-yourself)
- [Repository layout](#repository-layout)
- [Limits and what comes next](#limits-and-what-comes-next)

---

## Who it's for

Many Nigerian homes pay for power they can't check: homes without a meter get estimated bills, and prepaid
meters take the money before any power arrives. Paying per watt-hour, as the meter measures it and only while
the power is on, removes both the guesswork and the up-front cost. It
only works if payments can be tiny, constant and instant. Card rails can't do that, and neither can a
blockchain on its own. A payment channel network can.

Wattify has three roles:

| Role | Who they are | What Wattify gives them |
|---|---|---|
| **Household** | A family that buys power through a meter: on a mini-grid today, in an estate or from a DisCo later | Power from a small cash top-up (from ₦50), no bulk purchase. A live view of watts, cost and credit. Payments that stop the moment they switch off. A receipt for every session. |
| **Agent** | A local cash agent, like the POS and airtime agents already on every street | A console to turn a household's cash into credit in about a second. Their hub earns 1% on every payment it carries. |
| **Operator** | The power supplier: a mini-grid company in this demo | Revenue that arrives as the energy is used, so no debt to chase. Live meters and a payment log with a hash for every payment. Its own tariff. Cash-out on-chain whenever it wants. |

The money flow is simple. The agent's hub sends a top-up to the household. The household pays the
operator for energy through the hub. The hub keeps 1% of each payment as its routing fee. Everything is
priced in naira first, with CKB shown second.

## Try it

**https://wattify.up.railway.app** runs on CKB testnet. You need two screens: one is the household, the
other is the agent. A phone and a laptop works well.

1. **Household, on a phone.** Open the app and tap **Create account**, then confirm with your fingerprint
   or face (a passkey).
   - Wallet setup starts by itself. Our testnet treasury sends a refundable 170 CKB deposit, then the hub
     opens a 200 CKB payment channel to your browser's Fiber node.
   - Keep the screen open: setup takes 1–3 minutes.
   - The home screen then shows your name and meter (for example *Home 21*). That is what you give the agent.
2. **Agent, on a laptop.** Open https://wattify.up.railway.app/join and create an account with the
   **agent invite code**. Judges: the code is in our CKBoost submission.
   - Find the household by name or meter.
   - Choose the cash taken (from ₦50 up to what the wallet can hold, about ₦1,000 at the demo rate), then
     **Review top-up** and **Send**.
   - The household's balance updates in about a second.
   - The household's wallet lives in its browser, so it can only receive while the app is open. The agent
     sees **Offline** until it is.
3. **Household.** Pick one or more appliances and tap **Turn power on**.
   - Watch the watts, the cost and a payment every 5 seconds, each with its payment hash.
   - Switch appliances on and off while it runs: the price follows the load.
   - Tap **Turn power off**, or close the app. The payments stop and the meter cuts the power about 6 seconds later.
4. **Receipts and settings.**
   - **Receipts** lists every session with its energy, cost, the agent's fee and every payment hash.
   - **Settings** sets a spending limit per session.
   - **Cash out** closes the channel and sends the balance and the deposit to the household's own CKB
     address. The explorer link is shown.
5. **Operator, on a laptop.** Create an account at `/join` with the **operator invite code** (also in our
   CKBoost submission). The dashboard shows:
   - today's energy and revenue
   - every payment as it arrives, with its hash
   - each meter's live load
   - the tariff (₦50 to ₦500 per kWh)
   - the channels, with **Cash out**

**Phones.** A household account needs a passkey that supports the WebAuthn PRF extension, because the
passkey also holds the wallet. We test on Chrome for Android. If a device's passkeys can't hold a wallet,
sign-up says so and suggests Chrome on Android or Safari on iOS 18 and later. Agent and operator accounts
work with any passkey.

## What is live and what is simulated

| Part | Status |
|---|---|
| Passkey accounts for all three roles | **Live** |
| Household wallet keys, derived from the passkey inside the browser | **Live**: the server never sees them |
| The household's Fiber node, running in the browser (`@nervosnetwork/fiber-js` 0.10.1, WASM) | **Live** |
| Hub and operator Fiber nodes (fnn 0.10.1) | **Live** on CKB testnet |
| Channel opening, cooperative closing, cash-outs | **Live**: on-chain transactions on CKB testnet |
| Energy payments every 5 s: household → hub → operator | **Live** Fiber payments, each confirmed `Paid` on the operator node before it counts |
| Agent top-ups: hub → household | **Live** Fiber keysend payments |
| Routing fee (1%) | **Live**: charged by the hub node, shown on receipts as the agent's fee |
| The 170 CKB deposit | **Live** testnet transaction from our treasury. In the product the agent collects it in cash as a refundable meter deposit. |
| The cash a household hands the agent | **Simulated** |
| The meter | **Simulated**: the household's chosen appliances set the load, with ±5% noise like a real meter. Hardware plugs into the same interface (below). |
| Money | Testnet CKB, shown in naira at a fixed demo rate of ₦10 per CKB. The ₦300 per kWh tariff is a demo value. |

## How Wattify uses Fiber

### Three kinds of node

| Node | Where it runs | What it does |
|---|---|---|
| **Household** | In the phone's browser: `@nervosnetwork/fiber-js` 0.10.1, WASM in a worker | Holds the household's keys, checks every invoice and pays it. Its only peer is the hub, reached at `wss://wattify-hub.up.railway.app`. |
| **Hub** (the agent network) | fnn 0.10.1 on the server | Opens a channel to every household, sends agents' top-ups, and routes each household payment to the operator for a 1% fee |
| **Operator** (the mini-grid) | fnn 0.10.1 on the server | Issues an invoice for every block of energy and receives the payments. It has no public address and connects only to the hub. |

### Channels

- **Hub → operator: 1,000 CKB.** It carries every household payment on to the operator.
- **Hub ⇄ household: 200 CKB from the hub.** The household adds 100 CKB as its reserve.
  - fnn 0.10.1 requires the side that accepts a channel to fund its own reserve: a 99 CKB cell plus a 1 CKB
    shutdown fee. A brand-new household has no CKB.
  - So our treasury sends it a refundable 170 CKB deposit first: the reserve, plus change that stays above
    CKB's 61 CKB minimum cell size.
  - The deposit goes back to the household when it cashes out.

### The payment loop

Energy is bought slightly ahead, so the power never flickers and the operator is never owed.

1. Every 5 seconds the phone asks the api for the next block of energy.
2. The api asks the operator node for an invoice (`new_invoice`). The amount buys enough energy to keep
   credit about 9 seconds ahead of the current load, at the tariff the session started with. The invoice
   expires in 60 seconds and allows trampoline routing.
3. The phone parses the invoice and refuses to pay unless every check passes:
   - the network is testnet (`Fibt`)
   - the payee is the operator's public key, built into the app rather than taken from the api, so a
     compromised server cannot redirect payments
   - the amount equals the quote and is at most 0.1 CKB
   - the payment hash matches
   - the invoice has not expired
   - the hub's fee is at most 2%
   - the session stays inside the household's spending limit
4. The phone pays with `send_payment` and `trampoline_hops: [hub]`. A phone has no view of the network graph,
   so the hub finds the route. The fee budget is exactly the hub's 1%: a trampoline takes the payer's whole
   budget. `max_fee_rate` is set because its 0.5% default is below that fee.
5. The api adds the energy to the meter's credit only when the operator node reports the invoice as `Paid`
   (`get_invoice`). Nothing the phone says counts as payment.
6. The meter takes the load off the credit every second. At zero, the power goes off. The last second before
   cut-off is owed and paid by the next purchase, so energy billed always equals energy metered.

```
Household browser            api (NestJS)            Operator node          Hub node
      │ next block ─────────►  │ new_invoice ────────►  │                      │
      │ ◄────────── invoice ── │ ◄──────────── invoice ─│                      │
      │ check invoice          │                        │                      │
      │ send_payment (trampoline: hub) ─────────────────────────────────────►  │
      │                        │                        │ ◄────── forward ──── │
      │                        │ get_invoice ─────────► │ Paid                 │
      │ ◄── credit, power on ──│                        │                      │
```

### Top-ups, fees and cash-out

- **Top-up.** The agent takes cash. The hub sends the same value to the household with `send_payment` and
  `keysend: true`, at naira ÷ the demo rate.
  - The top-up is recorded before it is sent, and its id travels in the payment.
  - If the hub is slow to confirm, the top-up is settled in the background, never sent twice.
- **Routing fee.** The hub charges 1% (`tlc_fee_proportional_millionths: 10000`) on everything it forwards.
  This is the agent network's income. Receipts show it as the agent's fee.
- **Household cash-out.** A cooperative close of the household's channel (`shutdown_channel`) sends its
  balance and deposit to its own CKB address.
- **Operator cash-out.** Households keep paying throughout:
  1. The hub opens a new 1,000 CKB channel to the operator.
  2. Once that channel is ready, the old one closes cooperatively.
  3. The operator's revenue lands at its own CKB address.

### Fiber calls used

| Caller | Calls |
|---|---|
| Household browser (`fiber-js`) | `parseInvoice`, `sendPayment`, `getPayment`, `listChannels`, `listPeers`, `connectPeer`, `shutdownChannel`, `abandonChannel`, `nodeInfo` |
| api → operator node | `new_invoice`, `get_invoice`, `cancel_invoice`, `list_channels`, `shutdown_channel`, `node_info` |
| api → hub node | `open_channel`, `send_payment` (keysend), `get_payment`, `list_payments`, `list_channels`, `list_peers`, `abandon_channel`, `node_info` |

### Why this needs Fiber

- **The payments are too small for a blockchain.** A fan's payment is about ₦0.02, or 0.002 CKB. A CKB output
  must hold at least 61 CKB, so a payment that small can't exist on-chain at all. Power also can't wait for blocks.
- **It is fast enough.** Over a channel, the same payment settles in under a second from a phone and in
  0.1–0.2 s between server nodes.
- **The agent network earns.** The fee is a routing fee the hub sets once.
- **The household's money stays the household's.** Its keys never leave its phone. The server can only ask
  for invoices, and the phone checks every one.

## Architecture

```
 Household phone                                      Agent / operator (any browser)
 ┌──────────────────────────────┐                     ┌──────────────────────────────┐
 │ Next.js PWA                  │                     │ Next.js pages (role-gated)   │
 │ Fiber node in the page (WASM)│                     └──────────────┬───────────────┘
 │ keys from the passkey (PRF)  │                                    │
 └───────┬───────────────┬──────┘                                    │
         │ Fiber P2P     │ https://wattify.up.railway.app            │
         │ (WebSocket)   └──────────────────────┬────────────────────┘
         │                                      ▼
         │                    ┌───────────────────────────────────────┐
         │                    │ Caddy: security headers, routing,     │
         │                    │ the real client address for limits    │
         │                    │   /api/*  → api       /*  → web       │
         │                    └─────────┬─────────────────────┬───────┘
         │                              ▼                     ▼
         │                ┌──────────────────────────┐  ┌──────────────────┐
         │                │ api (NestJS)             │  │ web (Next.js)    │
         │                │ auth · onboarding ·      │  │ UI only          │
         │                │ meters · billing ·       │  └──────────────────┘
         │                │ agent · operator · audit │
         │                └──────┬────────────┬──────┘
         │      Fiber RPC +      │            │ SQL over TLS
         │      Biscuit tokens   │            ▼
         ▼                       ▼         Neon Postgres
 wss://wattify-hub.up.railway.app
 ┌──────────────────────────────────────────────┐
 │ fiber-nodes: websocat → hub (fnn) ⇄ operator │──► CKB testnet
 │ node data on a volume, backed up daily       │
 └──────────────────────────────────────────────┘
```

| Part | What it does | Built with |
|---|---|---|
| `apps/web` | The household PWA, agent console, operator dashboard and public pages. It has no business logic and no access to the nodes. | Next.js 16, React 19, Tailwind 4, `@simplewebauthn/browser`, `@nervosnetwork/fiber-js` |
| `apps/api` | All backend logic: passkey auth and roles, onboarding (deposit and channel), the meter engine, billing (invoices, credit, power state), agent top-ups, operator data, receipts, audit log | NestJS 12, Drizzle ORM, Zod, `@simplewebauthn/server`, CCC (`@ckb-ccc/core`) for the treasury |
| `infra/fiber` | One container with the hub and operator nodes and a WebSocket bridge to the hub's P2P port. On start it reconnects the operator to the hub. | fnn 0.10.1, websocat, tini |
| `infra/caddy` | Routing and security headers. It finds the real client address behind the hosting edge, so rate limits can't be dodged. | Caddy 2 |
| `packages/shared` | Tariff math and invoice checks, shared by the browser and the api, with unit tests | TypeScript, Vitest |
| `packages/db` | Schema, migrations, database roles, demo seed | Drizzle, Neon Postgres |

Money is stored as integers in shannons (1 CKB = 10⁸ shannons), and energy in milliwatt-hours. Prices round
up to the next shannon, so the operator is never paid short. Naira is a display value.

## Security

- **Household keys stay on the phone.**
  - The passkey's PRF output goes through HKDF-SHA256 to become two keys: the Fiber node key and the CKB key.
  - Both are derived in the browser, handed to the WASM node and wiped from memory.
  - No key is stored by the server or in the browser. The same passkey gives the same keys on any device, but an
    open channel lives on the phone that set it up, so a household cashes out there before moving to another phone.
- **The phone checks every invoice** before paying it (the list under [the payment loop](#the-payment-loop)).
  The operator's public key is fixed in the app at build time.
- **Payments count only when the operator node says `Paid`.** The api never trusts the client's word.
- **The node RPC is never public.**
  - Only the api reaches it, over the private network.
  - Each node checks a Biscuit token on every call. The api's tokens carry only the rights it uses, and
    scripts use separate admin tokens.
  - The node keys are encrypted on disk.
- **The database.** The api connects with its own role over TLS: rows only, with an append-only audit log.
  Migrations run as a separate owner role that never reaches the server.
- **The browser.**
  - A strict Content-Security-Policy with a new nonce on every page (`strict-dynamic`, plus
    `wasm-unsafe-eval` for the Fiber WASM).
  - COOP and COEP headers, because the WASM node needs `SharedArrayBuffer`.
  - Sessions are signed `httpOnly`, `Secure`, `SameSite=Strict` cookies.
- **Rate limits** count per account, or per client address before sign-in. The address comes from the
  hosting edge and can't be forged with headers.
- **Spending limits.**
  - Each household sets a limit per session (₦10 to ₦2,000). The phone and the api both enforce it.
  - The phone also refuses any single payment above 0.1 CKB.
  - Treasury deposits are capped at one per household and at a daily total.
- **Backups.** Railway takes a daily volume backup. `pnpm backup` makes age-encrypted node backups, and a
  restore drill has checked them.

## Measured on testnet

| Test | Result |
|---|---|
| A phone pays the operator through the hub (Android Chrome, keys from a passkey) | 10 of 10 payments, median 1.2 s |
| A 10-minute session, a payment due every 5 s | 120 invoices, 120 paid. Median payment 130 ms. Power on throughout. |
| Payments stop | Power off 5.8 s after the missed payment was due |
| Energy billed vs energy metered | Difference: 0 mWh |
| Operator cash-out while a home keeps paying | New channel first, then a cooperative close in 175 s. 33 payments during the switch, 0 failed. |
| Full household flow on the live site (headless Chrome, virtual passkey with PRF) | Sign-up to ready wallet in 2 min 13 s. A ₦100 top-up arrived in 0.9 s. Payments 0.7–0.8 s each. |
| Move to production | The nodes moved to Railway with every file identical: same identities, channels and balances |

**Check it on chain** (CKB testnet explorer):

| What | Where |
|---|---|
| Hub node (the agent) | `031db9956a4a701c6e346d7ae7cde7f0f695eedd4491c31d8949220676a4dac823` |
| Operator node (the mini-grid) | `039ff420ac3db6c2c2c4002767b1239bb0080877499fe8f102ae3bd43e78b50b33` |
| A household's 170 CKB deposit from the treasury | [0x31d7d05c…ee225b9](https://testnet.explorer.nervos.org/transaction/0x31d7d05c3ab976c3eb760f2ca500116942b75a1665f581e8ea49adf27ee225b9) |
| That household cashing out: channel closed, balance to its own address | [0x280c15e2…b99aa943a](https://testnet.explorer.nervos.org/transaction/0x280c15e284cd36e1db390722c7f765db78fcf4dc02f03f01b8ea451b99aa943a) |
| The operator cashing out its revenue while a home kept paying | [0x3902704e…5f648f526](https://testnet.explorer.nervos.org/transaction/0x3902704ed60e5d980952098517ff6ded215bb7cb71ed3df4af4b8885f648f526) |

The tariff math, the invoice checks and the meter engine have unit tests (`pnpm test`).

## Run it yourself

You need Node 22 (`.nvmrc`), pnpm 10, Docker, a Postgres database (we use [Neon](https://neon.tech)), and
testnet CKB from the [faucet](https://faucet.nervos.org).

1. **Configure.** Copy `.env.example` to `.env` (`chmod 600 .env`) and fill it in. Every value is explained there.
   - Node key passwords and `SESSION_SECRET`: `openssl rand -base64 32`
   - Invite codes: `openssl rand -hex 12`
   - A fresh testnet `TREASURY_KEY`: `0x$(openssl rand -hex 32)`
   - The two database URLs
2. **Install, build and prepare the database.**
   ```bash
   nvm use && pnpm install && pnpm build
   pnpm rpc:tokens                     # Biscuit keys and tokens for both nodes, written into .env
   pnpm --filter @wattify/db migrate   # schema, as the database owner
   pnpm --filter @wattify/db roles     # the api's own rows-only role
   pnpm --filter @wattify/db seed      # demo tariff and five simulated meters
   pnpm test
   ```
3. **Start the Fiber nodes and fund them.**
   ```bash
   pnpm nodes:up                       # hub and operator; keys are created on first start
   pnpm nodes:info                     # pubkeys, CKB addresses, balances, channels
   ```
   - Claim testnet CKB from the faucet for the hub, the operator and the treasury (`pnpm treasury` shows
     its address).
   - Put the operator's pubkey in `NEXT_PUBLIC_OPERATOR_PUBKEY`.
   - Then open the hub → operator channel: `pnpm channel:hub-operator`.
4. **Expose the hub and run the app.**
   - Browsers reach the hub only over secure WebSockets on port 443.
   - `pnpm tunnel:quick` starts two Cloudflare quick tunnels (no account needed) and writes `APP_ORIGIN`
     and `HUB_PUBLIC_HOST` into `.env`.
   - Then `pnpm dev` and open the app tunnel's URL on a phone.
5. **Production.**
   - **Docker:** `pnpm app:up` runs Caddy, web, api and the nodes, and waits until they are healthy.
     `pnpm tunnel:setup <domain>` and `pnpm tunnel:up` add a named tunnel.
   - **Railway** (the live site): `.railway/railway.ts` describes the four services and the nodes' volume.
     A push to `main` deploys; only a change under `infra/fiber/` restarts the nodes.

`pnpm sim` runs a native household node through the phone's whole path (deposit, channel, top-up, trampoline
payments), so the Fiber side can be tested without a phone.

## Repository layout

```
apps/
  web/            Next.js: household PWA, agent console, operator dashboard, public pages
  api/            NestJS: auth, onboarding, meters, billing, agent, operator, audit, health
packages/
  shared/         tariff math, invoice checks, Zod schemas (browser and api)
  db/             Drizzle schema, migrations, database roles, seed
infra/
  fiber/          fnn 0.10.1 + websocat image, node configs, start script
  caddy/          Caddyfile
  docker-compose.yml, release.sh, tunnel/
scripts/          node info, hub → operator channel, treasury, household simulator, RPC tokens,
                  encrypted backups and restore drill, secret scan
spike/            the Phase 0 browser-node spike
.railway/         Railway configuration as code
.github/          uptime check every 10 minutes
```

## Limits and what comes next

**Known limits of this build**

- **The wallet must be open to receive.** A household's node runs in its browser, so it can only receive a
  top-up while the app is open. The agent sees **Offline** otherwise.
- **No watchtower for browser nodes.** fnn 0.10.1 has none. This must be solved before mainnet.
- **Passkeys are bound to the site's address.** We will move to our own domain before real users, because
  accounts can't follow a change of address.
- **Testnet only,** with a fixed demo exchange rate. The cash leg and the meter are simulated.

**Next**

- **Estates, then DisCos.** An estate or compound that sells power from a shared generator or solar system can
  bill each flat for what it used. For a distribution company, Wattify replaces the prepaid token: homes pay as
  they use, with a receipt for every payment, and no bill is ever estimated. Both need a meter Wattify can read
  and switch (below).
- **Hardware meters.** The meter engine already talks to a `MeterAdapter` interface (`readPower`,
  `setRelay`, `status`). A smart plug or relay meter is the first target, and the simulated meter is
  swapped out.
- **A stable price.** Price in a stablecoin on Fiber (RUSD) instead of CKB at a demo rate.
- **More agents.** Agents with their own hubs and liquidity, each earning the routing fee on their
  households' payments. A QR code on the household's screen for agents to scan.
- **Mainnet** with a watchtower, and with refundable deposits collected in cash by agents.
- **The same engine for anything metered.** E-bike charging points, water pumps and grain mills, paid by
  the unit as it is used.
