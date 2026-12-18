# The Next.js web app as a standalone server. Build from the repo root: docker compose builds it
# (infra/docker-compose.yml). The operator pubkey is public and baked into the page at build time.
FROM node:22-bookworm-slim AS build
ENV PNPM_HOME=/pnpm
RUN corepack enable
WORKDIR /repo
COPY . .
ARG NEXT_PUBLIC_OPERATOR_PUBKEY
# The pnpm store and corepack's pnpm are build caches: a rebuild downloads only what they lack.
# Railway requires each cache id to start with s/<this service's id>- (literal: no variables).
RUN --mount=type=cache,id=s/9645c4c5-44ca-4555-9bbe-417a9b2dab04-/pnpm/store,target=/pnpm/store \
    --mount=type=cache,id=s/9645c4c5-44ca-4555-9bbe-417a9b2dab04-/root/.cache/node/corepack,target=/root/.cache/node/corepack \
    test -n "$NEXT_PUBLIC_OPERATOR_PUBKEY" \
 && pnpm install --frozen-lockfile --filter @wattify/web... \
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
