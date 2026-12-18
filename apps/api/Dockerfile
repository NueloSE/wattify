# The NestJS api. Build from the repo root: docker compose builds it (infra/docker-compose.yml).
FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /repo
# Dependencies come from the lockfile alone, so a source change does not download them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile --filter @wattify/api... \
 && pnpm --filter @wattify/api... build \
 && pnpm --filter @wattify/api deploy --legacy --prod /out

FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
