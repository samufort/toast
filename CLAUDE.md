# Toast — IT Asset Management

Internal IT asset management for a Quebec-based manufacturing company (Abritek context). **All user-facing copy is in French**; code identifiers and field names stay in English.

## Stack

- **Backend:** NestJS 11 + TypeScript + Prisma 6 + PostgreSQL 16
- **Auth:** Microsoft Entra ID (Azure AD) — `@azure/msal-browser` + `@azure/msal-react` on the SPA, `passport-jwt` + `jwks-rsa` on the API
- **Frontend:** React 19 + TypeScript + Vite 6 + react-router-dom 7
- **Monorepo:** npm workspaces (`apps/api`, `apps/web`) — NOT pnpm, NOT yarn
- **Local Postgres** via root `docker-compose.yml`

## Layout

```
apps/api/                  NestJS API
  prisma/schema.prisma     Single source of truth for the DB
  src/
    main.ts                Global /api prefix, CORS, ValidationPipe
    prisma/                Global PrismaService (extends PrismaClient)
    auth/                  JwtStrategy (Azure JWKS), JwtAuthGuard (global), PermissionsGuard (global),
                           AdminGuard, @Public/@RequirePermission/@CurrentUser decorators,
                           permissions.ts (hasPermission + implication map), auth.controller (/me)
    users/                 UsersService.findOrAdmit (bootstrap + block-unknown), admin CRUD endpoints
    assets/                PhysicalAsset module (CRUD + soft delete + reactivate)
    health/                /api/health (DB connectivity check) — @Public()
apps/web/                  React frontend
  src/
    auth/                  msalConfig (PublicClientApplication), AuthProvider (admit flow + token getter),
                           AuthGate (sign-in/unauthorized/error screens), RouteGuards (RequirePermission,
                           RequireAdmin), permissions.ts (TS mirror of backend enum + hasPermission)
    styles/                tokens.css → global.css → components.css (imported by index.css)
    components/            AppShell, Combobox, DateInput, Field, Badge
    pages/                 AssetsListPage, AssetFormPage, AdminUsersPage
    lib/                   api.ts (typed fetch + setAccessTokenGetter), labels.ts (enum→French +
                           option arrays + PERMISSION_CATALOGUE), types.ts
docker-compose.yml         Postgres 16 for local dev
```

## Key decisions

### ORM: Prisma (not TypeORM, not Drizzle)
Picked for end-to-end type safety on filterable queries (the bulk of dashboards and list views). Raw SQL via `$queryRaw` is the explicit escape hatch for graphs/analytics where window functions or CTEs are needed.

### Soft delete only
"Delete" = `active = false`. There is no hard-delete endpoint by design. Reactivate via `POST /api/assets/:id/reactivate`. The list endpoint accepts `?active=true|false` (omit → all).

### Money as Int cents
`priceCents: Int` in the schema. Form converts on submit (`priceInput` string → `priceCents`). Avoids `Decimal` JSON serialization pain.

### Type-specific fields = nullable columns on a single table
`monitorTouch`, `phoneFactory`, `cameraUsage`, `securityDoor` are all nullable. The service **auto-nulls** fields that don't match the current `type` — it never throws on a mismatch. Keeps the form ergonomic when users change type.

### Owner is discriminated, not free-form
`ownerType` enum + `ownerEmployee` (text) **xor** `ownerSector` (enum). Service validates the pairing. **Employee is intentionally still free text** — the original spec says it'll be sourced from an employee list later; that's a planned migration to a FK.

### Asset history: per-event diff, transactional, actor-attributed
`PhysicalAsset.createdById` is a nullable FK to `User` (`onDelete: SetNull` — deleting a user nulls the link but keeps the asset). Every change writes a row to `AssetHistory` `{ assetId, actorId (nullable, SetNull), action, changes Json, createdAt }` in the **same `prisma.$transaction`** as the asset mutation — we never want a write that drifts from its audit row. `action` is `CREATED | UPDATED | DEACTIVATED | REACTIVATED`; `changes` is empty `{}` for everything except `UPDATED`, where it stores a **diff** (`{ fieldName: { from, to } }`) computed against the existing row over the `DIFF_FIELDS` whitelist in `assets.service.ts`. Diff > snapshot: smaller, makes the UI trivial ("Prix : 100,00 $ → 120,00 $"), and the `UPDATED` row is skipped entirely when nothing changed. The active flag is not in the diff — flips have their own dedicated actions. Legacy assets created before this feature have no `CREATED` row; the history panel falls back to a synthetic entry derived from `PhysicalAsset.createdAt`. **When adding a PhysicalAsset column, update both `DIFF_FIELDS` (backend) and `ASSET_FIELD_LABEL` (frontend `labels.ts`) so diffs are recorded and rendered in French.**

