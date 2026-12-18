#!/usr/bin/env bash
# Starts the hub node, the operator node and the WebSocket proxy; exits if any of them dies
# so Docker restarts the container.
set -euo pipefail

# Two copies of a node must never run. While the nodes live elsewhere, or /data is being restored over
# SSH, NODES_PAUSED keeps the container up without them (docs/RUNBOOK.md).
if [ -n "${NODES_PAUSED:-}" ]; then
  echo "[start] not starting the nodes: $NODES_PAUSED" >&2
  exec sleep infinity
fi

# Hosts that mount volumes as root (Railway, run with RAILWAY_RUN_UID=0) get /data handed to the
# fiber user, and the nodes still run as that user.
if [ "$(id -u)" = 0 ]; then
  chown -R fiber:fiber /data
  exec setpriv --reuid=fiber --regid=fiber --init-groups "$0" "$@"
fi

: "${HUB_KEY_PASSWORD:?HUB_KEY_PASSWORD is required}"
: "${OPERATOR_KEY_PASSWORD:?OPERATOR_KEY_PASSWORD is required}"
# RPC auth (PLAN §6.3): each node checks Biscuit tokens against its own public key (pnpm rpc:tokens).
: "${HUB_BISCUIT_PUBLIC_KEY:?HUB_BISCUIT_PUBLIC_KEY is required}"
: "${OPERATOR_BISCUIT_PUBLIC_KEY:?OPERATOR_BISCUIT_PUBLIC_KEY is required}"
: "${HUB_ADMIN_TOKEN:?HUB_ADMIN_TOKEN is required}"
: "${OPERATOR_ADMIN_TOKEN:?OPERATOR_ADMIN_TOKEN is required}"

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

# RPC listens on the container's private Docker-network IP: reachable by the api container and the
# host's 127.0.0.1-only port mapping, nothing else. On Railway (RPC_HOST=0.0.0.0) the project's private
# network is that boundary: no public domain points at the RPC ports. Every call also needs a token.
RPC_HOST="${RPC_HOST:-$(hostname -i | awk '{print $1}')}"

FIBER_SECRET_KEY_PASSWORD="$HUB_KEY_PASSWORD" \
  /opt/fnn/fnn -c /etc/wattify/hub.yml -d /data/hub --rpc-listening-addr "$RPC_HOST:8227" \
  --rpc-biscuit-public-key "$HUB_BISCUIT_PUBLIC_KEY" &
HUB_PID=$!
FIBER_SECRET_KEY_PASSWORD="$OPERATOR_KEY_PASSWORD" \
  /opt/fnn/fnn -c /etc/wattify/operator.yml -d /data/operator --rpc-listening-addr "$RPC_HOST:8237" \
  --rpc-biscuit-public-key "$OPERATOR_BISCUIT_PUBLIC_KEY" &
OPERATOR_PID=$!
# Browser nodes speak Fiber P2P over WebSocket; websocat bridges that to the hub's TCP port.
websocat -E --binary ws-l:0.0.0.0:8231 tcp:127.0.0.1:8228 &
PROXY_PID=$!

# fnn does not redial the operator after a restart (it is not announced), so connect them here on every
# start. save: false, as fnn cannot store an address without a peer id (it logs an error trying).
rpc() { curl -sf -H 'content-type: application/json' -H "authorization: Bearer $2" -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$3\",\"params\":[${4:-}]}" "http://$RPC_HOST:$1"; }
(
  until OPERATOR=$(rpc 8237 "$OPERATOR_ADMIN_TOKEN" node_info | jq -er .result.pubkey); do sleep 2; done
  until rpc 8227 "$HUB_ADMIN_TOKEN" connect_peer "{\"address\":\"/ip4/127.0.0.1/tcp/8238\",\"pubkey\":\"$OPERATOR\",\"save\":false}" | jq -e 'has("result")' >/dev/null; do sleep 2; done
  echo "[start] hub connected to operator"
) &

# tini -g sends SIGTERM to every process; let the nodes finish saving before the container exits.
trap 'wait; exit 0' TERM INT
wait -n "$HUB_PID" "$OPERATOR_PID" "$PROXY_PID"
echo "[start] a process exited; stopping container" >&2
exit 1
