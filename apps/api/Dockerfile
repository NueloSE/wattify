# The NestJS api. Build from the repo root: docker compose builds it (infra/docker-compose.yml).
FROM node:22-bookworm-slim AS build
ENV PNPM_HOME=/pnpm
RUN corepack enable
WORKDIR /repo
COPY . .
# The pnpm store and corepack's pnpm are build caches: a rebuild downloads only what they lack.
# Railway requires each cache id to start with s/<this service's id>- (literal: no variables).
RUN --mount=type=cache,id=s/43cc9c89-befe-471f-9de0-280a3bead600-/pnpm/store,target=/pnpm/store \
    --mount=type=cache,id=s/43cc9c89-befe-471f-9de0-280a3bead600-/root/.cache/node/corepack,target=/root/.cache/node/corepack \
    pnpm install --frozen-lockfile --filter @wattify/api... \
 && pnpm --filter @wattify/api... build \
 && pnpm --filter @wattify/api deploy --legacy --prod /out

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
