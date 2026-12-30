# Toast — IT Asset Management

Internal asset management for a Quebec-based manufacturing company (Abritek context). Built for IT first, now shared with other teams (mechanics…): each asset belongs to a team, and team settings adapt the behaviour. **All user-facing copy is in French**; code identifiers and field names stay in English.

## Stack

- **Monorepo:** npm workspaces (NOT pnpm, NOT yarn): `packages/*` + `apps/*`, packages named `@abritek/toast-*`. Node 24 (`.nvmrc`), TypeScript 6 at the root, exact versions (`save-exact=true`)
- **Backend:** NestJS 11 + Prisma 6 + PostgreSQL 16 (+ `@nestjs/schedule` for the nightly licence-renewal job)
- **Frontend:** React 19 + Vite 6 + react-router-dom 7
- **Auth:** Microsoft Entra ID (Azure AD) — `@azure/msal-browser` + `@azure/msal-react` on the SPA, `passport-jwt` + `jwks-rsa` on the API
- **Quality:** oxlint (type-aware) + Prettier, Jest (API), Vitest (web), GitHub Actions on every PR
- **Local Postgres** via root `docker-compose.yml` (`npm run dev` starts it automatically)

## Definition of done

```bash
npm run typecheck && npm run lint && npm test
npm run test:e2e -w @abritek/toast-api   # when the API changed; in-memory Postgres (PGlite), no Docker
```

## Layout

```
apps/toast-api/            NestJS API
  prisma/                  schema.prisma (single source of truth for the DB), migrations, demo seed
  src/
    main.ts, app.setup.ts  configureApp(): /api prefix, ValidationPipe, error filter, CORS (shared with the e2e tests)
    <module>/              One folder per business capability, see "API architecture"
      auth/                JwtStrategy (Azure JWKS), global JwtAuthGuard + PermissionsGuard, /auth/me
      users/               UsersService.findOrAdmit (bootstrap + block-unknown), admin CRUD endpoints
      teams/               Team CRUD + settings (admin; a team's manager edits its members), list open to any authenticated user
      asset-types/         AssetType CRUD + AssetTypeFieldDef (custom fields) + AssetTypeTaskTemplate
      assets/              PhysicalAsset (CRUD + soft delete + reactivate + history + diff + CSV)
      asset-tasks/         AssetTask + cross-asset list for the Tâches page + TaskNote (notes with media);
                           task-access.ts = every row-level task right (permissions + team);
                           follow-up.service.ts = the « Suivi rapide » e-mail
      mail/                MailSender port + Microsoft Graph adapter (client credentials), never throws
      attachments/         FileStorage port + local-disk adapter, AssetAttachment endpoints (physical and software)
      software/            SoftwareAsset, SoftwareInstallation, SoftwareAssetHistory, CSV, renewal cron
      dashboard/           GET /api/dashboard — one aggregated payload, sections gated per permission
    shared/                Shared kernel: PrismaService, health check, DomainError + filter, recurrence and
                           date-only math, checklist rules, @Public / @RequirePermission / @CurrentUser, AdminGuard
  test/                    Mirrors src/; *.test.ts (unit), *.e2e-test.ts
apps/toast-web/            React frontend
  src/
    app/                   App (providers + routes), AppShell, index.css, styles/ (tokens → global → components)
    features/<name>/       Pages, cards and contexts of one feature, public index.ts: auth, dashboard, assets,
                           software, tasks, attachments, asset-types, teams, users
    shared/                api/api.ts (typed fetch + blob download), labels.ts (enum → French, formatters,
                           PERMISSION_CATALOGUE), hooks.ts, ui/ (Combobox, DateInput, Field, Badge, Charts,
                           AuthMedia, toast and confirm contexts)
  test/                    Mirrors src/
packages/toast-shared/     HTTP contracts (`*.contract.ts`) and permission rules, used by both apps
adr/                       Architecture decisions
```

## API architecture

Every folder in `apps/toast-api/src/` is a Nest module named after a business capability, except `shared/`. Inside a module:

```
ui ──────────────► application ──► domain
infrastructure ──┘
```

- `domain/`: pure TypeScript, no Nest, no Prisma. Broken rules throw `InvariantViolationError` with the French message; `DomainExceptionFilter` turns it into a 400.
- `application/`: services and ports. A port is an interface plus a symbol of the same name used as the DI token (see `FileStorage`).
- `ui/http/`: controllers and request classes (`create-thing.body.ts`, `list-things.query.ts`), each `implements` its contract from `@abritek/toast-shared`. `ui/scheduling/`: cron jobs.
- `infrastructure/`: adapters, named `<subject>.<technology>.<kind>.ts`.
- `<module>.module.ts` wires it. `index.ts` is the only file other modules may import.

oxlint enforces these rules (`oxlint.config.ts`). One exception for now: `application/` may use Nest decorators, Nest HTTP exceptions and Prisma directly (`adr/0001-monorepo-structure.md`).

On the web, `shared/` never imports a feature and features import each other through `@/features/<name>` only.

## Domain model

