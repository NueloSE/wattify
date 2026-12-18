# Wattify runbook

## Railway (production)
`.railway/railway.ts` describes the project: Caddy in front of web and api, and the Fiber nodes with their
data on a volume (backed up daily by Railway), all in Europe (Amsterdam). The Mac setup below is the
fallback. Only one copy of the nodes may ever run: while they are on Railway, the Mac's stay stopped.

- **Release:** migrate first from the Mac (`pnpm --filter @wattify/db migrate`; the owner role never goes to
  Railway), then push to `main`. Railway rebuilds only the services whose files changed; only a change under
  `infra/fiber/` restarts the nodes, so leave that alone near a demo.
- **Settings:** edit `.railway/railway.ts`, then `railway config plan` and `railway config apply`. Values it
  marks `fromDotenv` are set from `.env` without printing them:
  `printf %s "$(grep ^KEY= .env | cut -d= -f2-)" | railway variable set KEY --stdin --service <service>`.
- **Public addresses:** `railway domain --service caddy --port 3000` (the app) and
  `railway domain --service fiber-nodes --port 8231` (the hub's WebSocket); nothing points at the RPC ports.
- **Spending:** Hobby includes $5 of usage a month (the app uses about that). Workspace Usage: alert at $5,
  hard limit at $10; at the hard limit Railway stops the app.
- **Logs:** `railway logs --service <service>`; a shell: `railway ssh --service <service>`.
- **Backups:** `pnpm backup --railway` (the same encrypted files as on the Mac), besides Railway's daily
  volume backup.

**Moving the nodes** (Mac to Railway, or back the other way):
1. Pause where they are going: `railway variable set NODES_PAUSED=<why> --service fiber-nodes` (on the Mac:
   `NODES_PAUSED=<why>` in `.env`). The container stays up without the nodes.
2. Stop them where they run, with time to flush: `docker compose ... stop` on the Mac, or set
   `NODES_PAUSED` on Railway.
3. Copy all of `/data` across while both are stopped, for example from the Mac:
   `docker run --rm -u 0 -v wattify_fiber-data:/data:ro --entrypoint tar wattify-fiber-nodes -C /data -cz . | railway ssh --service fiber-nodes -- 'tar -xz -C /data'`,
   and compare `find /data -type f -exec sha256sum {} +` on both sides.
4. Pause the old place for good (`NODES_PAUSED` in `.env`, or on Railway), then clear `NODES_PAUSED` on the
   new one: `railway variable delete NODES_PAUSED --service fiber-nodes`. The logs must say
   `hub connected to operator` and never `generated a new key`.

## Start everything (Mac)
```bash
pnpm app:up          # Fiber nodes, api, web and Caddy (127.0.0.1:3000) in Docker; waits until healthy
pnpm tunnel:up       # the named tunnel: https://app.<domain> and wss://hub.<domain> (set up below)
caffeinate -dims &   # on the Mac: keep it awake while hosting
```
Stop: `pnpm tunnel:down`, `pnpm app:down` (api, web, Caddy), `pnpm nodes:down` (never `down -v`: that
deletes node data). Logs: `pnpm app:logs`.

**Release** the latest `main`: `pnpm release` pulls it, migrates the database, rebuilds web and api and waits
until they are healthy. The Fiber nodes keep running.

For development, run `pnpm nodes:up` and `pnpm dev` (api on 127.0.0.1:4000, web on :3000, hot reload)
instead of `pnpm app:up`: both use ports 3000 and 4000, so stop one before starting the other.

Working on this Mac only: set `APP_ORIGIN=http://localhost:3000` in `.env` and open that URL
(Chrome; passkeys are bound to the hostname in `APP_ORIGIN`).

## Named tunnel (once per domain)
1. Add the domain to a free Cloudflare account and set the registrar's nameservers to the two Cloudflare
   shows; wait until the site shows **Active**.
2. `cloudflared tunnel login`: in the browser, pick the domain.
3. `pnpm tunnel:setup <domain>`: creates the tunnel `wattify`, points `app.<domain>` and `hub.<domain>` at
   it, and writes `TUNNEL_TOKEN`, `APP_ORIGIN` and `HUB_PUBLIC_HOST` into `.env`.
4. `pnpm app:up && pnpm tunnel:up`.

Both hostnames reach Caddy, which sends `hub.<domain>` to the hub's WebSocket and everything else to the
app. The token in `.env` is all another machine needs to run the same tunnel. Passkeys are bound to
`app.<domain>`: never change it once households use it.

**Quick tunnels** need no domain, but their hostnames change on every restart or network drop, which
locks every passkey out: `pnpm tunnel:quick` writes the two new hostnames into `.env`, then `pnpm app:up`
(or restart `pnpm dev`). The Phase 0 spike page: `APP_PORT=5173 pnpm tunnel:quick`, then `pnpm spike`.

## Monitoring
- `GET /api/health`: the database and both nodes answer (Docker's health check for the api).
- `GET /api/health/funds`: warnings before money runs out: treasury deposits for new households, the hub's
  on-chain CKB for their channels, and how much more the hub can pass on to the operator. The operator's
  **cash-out** is the rebalance: the hub opens a fresh channel, the old one closes.
- `.github/workflows/uptime.yml` checks both every 10 minutes and fails on any problem; GitHub emails
  whoever last changed its schedule. It runs once the repository variable is set:
  `gh variable set APP_URL --body https://app.<domain>`.
- Each container's log is capped at 5 × 20 MB.

## First setup
```bash
nvm use                             # Node 22 (.nvmrc)
pnpm install
pnpm build                          # shared packages, api and web
pnpm --filter @wattify/db migrate   # schema on Neon (as the owner, MIGRATION_DATABASE_URL)
pnpm --filter @wattify/db roles     # the api's own database role, from DATABASE_URL
pnpm rpc:tokens                     # Biscuit keys and tokens for both nodes, written into .env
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
2. **Agent** (`/agent`, laptop or a second phone): create an account with `AGENT_INVITE_CODE`, find the
   household by name or meter, pick the cash taken (the CKB it becomes shows below; a wallet holds at
   most about 100 CKB, ₦1,000 at the demo rate), **Review top-up**, **Send**. The household's balance
   updates within a few seconds; the console shows the payment hash and how long it took. The wallet
   runs in the household's browser, so it can only receive while the app is open: the agent's list
   shows **Offline** until it is. An open app reconnects to the hub within 10 s of a drop.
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

## Agent console and operator dashboard
- **Agent** (`/agent`): today's cash taken and top-ups, the fees the hub earned (1% of every household
  payment it carries), the top-up flow above, and recent top-ups with their payment hashes. One hub serves
  every agent in the demo, so all agents see the same fees.
- **Operator** (`/operator`, register with `OPERATOR_INVITE_CODE`; best on a laptop): today's energy and
  payments, every paid block with its hash as it arrives (refreshes every 2 s), meters with live load,
  the tariff (₦50 to ₦500 per kWh; applies to sessions that start after the change), and the channels.
- **Operator cash-out**: the hub first opens a new 1,000 CKB channel to the operator, so households keep
  paying; once it is ready the old channel closes cooperatively and the operator's side goes to the
  operator node's CKB address. The explorer link shows on the channel. About 2–3 minutes in all.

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

## Security checks
- `pnpm secret:scan`: looks for every secret in `.env` in the built images (including the browser
  bundle) and in the containers' logs. Prints key names only.
- Node RPC needs a Biscuit token (`Authorization: Bearer …`). The api's tokens allow only what it
  uses; `scripts/rpc.mjs` uses the admin tokens. A new `pnpm rpc:tokens` revokes all old tokens:
  then `pnpm app:up`.
- The api is rate-limited per account (per client address before sign-in); `429` means wait a minute.

## Keys and backups
Node keys and channel state live in the Docker volume `wattify_fiber-data` (`/data/hub`,
`/data/operator`); keys are encrypted with the passwords in `.env`. fnn writes its own backup there
every day and about a minute after any channel change.
- `pnpm backup` encrypts the newest backup of each node (`db`, `key`, `sk`) to `BACKUP_AGE_RECIPIENT`
  and writes `backups/<node>-<time>.tar.gz.age`. Run it after channels change, and copy `backups/` off
  the Mac.
- The age identity that decrypts them (`~/.config/wattify/backup-identity.txt` when created) belongs
  offline, in two places, apart from `.env`: whoever holds both can spend the nodes' funds.
- `pnpm restore:drill <identity file> hub` (or `operator`) proves a backup restores: it decrypts the
  newest one into a throwaway container on a network that can only read the CKB chain, then checks
  the node identity, the CKB key and every channel against the live node. Nothing is sent anywhere,
  and the container is removed afterwards.

**Recovering a node** (its disk is lost). Never run two copies of a node, and never keep operating a
restored one: the backup's channel state may be older than what the peers hold, and publishing it
can lose that channel's funds (PLAN §6.5).
1. Make sure the old node is stopped for good.
2. Restore by hand (fnn 0.10.1's `--restore` is broken, nervosnetwork/fiber#1729):
   `age -d -i <identity> backups/hub-….tar.gz.age | tar xz`, then copy `db` to
   `/data/hub/fiber/store`, `key` to `/data/hub/ckb/key` and `sk` to `/data/hub/fiber/sk`
   (as `scripts/restore-drill.mjs` does), and start the node.
3. Close every channel cooperatively with `shutdown_channel`; on-chain funds need only the key.
   Then open fresh channels.

## If a quick-tunnel hostname changes
Run `pnpm tunnel:quick` again, then `pnpm app:up` (or restart `pnpm dev`). Households must open the new URL;
their passkey is tied to the old hostname, so quick-tunnel passkeys are throwaway test identities.
