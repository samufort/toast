# Toast

Internal IT asset management tool.

## Stack

- **Backend:** NestJS 11 + TypeScript + Prisma 6 + PostgreSQL 16
- **Frontend:** React 19 + TypeScript + Vite 6
- **Monorepo:** npm workspaces

## Prerequisites

- Node.js >= 20
- npm >= 10
- Docker (for local Postgres)

## Setup

```bash
npm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
npm run db:up           # start Postgres in Docker
npm run dev             # start API (:3000) + web (:5173)
```

Open http://localhost:5173 — the home page calls `/api/health` and reports DB connection state.

## Layout

```
apps/
  api/                  NestJS API + Prisma schema
  web/                  React frontend (Vite)
docker-compose.yml      Postgres for development
```

## Scripts

| Script                              | Description                         |
| ----------------------------------- | ----------------------------------- |
| `npm run dev`                       | Run API + web together (concurrent) |
| `npm run build`                     | Build both apps                     |
| `npm run db:up` / `npm run db:down` | Postgres container lifecycle        |
| `npm run db:migrate`                | Run Prisma migrations               |
| `npm run db:studio`                 | Open Prisma Studio                  |
