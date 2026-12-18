#!/usr/bin/env bash
# The named Cloudflare tunnel: fixed hostnames on our own domain, so passkeys (bound to the app's
# hostname) keep working. Works the same on the Mac and on a server.
#   cloudflared tunnel login                 once, in a browser: pick the domain
#   named-tunnel.sh setup <domain>           creates the tunnel and app.<domain> + hub.<domain>, writes
#                                            TUNNEL_TOKEN, APP_ORIGIN and HUB_PUBLIC_HOST into .env
#   named-tunnel.sh up | down                starts or stops the tunnel container (after pnpm app:up)
set -euo pipefail
cd "$(dirname "$0")/../.."
NAME=wattify
compose() { docker compose --env-file .env -f infra/docker-compose.yml --profile app --profile tunnel "$@"; }
set_env() { if grep -q "^$1=" .env; then sed -i.bak "s#^$1=.*#$1=$2#" .env && rm .env.bak; else echo "$1=$2" >> .env; fi; }

case "${1:-}" in
  setup)
    domain=${2:?usage: $0 setup <domain>}
    cloudflared tunnel info "$NAME" >/dev/null 2>&1 || cloudflared tunnel create "$NAME"
    cloudflared tunnel route dns --overwrite-dns "$NAME" "app.$domain"
    cloudflared tunnel route dns --overwrite-dns "$NAME" "hub.$domain"
    set_env TUNNEL_TOKEN "$(cloudflared tunnel token "$NAME")"
    set_env APP_ORIGIN "https://app.$domain"
    set_env HUB_PUBLIC_HOST "hub.$domain"
    echo "App: https://app.$domain  Hub: wss://hub.$domain  (.env updated; now pnpm app:up && pnpm tunnel:up)"
    ;;
  up)
    grep -q '^TUNNEL_TOKEN=.' .env || { echo "No TUNNEL_TOKEN in .env: run $0 setup <domain> first" >&2; exit 1; }
    compose up -d tunnel
    ;;
  down) compose stop tunnel ;;
  *) echo "usage: $0 setup <domain> | up | down" >&2; exit 1 ;;
esac
