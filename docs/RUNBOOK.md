# Wattify runbook (stage A: team Mac + Cloudflare quick tunnels)

## Start everything
```bash
pnpm nodes:up        # hub + operator Fiber nodes + websocat (Docker)
pnpm tunnels         # two quick tunnels; writes HUB_PUBLIC_HOST and APP_ORIGIN into .env, prints the app URL
pnpm dev             # api (127.0.0.1:4000) + web (:3000); restart after `pnpm tunnels`
caffeinate -dims &   # keep the Mac awake while hosting
```
Stop: `pnpm tunnels:stop`, Ctrl-C `pnpm dev`, `pnpm nodes:down` (never `down -v`: that deletes node data).

Working on this Mac only: set `APP_ORIGIN=http://localhost:3000` in `.env` and open that URL
(Chrome; passkeys are bound to the hostname in `APP_ORIGIN`).
The Phase 0 spike page instead: `APP_PORT=5173 pnpm tunnels`, then `pnpm spike`.

## First setup
```bash
nvm use                             # Node 22 (.nvmrc)
pnpm install
pnpm build                          # shared packages, api and web
pnpm --filter @wattify/db migrate   # schema on Neon
pnpm --filter @wattify/db seed      # tariff and five simulated meters (no credit)
pnpm test
```
Agent and operator accounts: register at `/join` with `AGENT_INVITE_CODE` or `OPERATOR_INVITE_CODE`
from `.env`. Each new household takes the next free meter, or a new one once all are taken.

## Paying for power
1. **Household** (phone, app URL): **Create account**. Wallet setup starts by itself: the treasury
   sends a refundable 170 CKB deposit and the hub opens a 200 CKB channel, 1–3 minutes with the screen
   open. Each household gets a simulated meter (`Home N`); the screen shows the name and meter to give
   the agent.
2. **Agent** (laptop or a second phone): create an account with `AGENT_INVITE_CODE`, choose the
   household, enter the cash taken (₦50 = 5 CKB at the demo rate), **Send top-up**. The household's
   balance updates within a few seconds.
3. **Household**: choose one or more appliances, **Turn power on**, and switch appliances on or off
   while it runs (up to 1,000 W at once). **+ Add your own** adds an appliance by name and watts; every
   household starts with five. The phone pays every 5 s while the app is open, on any tab; when
   payments stop (power off, app closed, no balance, spending limit reached) the meter cuts power within
   about 5 s. An idle session ends after 60 s.
4. **Receipts** lists each session and top-up; a session shows its energy, the agent's fee and every
   payment hash, 20 to a page. **Settings** sets the spending limit per session, ₦10 to ₦2,000 (kept on
   the phone, which checks it before each payment, and on the api) and **Cash out**, which closes the channel and sends balance and
   deposit to the household's own CKB address.

After a reload the wallet is locked: **Unlock** asks for the passkey again. On a phone, *Add to Home
Screen* installs the app (manifest and icons are in place).
Each household gets one treasury deposit; at most `DEPOSITS_PER_DAY` per day. `pnpm treasury` shows
the treasury balance.

Test accounts whose passkey is gone (browser data cleared, tunnel hostname changed) leave a channel
on the hub. Close it so the hub's 200 CKB returns (after the on-chain delay):
`list_channels` on the hub for the household's pubkey, then `shutdown_channel` with `"force": true`.

## Status
```bash
pnpm nodes:info      # pubkeys, CKB addresses, on-chain balances, channels
pnpm nodes:logs
```

## Phase 0 steps
1. `pnpm nodes:info`, then claim testnet CKB for the **hub** address (≥ 2,000 CKB) and the
   **operator** address (≥ 200 CKB) at https://faucet.nervos.org. Wait for the balance to show.
2. `pnpm channel:hub-operator`: opens a 1,000 CKB channel hub → operator (a few minutes).
3. `pnpm pay:test`: invoice payment + keysend hub → operator; record hashes and latency in docs/EVIDENCE.md.
4. On a phone (mobile data), open the app URL, paste `SPIKE_TOKEN` from `.env`,
   **Create passkey**, **Ask hub to open a channel**, wait for READY, then **Pay ×10**.

## Keys and backups (do this as soon as the nodes have funds)
- Node keys live in the Docker volume `wattify_fiber-data` (`/data/hub`, `/data/operator`),
  encrypted with the passwords in `.env`.
- Back up once, offline, in two places: `.env` and the key folders:
  `docker compose -f infra/docker-compose.dev.yml exec fiber-nodes tar czf - /data/hub/ckb /data/operator/ckb > keys-$(date +%F).tgz`
  then encrypt it (`age -p keys-*.tgz > keys.tgz.age`) and delete the plain file.
- Never restore an old copy of node data and keep running it (see PLAN §6.5).

## If a quick-tunnel hostname changes
Run `pnpm tunnels` again and restart `pnpm dev`. Households must open the new URL; their
passkey is tied to the old hostname, so stage A passkeys are throwaway test identities.
For anything users keep, use a named tunnel on our own domain (stable hostname).