- **`AssetType`** — admin-managed table (replaced a former Prisma enum). `key` is the stable internal identifier (e.g. `MONITOR`), auto-generated from the label on create and preserved across label edits. `order` drives dropdown ordering. Deleting a type that still has assets returns a 409 with a French message.
- **`AssetTypeFieldDef`** — a custom field on a type: `key`, `label`, `kind` (`TEXT | NUMBER | BOOLEAN | SELECT`), `required`, `options` (JSON `[{value,label}]`, only meaningful for `SELECT`), `order`. Unique per `(assetTypeId, key)`.
- **`AssetTypeTaskTemplate`** — a suggested maintenance task on a type: `name`, `description`, optional `teamId`, optional structured recurrence (`recurrenceInterval` + `recurrenceUnit` in `DAY | WEEK | MONTH | YEAR`; both null = one-off), `checklist String[]` (ordered action labels). Unique per `(assetTypeId, name)`.
- **`PhysicalAsset`** — built-in columns (`identifier` unique, `typeId` FK, `teamId` FK, `brand`, `model`, `purchaseDate`, `supplier`, `priceCents`, `active`, owner fields, `warrantyEndDate`, `prextraInvoice`, `serialNumber`, `label`) plus `customFields Json` holding the type-specific values keyed by field-def `key`. `createdById` nullable FK to `User`.
- **`AssetTask`** — a task on one asset, either activated from a template (`templateId`, SetNull on template delete) or ad hoc. Carries its own copy of `name`/`description`/`teamId`/recurrence/checklist so template edits don't rewrite history. `status` is `SCHEDULED | DONE | CANCELLED`; soft-deleted via `active`. `dueDate` (`@db.Date`, nullable) is the next deadline, `lastDoneAt` the last completion timestamp. `assigneeId` is a nullable FK to `User` (SetNull) — the person accountable, independent from `teamId`.
- **`TaskChecklistItem`** — one action to tick off on an `AssetTask` (Cascade): `label`, `order`, `doneAt` (null = not done), `doneById` (SetNull). The ticks describe the current occurrence only.
- **`TaskNote`** — an execution note on an `AssetTask` (Cascade): `authorId` (SetNull), optional `body`, and `TaskNoteAttachment[]` (file metadata, `storageKey` under `UPLOADS_DIR/tasks/<taskId>/`). Kind (photo / mémo vocal / fichier) is derived from `mimeType` on the client, not stored. Hard-deleted with its files; audited.
- **`AssetAttachment`** — file metadata (`fileName`, `mimeType`, `sizeBytes`, `storageKey` unique, `uploadedById` SetNull) hanging off **exactly one** of `assetId` (PhysicalAsset, files under `<assetId>/`) or `softwareAssetId` (SoftwareAsset, files under `software/<id>/`). The XOR is enforced by the service, not the DB. Hard-deleted together with the file; audited in the owner's history table.
- **`SoftwareAsset`** — one row per licence contract (buying the same product twice = two rows): `name`, `publisher`, `version?`, `teamId` FK, `category` (`SoftwareCategory` enum), `licenseType` (`PERPETUAL | SUBSCRIPTION | OEM | FREE | TRIAL`), `seats?` (null = unlimited / site), `licenseKey?`, `purchaseDate?`, `expiryDate?` (renewal / end of support), **`renewalInterval` + `renewalUnit`** (contract term, reuses `RecurrenceUnit`; both or neither) and **`autoRenew`** (vendor renews by itself), `priceCents` + `billingPeriod` (`ONE_TIME | MONTHLY | YEARLY`), `supplier?`, `prextraInvoice?`, optional discriminated owner (same `ownerType` / `ownerEmployee` / `ownerSector` trio as PhysicalAsset but nullable — most software belongs to the company), `notes?`, `active`, `createdById`. Every read carries `_count.installations` (= seats in use).
- **`SoftwareInstallation`** — a **seat attribution**: `assigneeName?` (free text, like `ownerEmployee`) and/or `physicalAssetId?`; at least one is set (service rule). Optional seat-level `purchaseDate`, `priceCents`, `licenseKey` for licences bought seat by seat over time (null = inherits the licence value; the price is **additive** to the licence `priceCents`, per the licence `billingPeriod`). Every licence read carries `seatCostCents` (sum of seat prices, one `groupBy` merged in). Cloud subscriptions are per person, OS/device-bound licences per device. `(softwareAssetId, physicalAssetId)` unique (Postgres lets several NULL devices through), and the service refuses the same person twice on a licence when no device distinguishes them. The table name predates the person dimension — read "installation" as "attribution".
- **`SoftwareAssetHistory`** — same shape and rules as `AssetHistory`, own action enum (`CREATED | UPDATED | DEACTIVATED | REACTIVATED | INSTALLATION_ADDED | INSTALLATION_REMOVED | ATTACHMENT_ADDED | ATTACHMENT_REMOVED`).
- **`Team`** — a department using Toast; owns assets and tasks. `name` unique, plus settings: `managerId` (FK `User`, SetNull), `members` (many-to-many with `User`), `memberSelfAssign`, `showAssetInCalendar`, `defaultOwnerType?`. Deleting a team referenced by assets, templates or tasks returns a 409 (`onDelete: Restrict`, translated from `P2003`). The API returns members as `memberIds` only (`GET /teams` is open to everyone).
- **`AssetHistory`** — audit row per event on an asset (see below). `taskId` + `notes` are populated for `TASK_*` actions only. `changes` also carries small diffs on task/attachment events: `{ dueDate }` on `TASK_SCHEDULED`/`TASK_DONE`, `{ assignee }` (display names, not ids) on `TASK_ASSIGNED`, `{ followUp }` (manager's name, with « (courriel non envoyé) » when it failed) on `TASK_DONE`, `{ fileName }` on `ATTACHMENT_*`, `{ attachments: "2 photos, 1 mémo vocal" }` on `TASK_NOTE_ADDED` (whose `notes` holds the note text).
- **`User`** — `email` unique, `azureOid` nullable, `isAdmin`, `permissions Permission[]`.

## Key decisions

### ORM: Prisma (not TypeORM, not Drizzle)

Picked for end-to-end type safety on filterable queries (the bulk of dashboards and list views). Raw SQL via `$queryRaw` is the explicit escape hatch for graphs/analytics where window functions or CTEs are needed.

### Soft delete only

"Delete" = `active = false`, for both assets and tasks. There is no hard-delete endpoint for either. Reactivate assets via `POST /api/assets/:id/reactivate`. The asset list endpoint accepts `?active=true|false` (omit → all). Asset types, field defs, task templates, teams, users and attachments **are** hard-deleted (admin config or raw files, not operational data), with FK `Restrict` guarding anything still in use and an `AssetHistory` row recording attachment removals.

### Money as Int cents

`priceCents: Int` in the schema. Form converts on submit (`priceInput` string → `priceCents`). Avoids `Decimal` JSON serialization pain.

### Type-specific fields = admin-defined field defs + a `customFields` JSON column

Earlier versions had hardcoded nullable columns per type (`monitorTouch`, `phoneFactory`, …). That was replaced by `AssetTypeFieldDef` rows so admins can add a type or a field without a migration. On every create/update, `assets.service.ts` loads the field defs of the asset's current `typeId`, **drops keys that have no def** (so changing type cleans up stale values, never throws), coerces each value to its `kind`, validates `SELECT` values against `options`, and rejects missing `required` fields with a French 400. The form renders custom inputs from the defs (`<Combobox>` for `SELECT`).

### Owner is discriminated, not free-form

`ownerType` enum + `ownerEmployee` (text) **xor** `ownerSector` (enum). Service validates the pairing. **Employee is intentionally still free text** — the original spec says it'll be sourced from an employee list later; that's a planned migration to a FK.

### Asset history: per-event diff, transactional, actor-attributed

Every change writes a row to `AssetHistory` `{ assetId, actorId (nullable, SetNull), action, changes Json, taskId?, notes?, createdAt }` in the **same `prisma.$transaction`** as the mutation — we never want a write that drifts from its audit row. `action` is `CREATED | UPDATED | DEACTIVATED | REACTIVATED | TASK_SCHEDULED | TASK_DONE | TASK_CANCELLED | TASK_ASSIGNED | ATTACHMENT_ADDED | ATTACHMENT_REMOVED | TASK_NOTE_ADDED | TASK_NOTE_REMOVED`. `changes` is `{}` for everything except `UPDATED`, where it stores a **diff** (`{ fieldName: { from, to } }`) computed against the existing row over the `DIFF_FIELDS` whitelist in `assets.service.ts` **plus every key of `customFields`** (union of before/after keys). Diff > snapshot: smaller, makes the UI trivial ("Prix : 100,00 $ → 120,00 $"), and the `UPDATED` row is skipped entirely when nothing changed. The active flag is not in the diff — flips have their own dedicated actions. Legacy assets created before this feature have no `CREATED` row; the history panel falls back to a synthetic entry derived from `PhysicalAsset.createdAt`. Legacy `UPDATED` rows store the type change under `type` with the old enum string (e.g. `"MONITOR"`); `labels.ts` resolves both `typeId` (UUID) and `type` (key) to the current label.

**When adding a built-in PhysicalAsset column, update both `DIFF_FIELDS` (backend) and `ASSET_FIELD_LABEL` (web `shared/labels.ts`).** Custom fields need nothing — they're diffed by key and labelled from their field def.

### Tasks: template → activation → transitions, all audited

Templates live on the type and are only _suggestions_. On the asset form, `AssetTasksCard` shows the type's templates; activating one calls `POST /api/assets/:id/tasks` with `templateId`, which copies the template's name/description/team/recurrence onto a new `AssetTask` (any field in the DTO overrides the template). Ad-hoc tasks omit `templateId` and must supply `name`. Status changes go through `POST /api/asset-tasks/:id/transition` `{ status, notes?, dueDate? }`, which writes the matching `TASK_*` history row in the same transaction. A deactivated task (`DELETE /api/asset-tasks/:id`) can no longer be transitioned.

### Recurrence → due dates: floating schedule, re-armed on DONE

Date-only math lives in `shared/domain/recurrence.ts` (`todayUtc`, `toDateOnly`, `addRecurrence`) and is done in **UTC** because `@db.Date` round-trips through Prisma as UTC-midnight Dates; month/year steps clamp to the last day of the month (Jan 31 + 1 month = Feb 28). Rules, all in `asset-tasks.service.ts`:

- **Create**: explicit `dueDate` wins; otherwise a recurring task is first due `today + 1 period`, a one-off has no deadline.
- **DONE on a recurring task**: `lastDoneAt = now`, `dueDate = today + 1 period` (or the explicit `dueDate`), and `status` **stays `SCHEDULED`** — the task is re-armed. The history row is still `TASK_DONE`, with `changes.dueDate` showing the move. We chose completion-based ("floating") scheduling over fixed anniversaries so a late execution doesn't produce a catch-up pile.
- **DONE on a one-off**: `status = DONE`, `lastDoneAt = now`.
- **SCHEDULED** with `dueDate` re-plans; **CANCELLED** leaves the deadline alone.
- "Overdue" is **computed, never stored**: `status = SCHEDULED && dueDate < today` (`?overdue=true` on the list, `dueState()` in `labels.ts` on the client). Nothing runs on a schedule server-side; there are no reminders yet.

### Task assignment: to a person, scoped by four permissions

`AssetTask.assigneeId` → `User`. `PATCH /api/asset-tasks/:id/assign { assigneeId | null }` writes a `TASK_ASSIGNED` history row whose `changes.assignee` holds **display names** (from/to) so the timeline renders without a user lookup that non-admins can't do. The permission ladder is `TASK_MANAGE → TASK_ASSIGN → TASK_READ_ALL → TASK_READ_OWN` (transitive — `expandPermissions` walks the graph), and the asset permissions imply it (`PHYSICAL_ASSET_MANAGE → TASK_MANAGE`, `PHYSICAL_ASSET_READ → TASK_READ_ALL`) so existing asset users lost nothing. Enforcement is in the service, through `TaskAccess` (see Teams below for the team-based rights that come on top): without `TASK_READ_ALL` the list is scoped to `assigneeId = me`; without `TASK_ASSIGN` you can only transition or read the history of tasks assigned to you (403 otherwise). `GET /api/asset-tasks/assignees` (`TASK_ASSIGN`) is the non-admin user list for the assign dropdowns. A technician with only `TASK_READ_OWN` lands on `/tasks` (the index route redirects there when `PHYSICAL_ASSET_READ` is missing) and sees no asset links.

### Teams: assets belong to one, settings adapt the behaviour

`PhysicalAsset.teamId` and `SoftwareAsset.teamId` are nullable in the DB but **required by the API on create** and can't be cleared on update; null only exists on rows that predate the column (the migration links those to the « TI » team, `?withoutTeam=true` finds any leftover). Changes are audited like any other field (`teamId` in both `DIFF_FIELDS`; the panels resolve the id to a name).

**A task's team is `task.teamId ?? asset.teamId`** — `taskTeamId()` on both sides, `whereTaskTeam()` in queries. Never filter, group or check rights on `task.teamId` alone.

Settings, edited by admins on `/admin/teams/:id`:

- **Gestionnaire** (`managerId`): a member by default (never repeated in `members`, shown first in the list). Fully manages the team's tasks without any task permission, adds and removes its members, and receives the « Suivi rapide » e-mails (next section). The other settings stay with admins, and so does admitting new people to Toast. Gives no access to assets.
- **Membres** (`members`) + **Gestion des tâches pour tout le monde** (`memberSelfAssign`): when ticked, members see the team's tasks, take the unassigned ones for themselves (« M'assigner » / « Me retirer ») and execute unassigned or own tasks, without any task permission. "Tout le monde" means everyone _in the team_, not every Toast user. A colleague's assigned task stays theirs, and creating, editing, removing or assigning to someone else still takes the permissions or being the manager. Unticked, membership only pre-selects the team on new assets.
- **Nom de l'actif dans le calendrier** (`showAssetInCalendar`): chips read « Compresseur 2 · Changer l'huile » (asset `label`, else `identifier`).
- **Type de propriétaire par défaut** (`defaultOwnerType`): pre-selected on the _new physical asset_ form when the team is picked, until the user touches the owner fields. Not applied to software, whose owner is optional.

