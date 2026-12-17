# Wattify runbook (stage A: team Mac + Cloudflare quick tunnels)

## Start everything
```bash
pnpm nodes:up        # hub + operator Fiber nodes + websocat (Docker)
pnpm tunnels         # two quick tunnels; writes HUB_PUBLIC_HOST into .env, prints the app URL
pnpm spike           # Phase 0 page + spike API (restart after `pnpm tunnels`)
caffeinate -dims &   # keep the Mac awake while hosting
```
Stop: `pnpm tunnels:stop`, Ctrl-C the spike, `pnpm nodes:down` (never `down -v`: that deletes node data).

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
Run `pnpm tunnels` again and restart `pnpm spike`. Households must open the new URL; their
passkey is tied to the old hostname, so stage A passkeys are throwaway test identities.
For anything users keep, use a named tunnel on our own domain (stable hostname).
