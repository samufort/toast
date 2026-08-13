# syntax=docker/dockerfile:1

# ---- Builder: compile the Vite SPA ----
FROM node:22-slim AS builder
WORKDIR /app

# Web build needs no Prisma client, so --ignore-scripts avoids the api
# workspace's postinstall (prisma generate) entirely.
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci --ignore-scripts

COPY . .

# VITE_* values are inlined into the bundle at build time (NOT read at
# runtime). Changing an Azure ID means rebuilding this image.
ARG VITE_AZURE_TENANT_ID
ARG VITE_AZURE_CLIENT_ID
ENV VITE_AZURE_TENANT_ID=$VITE_AZURE_TENANT_ID
ENV VITE_AZURE_CLIENT_ID=$VITE_AZURE_CLIENT_ID
RUN npm run build -w apps/web

# ---- Runner: nginx serves the SPA and reverse-proxies /api ----
FROM nginx:1.27-alpine AS runner
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
