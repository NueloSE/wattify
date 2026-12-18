#!/usr/bin/env bash
# Stage A: expose the app (port $APP_PORT) and the hub WebSocket (8231) through two Cloudflare
# quick tunnels. No account, no open ports. Hostnames change on every restart, so this script
# writes them into .env (HUB_PUBLIC_HOST, APP_ORIGIN) and prints both URLs.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP_PORT="${APP_PORT:-3000}"
mkdir -p .run

stop() { [ -f ".run/$1.pid" ] && kill "$(cat ".run/$1.pid")" 2>/dev/null || true; rm -f ".run/$1.pid"; }
start() {
  local name=$1 port=$2
  stop "$name"
  # HTTP/2 over TCP 443 rather than QUIC: QUIC is UDP, which many hotspots and shared networks drop.
  nohup cloudflared tunnel --no-autoupdate --protocol http2 --url "http://localhost:$port" > ".run/$name.log" 2>&1 &
  echo $! > ".run/$name.pid"
}
host_of() {
  for _ in $(seq 1 30); do
    h=$(grep -ao 'https://[a-z0-9-]*\.trycloudflare\.com' ".run/$1.log" | head -1 | sed 's#https://##') && [ -n "$h" ] && { echo "$h"; return; }
    sleep 1
  done
  echo "tunnel $1 did not start; see .run/$1.log" >&2; exit 1
}

if [ "${1:-}" = stop ]; then stop hub-tunnel; stop app-tunnel; echo stopped; exit 0; fi

start hub-tunnel 8231
start app-tunnel "$APP_PORT"
HUB=$(host_of hub-tunnel); APP=$(host_of app-tunnel)

set_env() { if grep -q "^$1=" .env; then sed -i '' "s#^$1=.*#$1=$2#" .env; else echo "$1=$2" >> .env; fi; }
set_env HUB_PUBLIC_HOST "$HUB"
set_env APP_ORIGIN "https://$APP"
echo "App: https://$APP"
echo "Hub: wss://$HUB"
echo "(HUB_PUBLIC_HOST and APP_ORIGIN updated in .env; restart the app to pick them up.) Stop with: $0 stop"
