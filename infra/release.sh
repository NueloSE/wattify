#!/usr/bin/env bash
# Puts the latest main live on this host: pull, migrate the database, rebuild web and api, and wait until
# they are healthy (pnpm app:up). The Fiber nodes keep running. Migrations run while the old api still
# serves, so each must work with both versions: add columns and enum values; drop them a release later.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
pnpm install --frozen-lockfile
pnpm --filter @wattify/shared --filter @wattify/db build
pnpm --filter @wattify/db migrate
pnpm app:up