### Auth: Microsoft SSO, single tenant, SPA + access token to our API
The SPA acquires an access token for our custom API scope (`api://<client-id>/access_as_user`) via `@azure/msal-browser`, then calls `/api/auth/me`. The backend validates the JWT against Azure's JWKS (issuer + audience + signature), extracts `oid`/`email`/`name`, and runs `UsersService.findOrAdmit()`. **Unknown emails are blocked** at login with a 403 "Accès non autorisé" page — admins must add a User row by email first. **First admin** is bootstrapped from `BOOTSTRAP_ADMIN_EMAILS` (comma-separated env allowlist); the first matching login becomes admin even if no row exists. After that, admins promote each other from `/admin/users`.

We use **redirect flow** (`loginRedirect` + `handleRedirectPromise` in `main.tsx`), not popup. Popup flow was tried first and we hit the standard Microsoft+Chrome trap: `login.microsoftonline.com` serves `Cross-Origin-Opener-Policy: same-origin`, which severs `window.opener` when the popup transits Microsoft. The popup comes back to our origin orphaned, can't talk to the parent, our React app remounts inside the popup, the parent's polling times out, and the popup is stuck on `/#code=…`. Redirect flow avoids all of this. The one-page-reload UX cost is acceptable for an internal SSO app.

### RBAC: flat `Permission` enum + array column on User
`User.permissions Permission[]` (Postgres native array). The `Permission` enum lives in Prisma and is mirrored as a string union in `apps/web/src/auth/permissions.ts`. **Adding a new resource family = one tiny additive migration** plus updating the mirror + `PERMISSION_CATALOGUE`. The `hasPermission()` helper centralizes implication rules (e.g. `PHYSICAL_ASSET_MANAGE` implies `PHYSICAL_ASSET_READ`) and the "admin = all" shortcut. We deliberately kept the catalogue flat rather than `{ resource, level }` rows because (a) task-style perms (`ASSIGN`, `READ_OWN` vs `READ_ALL`) don't fit a clean Read/Manage ladder, and (b) `Permission[]` is fully typed end-to-end with no join.

### UI language: French (Quebec)
All user-facing strings in French. Translation source lives in `apps/web/src/lib/labels.ts` (`ASSET_TYPE_LABEL`, `OWNER_TYPE_LABEL`, `SECTOR_LABEL`, `CAMERA_USAGE_LABEL`, `PERMISSION_CATALOGUE`) plus French-CA currency/date formatters (`formatPrice`, `formatDate`).

### Brand palette: Abritek royal purple (NOT navy/blue)
Defined in `apps/web/src/styles/tokens.css`. Two-tone:
- `--color-primary: #6B0F8B` (royal purple — buttons, badges, links, focus rings)
- `--color-header-bg: #1A0824` (near-black eggplant — only for `.app-header`)
- `--color-accent: #8B14A4` (bright magenta-purple — header stripe + admin badge)

When adding new surfaces, preserve the dark-nav + bright-accent + royal-purple-CTA composition. Don't hardcode hex — always go through tokens.

## Conventions

### Backend
- Controllers stay thin; all business logic in services.
- DTOs use `class-validator`. `ValidationPipe` is global with `{ transform: true, whitelist: true, forbidNonWhitelisted: true }`.
- IDs are UUID v4 (`@default(uuid())`).
- Prisma error `P2002` (unique violation) is translated to `ConflictException`.
- Date columns use `@db.Date` (calendar date, no time).
- **Every endpoint is JWT-protected by default** (global `JwtAuthGuard`). Opt out with `@Public()` (used only on `/api/health`).
- Gate endpoints with `@RequirePermission(Permission.X)` on the handler. Admin-only controllers use `@UseGuards(AdminGuard)` at the class level (see `UsersController`).
- Access the current user via the `@CurrentUser()` param decorator.

