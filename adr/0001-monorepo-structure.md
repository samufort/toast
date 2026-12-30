# 0001. Monorepo structure

Status: accepted, 2026-12-30

## Context

Toast will move into a monorepo with another Abritek app. Both must follow the same layout, tooling and layer rules first, so that the move is a copy and not a rewrite.

## Decision

- App folders and packages carry the app's name (`apps/toast-api`, `@abritek/toast-shared`), so nothing collides with the other app.
- Screaming architecture in the API: one folder per business capability, with `domain`, `application`, `infrastructure` and `ui` layers, and a public `index.ts`. The web app is split into `app`, `features` and `shared`.
- HTTP contracts and permission rules live in `packages/toast-shared`. Request classes `implement` the contracts, so changing one breaks both builds.
- oxlint enforces the layer rules, and CI runs them on every pull request.

## Not done yet

- **Services depend on Nest and Prisma.** They moved to `application/` as they were. Splitting them into use cases and repository ports is a rewrite, to do one module at a time with tests.
- **Prisma stays.** Each app owns its database and its migrations, so two ORMs can live in one repository.
- **Sign-in stays in the browser** (MSAL tokens). Sharing sign-in with the other app needs one common mechanism.
- **The UI stays in French only**, without i18n keys.
- **Nest, Vite and Prisma keep their current major versions.**

## Consequences

- No API route, database table or screen changes.
- The API entry point is now `dist/src/main.js`.