Because these rights depend on the row, the `asset-tasks` routes carry **no `@RequirePermission`**: `TaskAccess` (`asset-tasks/application/task-access.ts`) is loaded in the service on every call, and `useTaskAccess()` mirrors it on the web. A new task endpoint must do the same check. Tasks are created and removed from the asset sheet, so doing that in the UI still needs `PHYSICAL_ASSET_READ`.

### Suivi rapide: an e-mail to the manager when a task is done

« Suivi rapide » is a checkbox next to « Effectuée » (calendar, table, asset sheet), shown only when the task's team has a manager. It sends `followUp: true` with the `DONE` transition. `FollowUpService.prepare` builds the message **before** the write (a team without a manager is a 400 with nothing saved): who, task, asset, comment, and the execution notes added since the previous execution. The mail goes out **after** the commit, so a mail failure never loses an execution; the response carries `followUp: SENT | FAILED | NOT_CONFIGURED`, the UI shows a warning for the last two, and the history row says so. `Reply-To` is the person who did the task.

`MicrosoftGraphMailSender` (behind the `MailSender` port of `mail/`) calls Microsoft Graph `sendMail` with the same app registration as the sign-in, through two env vars, `AZURE_CLIENT_SECRET` and `MAIL_SENDER` (setup under Microsoft Entra ID below). Graph rather than SMTP because Microsoft is retiring password-based SMTP in Exchange Online. There is no queue or retry.

### Task checklists: labels on the template, tickable rows on the task

A checklist is written as **an ordered list of labels everywhere it is edited** (template, task creation, `PATCH /asset-tasks/:id { checklist }`), one action per line in the UI. Only the task side has rows, because that is where who/when matters.

- **Copy, not reference**: activating a template copies its list; editing the template later doesn't touch active tasks. `TaskChecklistEditor` offers « Reprendre la liste du modèle » when a task has none.
- **Editing a task's list** replaces it whole; an action whose label is unchanged keeps its tick (`checklistRewrite`). Refused on a `DONE` task.
- **DONE requires every action ticked** — enforced in `transition` (French 400) and mirrored by `checklistBlocker` (web), which disables « Effectuée ». Nobody bypasses it: whoever holds `TASK_MANAGE` edits the list instead.
- **Ticks are cleared** when a new occurrence starts: recurring task re-armed on DONE, or a DONE task planned again. A plain re-plan keeps them.
- **Audit**: ticks are not written to `AssetHistory` one by one (the item shows who and when); the `TASK_DONE` row stores the completed list in `changes.checklist`.
- Rights to tick are those of a transition (`TaskAccess.canAct`, team rights included). `TaskChecklist` is mounted on the asset's task card, the calendar day panel and the table view (tasks without a deadline only appear there).

### Files: one local-disk store, two consumers, blob storage later

`LocalDiskFileStorage` (`attachments/infrastructure/file.local-disk.storage.ts`, injected through the `FileStorage` port exported by `attachments/index.ts`) is the only code that touches disk: `validate` (size ≤ `MAX_UPLOAD_MB`, default 20; MIME allow-list covering PDF, images incl. HEIC, audio/video containers that `MediaRecorder` and phones produce, Word, Excel, text, Outlook; the `;codecs=…` suffix is stripped before comparison), `save(file, subdir)` → `<subdir>/<uuid>.<ext>` under `UPLOADS_DIR` (default `./uploads`, relative to `apps/toast-api`; git-ignored), `open`, `remove`, with an escape check on every resolved path and file names kept for display minus path segments and control chars. Both consumers follow the same choreography: **write bytes first**, then DB row(s) + history row in one transaction, and remove the orphan files if the transaction fails; deletion is row + history transactionally, then best-effort `rm`.

