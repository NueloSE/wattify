# The Next.js web app as a standalone server. Build from the repo root: docker compose builds it
# (infra/docker-compose.yml). The operator pubkey is public and baked into the page at build time.
FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /repo
# Dependencies come from the lockfile alone, so a source change does not download them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
ARG NEXT_PUBLIC_OPERATOR_PUBKEY
RUN test -n "$NEXT_PUBLIC_OPERATOR_PUBKEY" \
 && pnpm install --offline --frozen-lockfile --filter @wattify/web... \
 && pnpm --filter @wattify/web... build

FROM node:22-bookworm-slim
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build /repo/apps/web/public apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
