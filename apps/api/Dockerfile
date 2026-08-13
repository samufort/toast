# syntax=docker/dockerfile:1

# ---- Builder: install deps, generate Prisma client, compile NestJS ----
FROM node:22-slim AS builder
WORKDIR /app

# Prisma needs OpenSSL to download/verify its query engine.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Install workspace deps from lockfile. --ignore-scripts skips apps/api's
# `postinstall: prisma generate` here (the schema isn't copied yet); we run
# generate explicitly after the full source copy below.
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci --ignore-scripts

# Full source, then generate + build. A fresh dist/ is emitted here — the
# .dockerignore excludes committed *.tsbuildinfo so tsc never reports
# "up to date" and skips emit (the MODULE_NOT_FOUND trap in CLAUDE.md).
COPY . .
RUN npm run db:generate -w apps/api && npm run build -w apps/api

# ---- Runner: slim runtime ----
FROM node:22-slim AS runner
WORKDIR /app/apps/api
ENV NODE_ENV=production

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Hoisted deps live in the root node_modules (incl. the generated Prisma
# client and the prisma CLI used for `migrate deploy`).
COPY --from=builder /app/node_modules ./../../node_modules
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/prisma ./prisma
COPY --from=builder /app/apps/api/package.json ./package.json

EXPOSE 3000
CMD ["node", "dist/main.js"]