- `AttachmentsService` → `AssetAttachment`, parameterized by an `AttachmentOwner` (`{ kind: 'physical' | 'software', id }`): files under `<assetId>/` or `software/<id>/`, audit row in `AssetHistory` or `SoftwareAssetHistory`. Two thin controllers (`assets/:id/attachments`, `software-assets/:id/attachments`) differ only in route and permission. The web `AssetAttachmentsCard` takes a `basePath` (`attachmentsPath(kind, id)`), so it's the same component on both forms.
- `TaskNotesService` → `TaskNote` + `TaskNoteAttachment[]` under `tasks/<taskId>/`, optional `body` text + up to 10 `files` via `FilesInterceptor`; every file is validated before any is written so a bad third file can't leave two orphans.
  Uploads are `multipart/form-data` with memory storage (the service decides the path, not multer). Downloads stream through the API with a `Bearer` token — the SPA fetches a Blob and either triggers an anchor click (`downloadFile`), opens a tab (`openFile`) or feeds an `<img>/<audio>/<video>` through an object URL (`fetchObjectUrl` + `AuthMedia`), so there's no cookie or signed URL. Swapping to Azure Blob later means writing one more `FileStorage` adapter.

### Task execution notes: text, photos, voice memos

A technician on site logs what they saw or did against the task, independently of the status transitions (several notes, then "Effectuée"). `TaskNotesPanel` is mounted in two places: the task card on the asset form and the calendar day panel of the Tâches page (it opens by default there when the task already has notes). The composer has a textarea, a **📷 Photo** button (`<input type=file accept="image/*" capture="environment">`, so phones open the camera), a **🎙 Mémo vocal** button (browser `MediaRecorder`, picks the first supported container among webm/opus → webm → mp4 → ogg, shows a live timer, produces a `memo-<timestamp>.<ext>` File) and a generic file picker; pending files are previewed and removable before one multipart POST. Rights mirror the task's: `TASK_ASSIGN` or the assignee may add, `TASK_READ_ALL` or the assignee may read, the author, `TASK_MANAGE` or the team's manager may delete. Every task read carries `_count.notes` for the toggle label. Known limits: no in-browser HEIC preview (Safari photos still download fine), no transcription of memos, and the audio container differs per browser (webm from Chrome/Firefox, m4a from Safari) — all play back natively in modern browsers.

### Software assets: second resource family, same patterns

`software/` is a deliberate copy of the PhysicalAsset conventions rather than a generic "asset" abstraction: own table, own history table, own `DIFF_FIELDS` whitelist (mirror in `SOFTWARE_FIELD_LABEL`, web), own CSV, own `SOFTWARE_ASSET_READ` / `_MANAGE` pair (MANAGE implies READ). Differences that are intentional:

- **Category and licence type are Prisma enums**, not admin-managed tables like `AssetType`. The list is short and stable; adding one is an `ALTER TYPE … ADD VALUE` migration plus the label maps in `labels.ts` and `software/application/software-labels.ts`.
- **Seats are capped in the service**: `addInstallation` returns 409 when `_count.installations >= seats`, on a duplicate `(software, device)` pair, and on the same person twice without a device. Over-allocation can still exist (seats lowered after the fact) and is flagged in the UI (`formatSeats().over`), never silently fixed.
- **Renewal term vs billing**: `renewalInterval/Unit` is how long the contract runs (1 year, 3 years); `billingPeriod` is how it is invoiced. `POST /software-assets/:id/renew` advances `expiryDate` by one term — from the current expiry when it is still ahead, from today when it is already past (a late renewal restarts the clock instead of leaving a term-long "expired" gap) — and writes a `RENEWED` history row with the date diff. It refuses (400) without a term: edit the date directly. `autoRenew` only changes how the date is _presented_: `ExpiryBadge` shows a neutral « Renouv. auto » instead of the orange/red warning, and the dashboard's "Licences à renouveler" tile counts `manualExpiring` (auto-renewing ones still appear in the list because someone still pays). **Auto-renewing licences are rolled forward by a job**: `RenewalCron` (`@nestjs/schedule`, `ScheduleModule.forRoot()` in `SharedModule`) calls `SoftwareService.rollAutoRenewals()` at 03:10 America/Toronto and once at application bootstrap (so a server that was down over an expiry catches up). It only touches active licences with `autoRenew`, a term and `expiryDate < today`, advances until the date is in the future, and writes a `RENEWED` history row with `actorId = null` ("Système") and `changes.trigger = "Renouvellement automatique"`. Idempotent. Manual licences keep « Marquer renouvelée ».
- **Costs**: dashboard annual cost and the CSV « Coût des attributions » column include seat prices; the form header shows « Coût total = licence + postes » when seats carry prices. Seat edits (`PATCH …/installations/:id`) are audited as `UPDATED` on the licence with `seat.<field>` diff keys (labelled in `SOFTWARE_FIELD_LABEL`).
- **Expiry is computed, not stored**: `?expired=true` / `?expiringWithinDays=N` on the list, `expiryState()` on the client (30-day "bientôt" threshold vs 7 days for tasks).
- **Validation**: `expiryDate` can't precede `purchaseDate`; an owner type without its value is a French 400.
- **Reverse lookup** `GET /api/assets/:assetId/software` (PHYSICAL_ASSET_READ) feeds the read-only "Logiciels" tab on the physical asset; installations are _managed_ from the software side only.
- The licence key is shown as a password field with an "Afficher" toggle on edit, but it is plain text in the API and the CSV — anyone with `SOFTWARE_ASSET_READ` can see it. Encrypting at rest is a later decision.

### Dashboard: one endpoint, permission-shaped payload, hand-rolled charts

`GET /api/dashboard?months=12` returns `{ physical, software, tasks }`, each section `null` unless the caller holds the matching read permission, and the task section scoped by `TaskAccess` (`scope`: `all`, `team` = own + self-serve teams, `mine`) — the dashboard can never show more than the list pages. Everything is computed on request (counts, sums, groupBy; the month bucketing uses `$queryRaw` with `date_trunc`, which is exactly the "Prisma for queries, raw SQL for analytics" boundary the ORM choice anticipated). No caching: the inventory is plant-sized and the payload is a handful of queries; add a short TTL cache if it ever shows in `/api/dashboard` latency.

Charts are **plain HTML/SVG in `shared/ui/Charts.tsx`**, no charting library, following the dataviz method: one hue for magnitude (bars all the same colour), status hues only for state (overdue, over-allocation, expiry), marks ≤ 24 px with a 4 px rounded data-end, a hover tooltip on every mark, values in text colour never in the series colour, direct labels only on the extreme and the last point, and `aria-label`s on every mark so values stay reachable by keyboard and screen reader. The method also calls for a table view behind a toggle on every card; it was built and then removed at the owner's request (Dec 2026) — `DataTable` is still in `Charts.tsx` and `ChartCard` would just need its `table` prop back. The data accent is the brand magenta `--viz-accent: #8b14a4` — the main purple `#6b0f8b` is too dark for the chart lightness band, and `#8b14a4` was validated against the status red with the skill's palette validator (CVD ΔE 21, normal 21.7, ≥ 3:1 on white). There is no dark mode, so no dark palette was selected. KPI tiles and bars deep-link into the list pages (`/software?category=…`, `/software?expiry=expired|30|90`; the asset list also accepts `typeId`, `ownerType`, `sector`); the list pages read those params once on mount to seed their filters. The by-type, by-sector, seat-utilization and new-assets-per-month cards were built then removed at the owner's request (Dec 2026) — the data is still in the payload (`byType`, `bySector`, `seats`) and the `BarList`/`Meter` primitives remain, so they're a few lines to bring back. There is no filter row: the one time-based card (new assets per month) was removed with the others, so the page always requests `months=12` and the `createdPerMonth` series simply goes unused client-side; `ColumnChart` stays in `Charts.tsx` for when a trend comes back.

