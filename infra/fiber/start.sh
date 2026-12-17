#!/usr/bin/env bash
# Starts the hub node, the operator node and the WebSocket proxy; exits if any of them dies
# so Docker restarts the container.
set -euo pipefail

: "${HUB_KEY_PASSWORD:?HUB_KEY_PASSWORD is required}"
: "${OPERATOR_KEY_PASSWORD:?OPERATOR_KEY_PASSWORD is required}"

init_key() {
  local dir="$1"
  mkdir -p "$dir/ckb"
  if [ ! -e "$dir/ckb/key" ]; then
    # New node: random 32-byte secp256k1 key. fnn encrypts it with the password on first start.
    (umask 077; openssl rand -hex 32 > "$dir/ckb/key")
    echo "[start] generated a new key for $dir (back it up: see docs/RUNBOOK.md)"
  fi
}

init_key /data/hub
init_key /data/operator

# fnn only serves RPC on a public address when Biscuit auth is configured (Phase 5).
# Until then, bind RPC to the container's private Docker-network IP: reachable by the api
# container and by the host's 127.0.0.1-only port mapping, nothing else.
PRIVATE_IP="$(hostname -i | awk '{print $1}')"

FIBER_SECRET_KEY_PASSWORD="$HUB_KEY_PASSWORD" \
  /opt/fnn/fnn -c /etc/wattify/hub.yml -d /data/hub --rpc-listening-addr "$PRIVATE_IP:8227" &
HUB_PID=$!
FIBER_SECRET_KEY_PASSWORD="$OPERATOR_KEY_PASSWORD" \
  /opt/fnn/fnn -c /etc/wattify/operator.yml -d /data/operator --rpc-listening-addr "$PRIVATE_IP:8237" &
OPERATOR_PID=$!
# Browser nodes speak Fiber P2P over WebSocket; websocat bridges that to the hub's TCP port.
websocat -E --binary ws-l:0.0.0.0:8231 tcp:127.0.0.1:8228 &
PROXY_PID=$!

# fnn does not redial the operator after a restart (it is not announced), so connect them here.
rpc() { curl -sf -H 'content-type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$2\",\"params\":[${3:-}]}" "http://$PRIVATE_IP:$1"; }
(
  until OPERATOR=$(rpc 8237 node_info | jq -er .result.pubkey); do sleep 2; done
  until rpc 8227 connect_peer "{\"address\":\"/ip4/127.0.0.1/tcp/8238\",\"pubkey\":\"$OPERATOR\"}" >/dev/null; do sleep 2; done
  echo "[start] hub connected to operator"
) &

wait -n "$HUB_PID" "$OPERATOR_PID" "$PROXY_PID"
echo "[start] a process exited; stopping container" >&2
exit 1
