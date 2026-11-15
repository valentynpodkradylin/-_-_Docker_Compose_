# syntax=docker/dockerfile:1

FROM node:24-alpine AS base

RUN apk add --no-cache libc6-compat curl

FROM base AS deps

RUN corepack enable pnpm \
    && corepack install -g pnpm@10.33.0

WORKDIR /app

ARG PNPM_CACHE_DIR=/root/.local/share/pnpm/store

COPY package.json pnpm-lock.yaml ./

RUN --mount=type=cache,id=pnpm,target=${PNPM_CACHE_DIR} \
  pnpm install --frozen-lockfile --store-dir=${PNPM_CACHE_DIR}

FROM deps AS build

COPY tsconfig.json ./
COPY src/ ./src/

RUN --mount=type=cache,id=pnpm,target=${PNPM_CACHE_DIR} \
    pnpm run build && pnpm prune --prod --config.store-dir=${PNPM_CACHE_DIR}

FROM base AS app

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

USER node

EXPOSE 8080

CMD ["node", "dist/index.js"]
