# Deploying Toast on-prem

Target: a Linux VM with Docker installed and an **existing Postgres container**.
CI/CD runs on a **self-hosted GitHub Actions runner** on that same VM, so pushes
to `main` build and redeploy locally — no inbound firewall holes.

```
push to main ─► self-hosted runner (on VM) ─► docker compose build
                                            ─► prisma migrate deploy
                                            ─► docker compose up -d
                    ┌─ web (nginx :80  — serves SPA + proxies /api) ─┐
                    └─ api (node :3000) ─────────────────────────────┘
                                   │
                          existing Postgres container
```

Files: `apps/api/Dockerfile`, `apps/web/Dockerfile` + `apps/web/nginx.conf`,
`docker-compose.prod.yml`, `.dockerignore`, `.github/workflows/deploy.yml`.

---

## One-time VM setup

### 1. Confirm the Postgres network and DB

The api reaches Postgres by **container name** over a shared Docker network.

```bash
docker ps --format '{{.Names}}'          # find the Postgres container (e.g. toast-postgres)
docker network ls                        # find its network (e.g. toast_default)
docker inspect <postgres-container> -f '{{range $k,$_ := .NetworkSettings.Networks}}{{$k}} {{end}}'
```

Ensure the `toast` database, user, and password exist inside that Postgres.
The `DATABASE_URL` host is the **container name**, not `localhost`:

```
postgresql://toast:<password>@toast-postgres:5432/toast?schema=public
```

### 2. Docker starts on boot

```bash
sudo systemctl enable --now docker
```

Combined with `restart: unless-stopped` on the containers, the stack comes
back automatically after a VM reboot.

### 3. Runtime env file (secrets, outside git)

`docker-compose.prod.yml` reads `env_file: /opt/toast/api.env`. Create it:

```bash
sudo mkdir -p /opt/toast
sudo tee /opt/toast/api.env >/dev/null <<'EOF'
DATABASE_URL=postgresql://toast:<password>@toast-postgres:5432/toast?schema=public
PORT=3000
# The public URL users hit. Same-origin behind nginx, so this is just the app URL.
WEB_ORIGIN=http://<vm-host>
AZURE_TENANT_ID=<tenant-guid>
AZURE_CLIENT_ID=<client-guid>
AZURE_API_AUDIENCE=<client-guid>
BOOTSTRAP_ADMIN_EMAILS=you@company.com
EOF
sudo chmod 600 /opt/toast/api.env
```

### 4. Install the self-hosted runner

GitHub repo → **Settings → Actions → Runners → New self-hosted runner**
(Linux). Follow the shown `./config.sh` steps, then install it as a service so
it survives reboots:

```bash
sudo ./svc.sh install
sudo ./svc.sh start
```

The workflow targets `runs-on: [self-hosted, linux]` — the `linux` label is
applied automatically; add extra labels during `config.sh` if you run multiple
runners.

### 5. GitHub repo secrets & variables

**Settings → Secrets and variables → Actions:**

- Secrets: `VITE_AZURE_TENANT_ID`, `VITE_AZURE_CLIENT_ID` (baked into the web
  bundle at build time).
- Variables: `POSTGRES_NETWORK` = the network name from step 1 (only needed if
  it isn't `toast_default`).

### 6. Entra ID app registration

Add the prod origin so SSO can redirect back:

- **Authentication → SPA redirect URIs** → add `http://<vm-host>`.
- Note: internal HTTP works for Entra, but HTTPS is recommended — see below.

---

## First deploy

Push to `main` (or **Actions → Deploy → Run workflow**). To run it by hand on
the VM:

```bash
cd /path/to/Toast
export VITE_AZURE_TENANT_ID=... VITE_AZURE_CLIENT_ID=... POSTGRES_NETWORK=toast_default
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml run --rm api npx prisma migrate deploy
docker compose -f docker-compose.prod.yml up -d
```

Verify:

```bash
curl -f http://localhost/api/health
docker compose -f docker-compose.prod.yml ps
```

---

## Operations

- **Logs:** `docker compose -f docker-compose.prod.yml logs -f api`
- **Restart:** `docker compose -f docker-compose.prod.yml restart`
- **Rollback:** re-run the workflow on an older commit, or `git checkout <sha>`
  then rebuild. Migrations are not auto-rolled-back — write a down migration if
  a schema change must be reverted.

## Notes / future hardening

- **TLS:** currently plain HTTP on the internal LAN. To add HTTPS, terminate at
  an upstream reverse proxy (Caddy/Traefik) or mount certs into the nginx
  container and add a `443` listener; then switch `WEB_ORIGIN` and the Entra
  redirect URI to `https://`.
- **`:80` must be free** on the VM host. Change the `web` port mapping if not.
- **Web env is build-time:** changing an Azure ID requires a rebuild, not just
  an env edit — the values are inlined into the JS bundle.