### CSV export: server-side, Excel fr-CA flavoured

`GET /api/assets/export.csv` (and `GET /api/software-assets/export.csv`) takes the same filters as the list (pagination ignored) and returns **UTF-8 with BOM, `;` delimiter, decimal comma, ISO dates, CRLF** — what Excel on a Quebec locale opens correctly by double-click. Custom fields become one column per field def (`<Type> — <Label>`) for the types present in the export. Sector and owner-type labels are duplicated in `shared/application/owner-labels.ts` — **keep in sync with `labels.ts`** when a sector changes. The route is declared before `GET :id` because `ParseUUIDPipe` would otherwise 400 on `export.csv`.

### Auth: Microsoft SSO, single tenant, SPA + access token to our API

The SPA acquires an access token for our custom API scope (`api://<client-id>/access_as_user`) via `@azure/msal-browser`, then calls `/api/auth/me`. The backend validates the JWT against Azure's JWKS (issuer + audience + signature), extracts `oid`/`email`/`name`, and runs `UsersService.findOrAdmit()`. **Unknown emails are blocked** at login with a 403 "Accès non autorisé" page — admins must add a User row by email first. **First admin** is bootstrapped from `BOOTSTRAP_ADMIN_EMAILS` (comma-separated env allowlist); the first matching login becomes admin even if no row exists. After that, admins promote each other from `/admin/users`.

We use **redirect flow** (`loginRedirect` + `handleRedirectPromise` in `main.tsx`), not popup. Popup flow was tried first and we hit the standard Microsoft+Chrome trap: `login.microsoftonline.com` serves `Cross-Origin-Opener-Policy: same-origin`, which severs `window.opener` when the popup transits Microsoft. The popup comes back to our origin orphaned, can't talk to the parent, our React app remounts inside the popup, the parent's polling times out, and the popup is stuck on `/#code=…`. Redirect flow avoids all of this. The one-page-reload UX cost is acceptable for an internal SSO app.

### RBAC: flat `Permission` enum + array column on User

`User.permissions Permission[]` (Postgres native array). The `Permission` enum lives in Prisma and is mirrored as a string union in `packages/toast-shared/src/permissions.ts`. Current values: `PHYSICAL_ASSET_READ`, `PHYSICAL_ASSET_MANAGE`, `ASSET_TYPE_MANAGE`, `TASK_READ_OWN`, `TASK_READ_ALL`, `TASK_ASSIGN`, `TASK_MANAGE`, `SOFTWARE_ASSET_READ`, `SOFTWARE_ASSET_MANAGE`. **Adding a new resource family = one tiny additive migration** plus updating the mirror + `PERMISSION_CATALOGUE`. The `hasPermission()` helper centralizes implication rules (transitive, see the `IMPLIES` map) for both apps and the "admin = all" shortcut. We deliberately kept the catalogue flat rather than `{ resource, level }` rows because (a) task-style perms (`ASSIGN`, `READ_OWN` vs `READ_ALL`) don't fit a clean Read/Manage ladder, and (b) `Permission[]` is fully typed end-to-end with no join.

Teams and users are **admin-only** (`AdminGuard`), not permission-gated — they're tenant configuration. One exception: a team's manager may change its `memberIds` (checked in `TeamsService.update`). Asset types are gated by `ASSET_TYPE_MANAGE` for writes, but _reading_ types, field defs and templates only needs `PHYSICAL_ASSET_READ` because the asset form, filters and history panel need them. Listing teams needs any authenticated user (dropdowns). Row-level rules that a flat permission can't express (own tasks) live in the service, not the guard.

### UI language: French (Quebec)