### Frontend
- **Build typed enum dropdowns with the local `<Combobox<T>>`** — searchable, keyboard-navigable, HTML5-required-compatible. Don't reach for `react-select` or similar libraries.
- **Build date inputs with `<DateInput>`** — wraps `input[type=date]` and calls `showPicker()` on full-input click (not just the calendar icon).
- Reusable enum option arrays live in `lib/labels.ts` (`TYPE_OPTIONS`, `OWNER_TYPE_OPTIONS`, `SECTOR_OPTIONS`, `CAMERA_USAGE_OPTIONS`, `PERMISSION_CATALOGUE`) — shared across pages.
- Gate UI elements with `useAuth().hasPermission('X')`. Gate whole routes with `<RequirePermission permission="X">` / `<RequireAdmin>` from `auth/RouteGuards.tsx`.
- Component class names follow BEM-lite (`.combo__list`, `.app-header__nav`). Tokens drive all colors/spacing.
- No CSS-in-JS, no Tailwind. Plain CSS files imported once via `index.css`.

### Adding a new permission
1. Add the value to the Prisma `Permission` enum + run `db:migrate` (additive, fast).
2. Add the value to `PERMISSIONS` in `apps/web/src/auth/permissions.ts`.
3. Add an implication entry in the `IMPLIES` map on **both** sides if it implies anything (e.g. `MANAGE` → `[READ]`).
4. Add it to `PERMISSION_CATALOGUE` in `apps/web/src/lib/labels.ts` so the admin UI shows a checkbox.
5. Gate the relevant endpoints with `@RequirePermission(Permission.X)` and the UI with `useAuth().hasPermission('X')`.

## Microsoft Entra ID setup (one-time, per environment)

Go to https://entra.microsoft.com → **Identity** → **Applications** → **App registrations** → **New registration**.

- Name: `Toast`. Single tenant. SPA redirect URI: `http://localhost:5173` (add prod URL too).
- Copy **Application (client) ID** → `AZURE_CLIENT_ID` / `VITE_AZURE_CLIENT_ID` and **Directory (tenant) ID** → `AZURE_TENANT_ID` / `VITE_AZURE_TENANT_ID`.
- **Expose an API** tab → set Application ID URI to `api://<client-id>` → add scope `access_as_user` (admins and users can consent). Note: this URI is used by MSAL for the *scope string* (`api://<client-id>/access_as_user`), but the v2 access token's `aud` claim is the **bare client-ID GUID**, which is what `AZURE_API_AUDIENCE` must be set to.
- **API permissions** tab → `Microsoft Graph` → `User.Read` (delegated) → Grant admin consent.
- **Manifest** tab → set `"accessTokenAcceptedVersion": 2` (forces v2.0 JWTs that the backend strategy validates against `https://login.microsoftonline.com/<tenant>/v2.0`).
- Set `BOOTSTRAP_ADMIN_EMAILS` in `apps/api/.env` to your email so you can log in the first time and start admitting other users from `/admin/users`.

## Gotchas

### Don't combine `deleteOutDir: true` with `incremental: true`
This was a real bug we hit. `nest-cli.json`'s `deleteOutDir` wipes `dist/`; tsc's `.tsbuildinfo` then reports "up to date" and skips emission, leaving `dist/main.js` missing and the API failing to start with `MODULE_NOT_FOUND`. `nest-cli.json` is intentionally minimal now — do not re-enable `deleteOutDir` without also moving `tsBuildInfoFile` into `dist/` or disabling `incremental` in `tsconfig.json`.

### `showPicker()` throws on disabled/readonly inputs
`DateInput` guards `el.disabled || el.readOnly` and try/catches `SecurityError`. If you reuse the pattern, do the same.

### React 19 + react-router-dom 7
Use `createBrowserRouter` + `<RouterProvider>` (not the legacy `<BrowserRouter>` JSX). All routes live in `apps/web/src/App.tsx`.

