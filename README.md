# Toast

Internal IT asset management tool: NestJS + Prisma + PostgreSQL API, React + Vite web app, npm workspaces.

## Getting started

You need Node.js 24 (see `.nvmrc`) and Docker for the local Postgres.

```bash
npm install                                          # also builds @abritek/toast-shared
cp apps/toast-api/.env.example apps/toast-api/.env   # fill in the Microsoft Entra IDs
cp apps/toast-web/.env.example apps/toast-web/.env
npm run db:up
npm run db:migrate
npm run dev                                          # shared (watch) + API :3000 + web :5173
```

## Layout

```
apps/
  toast-api/       NestJS API, one folder per business capability
  toast-web/       React app: app/, features/, shared/
packages/
  toast-shared/    HTTP contracts and permission rules used by both apps
adr/               Architecture decisions
```

The architecture, conventions and domain model are described in [CLAUDE.md](CLAUDE.md).

## Scripts

| Script                                   | Description                              |
| ---------------------------------------- | ---------------------------------------- |
| `npm run dev`                            | Run everything in watch mode             |
| `npm run build`                          | Build the shared package and both apps   |
| `npm run typecheck`                      | Typecheck every workspace                |
| `npm run lint` / `npm run lint:fix`      | oxlint (type-aware) and Prettier         |
| `npm test`                               | Unit tests of both apps                  |
| `npm run test:e2e -w @abritek/toast-api` | API e2e tests on an in-memory PostgreSQL |
| `npm run db:up` / `npm run db:down`      | Postgres container lifecycle             |
| `npm run db:migrate`                     | Run Prisma migrations                    |
| `npm run db:studio`                      | Open Prisma Studio                       |