All user-facing strings in French, including backend error messages (they're shown verbatim in the UI) and `<html lang="fr-CA">` so screen readers and spell-checkers pick the right language. Translation source lives in `apps/toast-web/src/shared/labels.ts` (`OWNER_TYPE_LABEL`, `SECTOR_LABEL`, `ASSET_FIELD_KIND_LABEL`, `ASSET_HISTORY_ACTION_LABEL`, `ASSET_TASK_STATUS_LABEL`, `RECURRENCE_UNIT_*`, `DUE_STATE_LABEL`, `ASSET_FIELD_LABEL`, `PERMISSION_CATALOGUE`) plus French-CA formatters (`formatPrice`, `formatDate`, `formatTimestampDay`, `formatDateTime`, `formatRecurrence`, `formatBytes`, `formatAssetValue`, `assigneeLabel`). Asset type labels come from the DB (`typeOptions(types)`), not from a static map. The CSV export duplicates the sector/owner labels server-side in `shared/application/owner-labels.ts`.

### Brand palette: Abritek royal purple (NOT navy/blue)

Defined in `apps/toast-web/src/app/styles/tokens.css`. Two-tone:

- `--color-primary: #6B0F8B` (royal purple — buttons, badges, links, focus rings)
- `--color-header-bg: #1A0824` (near-black eggplant — only for `.app-header`)
- `--color-accent: #8B14A4` (bright magenta-purple — header stripe + admin badge)

When adding new surfaces, preserve the dark-nav + bright-accent + royal-purple-CTA composition. Don't hardcode hex — always go through tokens.

## Conventions

### Backend

- Controllers stay thin; all business logic in services.
- Request classes use `class-validator` and `implements` their contract. `ValidationPipe` is global with `{ transform: true, whitelist: true, forbidNonWhitelisted: true }`.
- IDs are UUID v4 (`@default(uuid())`); route params use `ParseUUIDPipe`.
- Prisma error `P2002` (unique violation) → `ConflictException`; `P2003` (FK restrict) → `ConflictException` with a French explanation of what still references the row.
- Date columns use `@db.Date` (calendar date, no time).
- **Every endpoint is JWT-protected by default** (global `JwtAuthGuard`). Opt out with `@Public()` (used only on `/api/health`).
- Gate endpoints with `@RequirePermission(Permission.X)` on the handler. Admin-only controllers use `@UseGuards(AdminGuard)` at the class or handler level (see `UsersController`, `TeamsController`).
- Access the current user via the `@CurrentUser()` param decorator; pass it to the service so history rows get an `actorId`.
- Any mutation that must be audited wraps the write **and** the `AssetHistory` insert in one `prisma.$transaction`.

### Frontend

- **Build typed enum dropdowns with the local `<Combobox<T>>`** — searchable, keyboard-navigable, HTML5-required-compatible. Don't reach for `react-select` or similar libraries.
- **Build date inputs with `<DateInput>`** — wraps `input[type=date]` and calls `showPicker()` on full-input click (not just the calendar icon).
- Reusable enum option arrays live in `shared/labels.ts` (`OWNER_TYPE_OPTIONS`, `SECTOR_OPTIONS`, `FIELD_KIND_OPTIONS`, `RECURRENCE_UNIT_OPTIONS`, `PERMISSION_CATALOGUE`) — shared across pages. Asset type options are built at runtime from `GET /api/asset-types` via `typeOptions()`.
- **Feedback**: every successful save, transition, assignment, upload or removal calls `useToast().success('…')` (French, past tense, names the thing: « Actif LAP-001 enregistré. »). Errors keep going to the page's `banner--error` (persistent, near the form) — toasts are for confirmations, not for things the user must act on. `<ToastViewport>` is mounted once in `AppShell`.
- **Destructive actions** go through `const confirm = useConfirm(); if (!(await confirm({ title, message?, confirmLabel? }))) return;` — never `window.confirm`. Title is the question, message says what is lost or what blocks the action; the cancel button gets focus and Escape cancels.
- **Forms**: wrap controls in `<Field label=…>` — it links the label to the single child control via `htmlFor` (native inputs, plus `Combobox`/`DateInput` which opt in with a static `acceptsFieldId = true`), and wires `hint`/`error` through `aria-describedby`. Readers who can open a sheet but not edit it get the whole form in `<fieldset disabled className="fieldset-plain">` with no submit button (asset and software forms).
- **Lists**: search inputs are local state passed through `useDebouncedValue` (300 ms) before touching the filters; rows are clickable (`table--clickable`, `onClick` → navigate) with `stopPropagation` on the actions cell; every page sets `usePageTitle('…')` so browser tabs read « Actifs physiques · Toast ».
- Gate UI elements with `useAuth().hasPermission('X')`. Gate whole routes with `<RequirePermission permission="X">` / `<RequireAdmin>` from `@/features/auth`. The nav in `AppShell` shows "Actifs physiques" for `PHYSICAL_ASSET_READ`, "Tâches" for `useTaskAccess().canEnter`, "Types d'actifs" for `ASSET_TYPE_MANAGE` and "Utilisateurs" for admins only, and "Équipes" for admins and team managers.
- App-wide reference lists (asset types, teams, assignable users) come from the `*-context.tsx` provider of their feature, mounted in `App.tsx`. `AssigneesProvider` only fetches when the user can assign at least some tasks (`TASK_ASSIGN` or a team's manager; the endpoint is gated); everyone else gets an empty list and the UI falls back to read-only labels.
- Authenticated file downloads go through `downloadFile` / `openFile` in `api.ts` (fetch → Blob → anchor click), never through a bare `<a href="/api/…">` — the API has no cookie session.
- Below 880 px the header collapses: tag and user block hide, a burger button toggles `.app-header__nav.is-open` (a dropdown panel that also carries the user name + Déconnexion) and the menu closes on route change. Desktop layout is untouched.
- The nav shows "Actifs logiciels" for `SOFTWARE_ASSET_READ`; the index route redirects to `/assets`, else `/software`, else `/tasks` depending on what the user can see.
- The Tâches page (`TasksPage.tsx`) has two views on one filter bar: **Calendrier** (default; Monday-first 6-week grid, fetches the visible range with `dueAfter`/`dueBefore`, day panel below) and **Tableau** (paged, with the due-date presets). Calendar chips are coloured by `dueState()` + status; CSS lives under `.calendar*` / `.cal-chip--*`.
- Component class names follow BEM-lite (`.combo__list`, `.app-header__nav`). Tokens drive all colors/spacing.
- No CSS-in-JS, no Tailwind. Plain CSS files imported once via `index.css`.

### Adding a new permission

1. Add the value to the Prisma `Permission` enum + run `db:migrate` (additive, fast).
2. Add the value to `PERMISSIONS` in `packages/toast-shared/src/permissions.ts`.
3. Add an implication entry in the `IMPLIES` map of the same file if it implies anything (e.g. `MANAGE` → `[READ]`).
4. Add it to `PERMISSION_CATALOGUE` in `apps/toast-web/src/shared/labels.ts` so the admin UI shows a checkbox.
5. Gate the relevant endpoints with `@RequirePermission(Permission.X)` and the UI with `useAuth().hasPermission('X')`.

### Adding a new asset type or custom field

No code change: an `ASSET_TYPE_MANAGE` user does it from `/admin/asset-types`. Only add a **built-in** column to `PhysicalAsset` when the field applies to every type and needs indexing/filtering; then update `DIFF_FIELDS`, `ASSET_FIELD_LABEL`, the DTOs, the form **and the CSV header/row in `exportCsv`**.

### Adding a software category or licence type

1. `ALTER TYPE "SoftwareCategory" ADD VALUE '…'` (or `LicenseType`) in a migration + the Prisma enum.
2. Add the value to `SOFTWARE_CATEGORIES` / `LICENSE_TYPES` in `packages/toast-shared/src/software.contract.ts` and the label in **both** `labels.ts` (web) and `software/application/software-labels.ts` (CSV).

### Adding a history action

1. Add the value to `AssetHistoryAction` in Prisma + migration (`ALTER TYPE … ADD VALUE`).
2. Add it to `ASSET_HISTORY_ACTIONS` (`packages/toast-shared`) and `ASSET_HISTORY_ACTION_LABEL` (`labels.ts`).
3. Add a `.timeline__action--<lowercase>` colour in `components.css`.
4. If it carries a diff, put it in `changes` as `{ field: { from, to } }` and label `field` in `ASSET_FIELD_LABEL` — the timeline renders any non-empty `changes` generically.

## Microsoft Entra ID setup (one-time, per environment)

Go to https://entra.microsoft.com → **Identity** → **Applications** → **App registrations** → **New registration**.

- Name: `Toast`. Single tenant. SPA redirect URI: `http://localhost:5173` (add prod URL too).
- Copy **Application (client) ID** → `AZURE_CLIENT_ID` / `VITE_AZURE_CLIENT_ID` and **Directory (tenant) ID** → `AZURE_TENANT_ID` / `VITE_AZURE_TENANT_ID`.
- **Expose an API** tab → set Application ID URI to `api://<client-id>` → add scope `access_as_user` (admins and users can consent). Note: this URI is used by MSAL for the _scope string_ (`api://<client-id>/access_as_user`), but the v2 access token's `aud` claim is the **bare client-ID GUID**, which is what `AZURE_API_AUDIENCE` must be set to.
- **API permissions** tab → `Microsoft Graph` → `User.Read` (delegated) → Grant admin consent.
- **Manifest** tab → set `"accessTokenAcceptedVersion": 2` (forces v2.0 JWTs that the backend strategy validates against `https://login.microsoftonline.com/<tenant>/v2.0`).
- **E-mails (« Suivi rapide »)**, optional: **Certificates & secrets** → New client secret → `AZURE_CLIENT_SECRET`; pick the mailbox that sends (a shared mailbox is fine) → `MAIL_SENDER`. Then allow the app to send, preferably from that mailbox only, with Exchange Online PowerShell: `New-ServicePrincipal`, `New-ManagementScope` filtered on the mailbox, `New-ManagementRoleAssignment -Role "Application Mail.Send"` ([RBAC for Applications](https://learn.microsoft.com/exchange/permissions-exo/application-rbac)). The shortcut is the `Mail.Send` _application_ permission with admin consent, but that lets the app send as **any** mailbox of the tenant, and it overrides the scoped role if both are present. The secret expires: renew it before then or the e-mails stop (the API log shows Microsoft's error).
- Set `BOOTSTRAP_ADMIN_EMAILS` in `apps/toast-api/.env` to your email so you can log in the first time and start admitting other users from `/admin/users`.

## Gotchas

### Don't combine `deleteOutDir: true` with `incremental: true`

`deleteOutDir` wipes `dist/`; if the `.tsbuildinfo` lives elsewhere, tsc then reports "up to date", emits nothing and the API fails to start with `MODULE_NOT_FOUND`. It is safe here because `rootDir: "."` puts the build info inside `dist/` (so the entry point is `dist/src/main.js`). Never commit a `.tsbuildinfo`: it causes the same failure on a fresh clone.

### Imports between ESM and CommonJS

- `@abritek/toast-shared` is ESM and the API is CommonJS: this relies on `require(esm)` (Node ≥ 22.12), and Jest needs Node ≥ 24.9. Relative imports in the package need the `.js` extension.
- API: never `import type` a class that Nest injects or validates (services, `*.body.ts`, `*.query.ts` in controllers): the decorator metadata is lost.
- API source uses relative imports; the `@/` alias only works in its tests.

### `showPicker()` throws on disabled/readonly inputs

`DateInput` guards `el.disabled || el.readOnly` and try/catches `SecurityError`. If you reuse the pattern, do the same.

### React 19 + react-router-dom 7

Use `createBrowserRouter` + `<RouterProvider>` (not the legacy `<BrowserRouter>` JSX). All routes live in `apps/toast-web/src/app/App.tsx`.

### MSAL v5 dropped some config options

`@azure/msal-browser` v5 removed `navigateToLoginRequestUrl` and `storeAuthStateInCookie` from `Configuration` — the TS build will fail if you copy old samples. Also: v5 requires React `^19.2.1` peer (`@azure/msal-react` v4 and below cap at React 18). Always pin the v5 lines together.

### MSAL must be `await instance.initialize()`-ed before render

We call `msalInstance.initialize()` in `apps/toast-web/src/main.tsx` before `createRoot().render()`. If you swap to lazy initialization, `acquireTokenSilent` and account lookups will throw "MSAL not initialized" intermittently.

### We use redirect flow, not popup — don't switch back without reading this

`loginPopup` looks tempting (no full-page navigation) but is fragile in our setup:

- `login.microsoftonline.com` serves `Cross-Origin-Opener-Policy: same-origin`, which severs `window.opener` after the popup transits Microsoft. The returning popup is orphaned — it can't postMessage the parent, and our React app remounts inside the orphan trying to do its own MSAL work.
- Symptoms we saw: `block_nested_popups` in the parent, then once that was fixed, the popup just sat forever on `/#code=…`.

Redirect flow (`loginRedirect`, `handleRedirectPromise` in `main.tsx`, `acquireTokenRedirect` as the interactive fallback) sidesteps the whole problem at the cost of a single page reload during sign-in.

### `loginRedirect` / `logoutRedirect` never resolve on success

The page unloads before they resolve; they only ever _reject_. A `timed_out` error (sub-error `failed_to_redirect`) means the browser was still on our page 30 s after MSAL called `window.location.assign()` on the `/authorize` URL — the navigation itself was blocked (network, proxy, browser extension), not an Azure-side problem. `AuthProvider` maps it to a French message, `AuthGate` offers "Réessayer", and `logoutRedirect` is wrapped so the same timeout can't surface as an unhandled rejection. MSAL verbose logging (with PII, so the built `/authorize` URL is visible) is enabled in dev only — look for "Navigate to:" in the console to tell a blocked navigation from a config problem.

### Email is the stable admin handle, `azureOid` is set on first login

`User.email` is unique and immutable. `azureOid` is nullable and populated when the user first logs in (the row may exist as a pure allowlist before that). Don't try to update `email` from the JWT — it would collide with other rows and break the "admit by email then user logs in" flow.

### Asset type `key` is referenced by legacy history rows

Pre-refactor `AssetHistory.changes` rows store the type as its enum string (`"MONITOR"`) under the field name `type`. The frontend resolves it via `typeByKey`. Don't rename a type's `key` — only its `label` is meant to change.

### `FileInterceptor` / `FilesInterceptor` + global `ValidationPipe`

Multer runs before the pipes and puts text fields on `req.body`, so a multipart handler with text fields **must** declare a body class (`CreateTaskNoteBody` has `body?`) or `forbidNonWhitelisted` rejects the request; the attachment upload has no text fields and no DTO. Multer's own `limits.fileSize` (50 MB) is a hard ceiling; the user-facing limit is `MAX_UPLOAD_MB` checked in `LocalDiskFileStorage` so the error message is French. `MediaRecorder` blobs arrive as `audio/webm;codecs=opus` — the storage service strips the parameters before the allow-list check.

### `<img>`/`<audio>` can't send a Bearer token

Media tags ignore `fetch` headers, so `AuthMedia` resolves every preview with `fetchObjectUrl` and revokes the object URL on unmount. Don't point a `src` straight at `/api/...`; it will 401.

### Calendar dates vs timestamps on the client

`@db.Date` values reach the SPA as UTC midnight, which is still the day before in Québec. Render them with `formatDate` (reads in UTC). Real timestamps (`createdAt`, `lastDoneAt`, `lastLoginAt`) go through `formatDateTime` / `formatTimestampDay` (local time). Mixing them up shifts the date by a day.

### Prisma with sparse schemas

`prisma generate` works fine even with very few models, ignore the "no models" style warnings if you see them.

## Commands

```bash
# First-time setup
cp .env.example .env
cp apps/toast-api/.env.example apps/toast-api/.env
cp apps/toast-web/.env.example apps/toast-web/.env
# Fill in the Azure tenant + client IDs in both .env files
npm install
npm run db:up
npm run db:migrate -w @abritek/toast-api

# Daily
npm run dev                    # db:up + shared (watch) + API :3000 + web :5173 (concurrent)
npm run dev:api                # API only
npm run dev:web                # web only
npm run build                  # both apps
npm run db:up / db:down        # Postgres container lifecycle
# API env: AZURE_CLIENT_SECRET + MAIL_SENDER (« Suivi rapide » e-mails, optional), UPLOADS_DIR (default ./uploads, git-ignored) and MAX_UPLOAD_MB (default 20)
npm run db:logs                # tail Postgres logs
npm run db:migrate             # prisma migrate dev
npm run db:studio              # Prisma Studio
npm run seed:demo -w @abritek/toast-api  # local demo data: 6 DEMO- assets, ~20 tasks around today, 8 "DEMO " software assets (re-runnable, wipes DEMO first)
```

## API surface

```
GET    /api/health                              → @Public()
GET    /api/dashboard?months=3..24              → any authenticated user; sections by permission (see Dashboard)
GET    /api/auth/me                             → current AuthUser (any authenticated user)

GET    /api/users                               → admin only
POST   /api/users                               → admin only (admit by email)
PATCH  /api/users/:id                           → admin only (isAdmin, displayName, permissions)
DELETE /api/users/:id                           → admin only

GET    /api/teams                               → any authenticated user
POST   /api/teams                               → admin only
PATCH  /api/teams/:id                           → admin; the team's manager for memberIds alone (name, managerId, memberIds, memberSelfAssign, showAssetInCalendar, defaultOwnerType)
DELETE /api/teams/:id                           → admin only (409 if referenced)

GET    /api/asset-types                         → PHYSICAL_ASSET_READ
POST   /api/asset-types                         → ASSET_TYPE_MANAGE
PATCH  /api/asset-types/:id                     → ASSET_TYPE_MANAGE
DELETE /api/asset-types/:id                     → ASSET_TYPE_MANAGE (409 if assets use it)
GET    /api/asset-types/:id/fields              → PHYSICAL_ASSET_READ
POST   /api/asset-types/fields                  → ASSET_TYPE_MANAGE (body carries assetTypeId)
PATCH  /api/asset-types/fields/:id              → ASSET_TYPE_MANAGE
DELETE /api/asset-types/fields/:id              → ASSET_TYPE_MANAGE
GET    /api/asset-types/:id/task-templates      → PHYSICAL_ASSET_READ
POST   /api/asset-types/:id/task-templates      → ASSET_TYPE_MANAGE
PATCH  /api/asset-types/task-templates/:id      → ASSET_TYPE_MANAGE
DELETE /api/asset-types/task-templates/:id      → ASSET_TYPE_MANAGE

GET    /api/assets?typeId=&teamId=&withoutTeam=&active=&ownerType=&sector=&search=&page=&pageSize=  → PHYSICAL_ASSET_READ
GET    /api/assets/export.csv?<same filters>    → PHYSICAL_ASSET_READ (UTF-8 BOM, `;`, Excel fr-CA)
GET    /api/assets/:id                          → PHYSICAL_ASSET_READ
GET    /api/assets/:id/history                  → PHYSICAL_ASSET_READ (newest-first, actor + task joined in)
POST   /api/assets                              → PHYSICAL_ASSET_MANAGE
PATCH  /api/assets/:id                          → PHYSICAL_ASSET_MANAGE
DELETE /api/assets/:id                          → PHYSICAL_ASSET_MANAGE (soft delete; sets active=false)
POST   /api/assets/:id/reactivate               → PHYSICAL_ASSET_MANAGE (sets active=true)

GET    /api/software-assets?teamId=&withoutTeam=&category=&licenseType=&active=&expired=&expiringWithinDays=&search=&page=&pageSize=
                                                → SOFTWARE_ASSET_READ (items carry _count.installations)
GET    /api/software-assets/export.csv          → SOFTWARE_ASSET_READ
GET    /api/software-assets/:id                 → SOFTWARE_ASSET_READ
GET    /api/software-assets/:id/history         → SOFTWARE_ASSET_READ
POST   /api/software-assets                     → SOFTWARE_ASSET_MANAGE
PATCH  /api/software-assets/:id                 → SOFTWARE_ASSET_MANAGE
DELETE /api/software-assets/:id                 → SOFTWARE_ASSET_MANAGE (soft delete)
POST   /api/software-assets/:id/reactivate      → SOFTWARE_ASSET_MANAGE
GET    /api/software-assets/:id/installations   → SOFTWARE_ASSET_READ
POST   /api/software-assets/:id/renew           → SOFTWARE_ASSET_MANAGE (expiryDate += one term; RENEWED history; 400 without a term)
POST   /api/software-assets/:id/installations   → SOFTWARE_ASSET_MANAGE ({ assigneeName? | physicalAssetId?, installedAt?, purchaseDate?, priceCents?, licenseKey?, notes? }; at least one of person/device; 409 on duplicate or full)
PATCH  /api/software-assets/:id/installations/:installationId → SOFTWARE_ASSET_MANAGE (seat details; person/device fixed — remove and re-add)
DELETE /api/software-assets/:id/installations/:installationId → SOFTWARE_ASSET_MANAGE
GET    /api/assets/:assetId/software            → PHYSICAL_ASSET_READ (software installed on one device)
GET/POST/DELETE /api/software-assets/:id/attachments[/:attachmentId[/download]] → SOFTWARE_ASSET_READ / _MANAGE (same shape as below)

GET    /api/assets/:assetId/attachments                      → PHYSICAL_ASSET_READ
POST   /api/assets/:assetId/attachments                      → PHYSICAL_ASSET_MANAGE (multipart, field `file`)
GET    /api/assets/:assetId/attachments/:id/download?inline=1 → PHYSICAL_ASSET_READ (streams the file)
DELETE /api/assets/:assetId/attachments/:id                  → PHYSICAL_ASSET_MANAGE (file + row; audited)

(asset-tasks: the permission below, or being the manager of the task's team; members of a team with `memberSelfAssign` can also list its tasks, take / hand back their own, and execute, annotate and read them)
GET    /api/asset-tasks?status=&teamId=&typeId=&assigneeId=&mine=&overdue=&dueAfter=&dueBefore=&search=&page=&pageSize=
                                                → TASK_READ_OWN (scoped to own without TASK_READ_ALL; default status=SCHEDULED)
GET    /api/asset-tasks/assignees               → TASK_ASSIGN (users for the assign dropdown)
GET    /api/assets/:assetId/tasks               → PHYSICAL_ASSET_READ (active tasks only, assignee joined in)
POST   /api/assets/:assetId/tasks               → TASK_MANAGE (templateId or ad-hoc name; optional dueDate, assigneeId, checklist)
PATCH  /api/asset-tasks/:id                     → TASK_MANAGE (checklist: string[] replaces the whole list)
PATCH  /api/asset-tasks/:id/checklist/:itemId   → TASK_READ_OWN own task / TASK_ASSIGN any ({ done }; returns the item)
PATCH  /api/asset-tasks/:id/assign              → TASK_ASSIGN ({ assigneeId | null } → TASK_ASSIGNED history row)
DELETE /api/asset-tasks/:id                     → TASK_MANAGE (soft delete; sets active=false)
POST   /api/asset-tasks/:id/transition          → TASK_READ_OWN own task / TASK_ASSIGN any ({ status, notes?, dueDate?, followUp? })
GET    /api/asset-tasks/:id/history             → TASK_READ_OWN own task / TASK_READ_ALL any

GET    /api/asset-tasks/:id/notes                            → TASK_READ_OWN own task / TASK_READ_ALL any
POST   /api/asset-tasks/:id/notes                            → TASK_READ_OWN own task / TASK_ASSIGN any (multipart: body?, files[] ≤10)
GET    /api/asset-tasks/:id/notes/:noteId/files/:fileId/download?inline=1 → same read rule (streams the file)
DELETE /api/asset-tasks/:id/notes/:noteId                    → author, or TASK_MANAGE
```

`search` matches `identifier`, `brand`, `model`, `serialNumber`, `label`, `ownerEmployee` (case-insensitive contains).

## Frontend routes

```
/                          → DashboardPage (sections by permission; empty-state card if none)
/assets                    → PHYSICAL_ASSET_READ   list + filters + CSV export
/assets/new                → PHYSICAL_ASSET_MANAGE create form
/assets/:id/edit           → PHYSICAL_ASSET_READ   tabs: Informations (read-only without MANAGE) · Tâches · Logiciels (if SOFTWARE_ASSET_READ) · Pièces jointes · Historique
/software                  → SOFTWARE_ASSET_READ   list + filters (category, licence, expiry preset, active) + CSV export
/software/new              → SOFTWARE_ASSET_MANAGE create form
/software/:id/edit         → SOFTWARE_ASSET_READ   tabs: Informations (read-only without MANAGE; « Marquer renouvelée » in the header when a term is set) · Attributions · Pièces jointes · Historique
/tasks                     → TASK_READ_OWN or a self-serve team   calendar (default) / table of tasks across assets; notes composer in the day panel
/admin/users               → admin                 admit users, toggle admin, assign permissions
/admin/teams               → admin or team manager team list (managers see only theirs) + create (admin)
/admin/teams/:id           → admin or its manager  team settings, rename, delete (admin) / members only (manager)
/admin/asset-types         → ASSET_TYPE_MANAGE     type list
/admin/asset-types/:id     → ASSET_TYPE_MANAGE     custom fields + task templates for one type
```

## Known TODO / roadmap

- **Employee model + FK** from `PhysicalAsset.ownerEmployee` (currently a free-text string)
- **Task reminders** — due dates and overdue state exist, but nothing reminds anyone (the `MailSender` port exists, but only « Suivi rapide » uses it). A daily digest per team/assignee is the natural next step
- **Files in Azure Blob Storage** — currently local disk; write a second `FileStorage` adapter
- **Voice memo transcription** — memos are stored as audio only; Azure Speech or Whisper could add a searchable transcript to `TaskNote.body`
- **Tests** — domain rules, permissions and the main API flows are covered; the services need more
- **Software follow-ups** — licence renewal _reminders_ for manual renewals (the auto-renew job exists; notifications don't), turning `assigneeName` into an Employee FK once that model exists, encrypting `licenseKey` at rest (licence- and seat-level), maintenance tasks on software (patch cycles) — tasks are physical-asset-only today
- **Scheduler** — `@nestjs/schedule` runs in-process; with more than one API instance the nightly job would run on each (harmless here because it's idempotent, but add a lock or a single worker if jobs with side effects beyond the DB appear)
- Dashboard follow-ups — trend lines beyond asset creation (tasks completed per month, cost over time), per-sector drill-down page, short-TTL cache if the aggregate endpoint gets slow, dark-mode palette if the app ever gets a dark theme
