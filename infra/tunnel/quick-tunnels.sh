#!/usr/bin/env bash
# Stage A: expose the app (port $APP_PORT) and the hub WebSocket (8231) through two Cloudflare
# quick tunnels. No account, no open ports. Hostnames change on every restart, so this script
# writes the hub hostname into .env (HUB_PUBLIC_HOST) and prints both URLs.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP_PORT="${APP_PORT:-5173}"
mkdir -p .run

stop() { [ -f ".run/$1.pid" ] && kill "$(cat ".run/$1.pid")" 2>/dev/null || true; rm -f ".run/$1.pid"; }
start() {
  local name=$1 port=$2
  stop "$name"
  nohup cloudflared tunnel --no-autoupdate --url "http://localhost:$port" > ".run/$name.log" 2>&1 &
  echo $! > ".run/$name.pid"
}
host_of() {
  for _ in $(seq 1 30); do
    h=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' ".run/$1.log" | head -1 | sed 's#https://##') && [ -n "$h" ] && { echo "$h"; return; }
    sleep 1
  done
  echo "tunnel $1 did not start; see .run/$1.log" >&2; exit 1
}

if [ "${1:-}" = stop ]; then stop hub-tunnel; stop app-tunnel; echo stopped; exit 0; fi

start hub-tunnel 8231
start app-tunnel "$APP_PORT"
HUB=$(host_of hub-tunnel); APP=$(host_of app-tunnel)

if grep -q '^HUB_PUBLIC_HOST=' .env; then sed -i '' "s/^HUB_PUBLIC_HOST=.*/HUB_PUBLIC_HOST=$HUB/" .env; else echo "HUB_PUBLIC_HOST=$HUB" >> .env; fi
echo "App: https://$APP"
echo "Hub: wss://$HUB"
echo "(HUB_PUBLIC_HOST updated in .env; restart the api to pick it up.) Stop with: $0 stop"