### MSAL v5 dropped some config options
`@azure/msal-browser` v5 removed `navigateToLoginRequestUrl` and `storeAuthStateInCookie` from `Configuration` — the TS build will fail if you copy old samples. Also: v5 requires React `^19.2.1` peer (`@azure/msal-react` v4 and below cap at React 18). Always pin the v5 lines together.

### MSAL must be `await instance.initialize()`-ed before render
We call `msalInstance.initialize()` in `apps/web/src/main.tsx` before `createRoot().render()`. If you swap to lazy initialization, `acquireTokenSilent` and account lookups will throw "MSAL not initialized" intermittently.

### We use redirect flow, not popup — don't switch back without reading this
`loginPopup` looks tempting (no full-page navigation) but is fragile in our setup:
- `login.microsoftonline.com` serves `Cross-Origin-Opener-Policy: same-origin`, which severs `window.opener` after the popup transits Microsoft. The returning popup is orphaned — it can't postMessage the parent, and our React app remounts inside the orphan trying to do its own MSAL work.
- Symptoms we saw: `block_nested_popups` in the parent, then once that was fixed, the popup just sat forever on `/#code=…`.

Redirect flow (`loginRedirect`, `handleRedirectPromise` in `main.tsx`, `acquireTokenRedirect` as the interactive fallback) sidesteps the whole problem at the cost of a single page reload during sign-in.

### Email is the stable admin handle, `azureOid` is set on first login
`User.email` is unique and immutable. `azureOid` is nullable and populated when the user first logs in (the row may exist as a pure allowlist before that). Don't try to update `email` from the JWT — it would collide with other rows and break the "admit by email then user logs in" flow.

### Prisma with sparse schemas
`prisma generate` works fine even with very few models, ignore the "no models" style warnings if you see them.

## Commands

```bash
# First-time setup
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# Fill in the Azure tenant + client IDs in both .env files
npm install
npm run db:up
npm run db:migrate -w apps/api

# Daily
npm run dev                    # API :3000 + web :5173 (concurrent)
npm run dev:api                # API only
npm run dev:web                # web only
npm run build                  # both apps
npm run db:up / db:down        # Postgres container lifecycle
npm run db:studio              # Prisma Studio
```

## API surface

```
GET    /api/health                  → @Public()
GET    /api/auth/me                 → returns the current AuthUser (any authenticated user)
GET    /api/users                   → admin only
POST   /api/users                   → admin only (admit by email)
PATCH  /api/users/:id               → admin only (isAdmin, displayName, permissions)
DELETE /api/users/:id               → admin only
GET    /api/assets?type=&active=&ownerType=&sector=&search=&page=&pageSize=  → PHYSICAL_ASSET_READ
GET    /api/assets/:id              → PHYSICAL_ASSET_READ
GET    /api/assets/:id/history      → PHYSICAL_ASSET_READ (newest-first, actor joined in)
POST   /api/assets                  → PHYSICAL_ASSET_MANAGE
PATCH  /api/assets/:id              → PHYSICAL_ASSET_MANAGE
DELETE /api/assets/:id              → PHYSICAL_ASSET_MANAGE (soft delete; sets active=false)
POST   /api/assets/:id/reactivate   → PHYSICAL_ASSET_MANAGE (sets active=true)
```

`search` matches `identifier`, `brand`, `model`, `serialNumber`, `label`, `ownerEmployee` (case-insensitive contains).

## Known TODO / roadmap

- **Employee model + FK** from `PhysicalAsset.ownerEmployee` (currently a free-text string)
- Additional entity types beyond `PhysicalAsset` (the original PDF spec called this "the first bite") — `SOFTWARE_ASSET_READ`/`_MANAGE` will land in the `Permission` enum, and each new resource will follow the `AssetHistory` pattern for its own audit trail
- Task assignment module (`TASK_READ_OWN`, `TASK_READ_ALL`, `TASK_ASSIGN`, `TASK_MANAGE`) — the implication helper is already shaped for this
- Dashboards & graphs (the reason Prisma was chosen over TypeORM — `$queryRaw` boundary for window functions); future `DASHBOARD_*_VIEW` perms
