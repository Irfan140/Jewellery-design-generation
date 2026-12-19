# JDG backend

Bun runs Express on port 4100. Better Auth manages cookie sessions. Prisma stores accounts and design metadata in PostgreSQL. Private images use PostgreSQL by default or Cloudflare R2. Only the backend calls FastAPI.

## Local setup

Use Bun, Node.js 22.12+ for the Prisma CLI and Docker Compose. From `application/backend` run

```sh
bun install
cp -n .env.example .env.development
```

For a new environment, generate a unique BETTER_AUTH_SECRET with `openssl rand -hex 32`. Replace the development password in both POSTGRES_PASSWORD and DATABASE_URL before starting Compose. Use the same INFERENCE_API_KEY as in the inference service. Keep secrets out of Vite and Git.

```sh
docker compose --env-file .env.development up -d --wait
bun run db:generate
bun run db:migrate
bun run check
bun run dev
```

Check `curl http://localhost:4100/health`. For generation start the [mock inference service](../inference/README.md) in another terminal. To switch to Modal, set INFERENCE_MODE to live and INFERENCE_URL to the HTTPS web endpoint ending in .modal.run without a trailing slash. Restart the backend. Allow over 155 seconds for the client timeout during cold starts.

## Authentication

Use localhost consistently for the browser and API. Send JSON and include `credentials: "include"` in frontend requests. Keep frontend and API on the same site in production with HTTPS. Register a Google web client with redirect URI `http://localhost:4100/api/auth/callback/google`. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together and restart. Production requires both credentials and the corresponding public backend callback URI.

- POST /api/auth/sign-up/email accepts name, email and password (10–128 characters).
- POST /api/auth/sign-in/email accepts email and password.
- POST /api/auth/sign-in/social accepts `{"provider":"google","callbackURL":"http://localhost:5173/"}`. Navigate to the returned URL.
- GET /api/auth/get-session returns the current session.
- POST /api/auth/sign-out accepts an empty JSON object.

Automatic account linking is disabled. Email verification and password recovery mail delivery are outside this version.

## Designs

Try these requests with the server running. Use a fresh local test address.

```sh
api=http://localhost:4100/api
cookies=$(mktemp)
curl -sS -c "$cookies" "$api/auth/sign-up/email" --json '{"name":"Demo","email":"demo@example.com","password":"local-demo-1234"}'
curl -sS -b "$cookies" "$api/designs" --json '{"prompt":"Gold hoops with green gemstones","seed":519}'
curl -sS -b "$cookies" "$api/designs?page=1&limit=12"
rm "$cookies"
```

POST /api/designs generates and saves one image. Optional settings include negativePrompt, guidanceScale, strength, steps and seed. Each server process allows five generation requests per minute and one active generation per user. Use shared limits before scaling horizontally.

GET /api/designs supports favorite=true. GET /api/designs/:id returns metadata. Append /image for the PNG or /image?download=1 to download. PATCH /api/designs/:id with `{"favorite":true}` updates a favourite. DELETE /api/designs/:id removes the record and PNG.

## Development

Routes invoke controllers that parse Zod schemas and call services. Repositories isolate Prisma queries. Models define response shapes. Middleware handles origins, sessions and errors. Pino logs request metadata. Run `bun run lint:fix` and `bun run format` before `bun run check`. Tests apply the migration to embedded PostgreSQL using PGlite and simulate inference without GPU calls.

## Live usage limit

Run `bun run db:migrate` before starting an updated backend. LIVE_DAILY_LIMIT defaults to 50 live attempts across the whole database per UTC day. Set it to 0 to pause new live generation via Express. Mock requests bypass this counter. Use the local FastAPI URL for mock mode.

The backend reserves an attempt just before dispatch. Failures and timeouts count, and deleting designs does not reset the counter. The per-user minute and concurrency limits are process-local. Direct requests to Modal bypass Express.

## Before public deployment

- Rotate any previously exposed inference key in the Modal secret `ringfir-api` and both local service configurations. Redeploy inference, restart Express and verify that `/v1/model` rejects the old key and accepts the new one. Revoke any exposed sessions.
- Restrict public generation until access controls and spending limits are in place. Email sign-up allows unverified users. Monitor Modal usage because the shared attempt limit cannot guarantee a spending cap.
- Configure same-site HTTPS origins, the Google callback, proxy trust and shared rate limits. Allow more than 155 seconds for generation requests. Test sign-in, sign-out, expiry and account switching.
- Test PostgreSQL backup and restore, including saved PNGs. Review storage and retention as design history grows.
- During rollout, verify that one controlled live generation consumes one budget attempt. Test keyboard and screen reader navigation on real devices.
- When upgrading Prisma, review the dependency overrides in `package.json`, rerun dependency audits and verify client generation and migrations.

Fill in the server values in the local, ignored `.env.production` file or inject them through your host. From this directory, run `NODE_ENV=production bun run db:migrate` against the production database, then `bun run start`. `bun run dev` loads `.env.development`.

## Native client

The Better Auth Expo plugin supports the JDG development build and release app
schemes `jdgstudio-dev://`, `jdgstudio-prev://` and `jdgstudio://`. The mobile client uses the same users, sessions and design
routes as the website. Browser requests still require an allowed web origin.
Keep the Google OAuth redirect registered to the backend's
`/api/auth/callback/google`. The phone's browser must be able to reach
`BETTER_AUTH_URL` to complete that callback.

## Private images

Run `bun run db:migrate` before starting the updated backend. Local mode
needs no cloud account. New images get 256 px WebP thumbnails. The first
thumbnail request for an older PNG creates its preview on demand.
Use `/image?view=thumbnail` for grids. Adding `direct=1` allows an
owner-checked redirect to a signed R2 GET valid for 120 seconds. Anyone
holding that URL can read the image during that window. Keep it out of logs.
Native requests with explicit auth headers and original downloads stay
on Express. Downloads always return the original PNG.

1. Create a private R2 bucket for this database. Keep public access off.
   Issue a bucket-scoped Object Read & Write token. Copy the four R2
   variables from .env.example into the ignored backend environment file
   and fill them with the account ID, bucket name and S3 credentials.
   Set IMAGE_STORAGE=r2 and restart. Never put credentials in the clients.
2. Test a new mock design, preview, download and deletion before migrating.
   Existing rows remain readable. Back up PostgreSQL and pause writes before
   moving existing images. This moves **all accounts and both modes**.
3. Run from application/backend with the intended environment file.

```sh
bun --env-file=.env.development images.ts status
bun --env-file=.env.development images.ts migrate
bun --env-file=.env.development images.ts cleanup
```

Migration verifies both objects byte for byte before replacing each row's
bytes with an object key. Rerun after an interruption. Keep the same bucket
and credentials configured while any rows reference R2. Back up both stores.
Switching to postgres alone cannot restore offloaded bytes. Cleanup retries
queued deletions including account cascades. Run periodically and after
outages. Apply the image_upload migration before starting the new backend.
Each upload registers its key before writing either file. Saving the design
clears that record atomically. Cleanup queues unclaimed uploads after one
hour. Under normal idle scheduling, recovery can take up to two hours.
Older untracked objects still require manual inventory reconciliation.

## Generation and login limits

LIVE_USER_DAILY_LIMIT defaults to 10 live attempts per authenticated account
per UTC day. Both it and LIVE_DAILY_LIMIT (50 by default) must have capacity
before Express calls inference. Setting either to zero pauses live generation.
A timeout or upstream failure still consumes the reservation. A rejection
does not. Account counters begin with the first reservation after migration.
Deleting a design does not refund usage. Mock generation skips daily budgets.

Express limits generation to five POSTs per account per minute and sign-in
and registration combined to ten POSTs per IP per minute, per backend process.
Daily budgets are shared across processes using the same PostgreSQL database.
Keep TRUST_LOCAL_PROXY=false for direct connections. Enable it only behind a
local reverse proxy that replaces untrusted forwarding headers. Restrict
direct access to the backend when deploying behind Caddy.

Keep the inference key private. Direct callers with that key can bypass
Express quotas. The counters govern dispatches, not exact GPU billing.

## Monitoring and recovery

- GET /health checks process liveness only. GET /ready returns 200 or 503.
  It checks PostgreSQL, authenticated inference metadata and mode, and a
  one-item R2 listing when configured. It shares results for 30 seconds
  and waits at most nine seconds. It does not run the GPU or test writes.
  A remote metadata request can wake the inference web container.
- Pino records request IDs, warnings on 429, errors on 5xx, and failed
  dependency names. Monitor the backend output for repeated errors. No
  external alert service is configured.
- With R2 enabled, cleanup runs on startup, on design deletion and hourly
  when idle. Full batches trigger another scheduled pass after one minute.
  Each pass attempts up to 50 queued designs. A failed key stays queued.
  Run the manual cleanup command above to process a full pass.

### Local Compose backups

Run from application/backend with Docker Desktop and PostgreSQL running.

```sh
archive=$(bun run db:backup)
bun run db:verify "$archive"
```

The first command writes a private custom-format dump under
`$XDG_DATA_HOME/jdg/backups` (default `~/.local/share/jdg/backups`).
The second restores a trusted dump into an isolated temporary PostgreSQL
17 container, checks design counts, then discards the test container.
It needs enough memory for the restored database. Neither command replaces
the active database. These are on-demand commands, with no automatic pruning.

Before releases and migrations, pause writes, back up the database and copy
the matching private R2 objects to separate protected storage. A dump covers
local PNGs and R2 keys only. Keep encrypted off-host copies, including both
the original and .webp object for every referenced key. Test restores regularly.

For recovery, stop all JDG servers and workers. Restore into an empty database
using `pg_restore --exit-on-error --no-owner --no-acl -d jdg_recovery "$archive"`
with PostgreSQL connection settings pointing at the recovery host. Restore
objects into a separate private bucket. Review image_cleanup and image_upload before starting
any worker and invalidate restored sessions. Point a staging backend at the
recovered pair, apply pending migrations, check readiness and verify image
ownership, previews and downloads. Switch traffic only after those checks.
Retain the previous database and bucket for rollback.

## Neon and Docker Hub deployment

Create a Docker Hub repository named `jdg-backend` under your personal account. In GitHub Settings → Secrets and variables → Actions, add repository secrets `DOCKERHUB_USERNAME` (Docker ID) and `DOCKERHUB_TOKEN` (Docker Hub personal access token with Read & Write access).

Merging changes to `application/backend/` or the publishing workflow into `main` publishes a Linux AMD64 image tagged with the full commit SHA. To retry, select Actions → Publish backend to Docker Hub → Run workflow on `main`. Use the full SHA from the run summary. Automatic VPS deployment is opt-in.

On the VPS, run `docker login` with a separate read-only token if the repository is private. From `application/backend` in your local checkout, copy `compose.production.yaml` and `production.env.example` to a dedicated VPS directory. Use /opt/apps/jdg and the existing caddy container on the external caddy_network bridge. In that directory, create the secrets file once.

```sh
umask 077
cp -n production.env.example .env.production
chmod 600 .env.production
nano .env.production
```

- In Neon Connect select production, the target database and role. Copy the pooled URL into DATABASE_URL. Disable pooling and copy the direct URL into DIRECT_URL for Prisma CLI. Keep TLS parameters. Migrations create tables without importing local accounts or designs.
- Set FRONTEND_ORIGIN and BETTER_AUTH_URL to the web and API HTTPS origins respectively, without trailing slashes. Generate BETTER_AUTH_SECRET with `openssl rand -hex 32`. Configure the Google web client ID and secret and register `https://jdg-backend.irfan.bond/api/auth/callback/google`.
- Set INFERENCE_URL to the Modal web origin and INFERENCE_API_KEY to the matching secret. Set all four R2 values for a separate private production bucket with read, list, write and delete access. Review daily limits.
- Leave port 4100 unpublished. Only trusted containers should join the shared network. The docker proxy setting trusts one hop and assumes Caddy is the only public entry point. Point the API DNS record directly at the VPS, allow ports 80 and 443 and add this site to the existing /opt/caddy/Caddyfile after backing it up.

```caddyfile
jdg-backend.irfan.bond {
    reverse_proxy jdg-backend:4100
}
```

After starting the backend, validate and reload Caddy using the commands below. The Caddyfile is mounted as a single file, so preserve its inode when appending the site. For each release, back up existing data, set the exact published tag and stop if migrations fail.

```sh
export JDG_IMAGE=YOUR_USER/jdg-backend:YOUR_FULL_COMMIT_SHA
export COMPOSE_FILE=compose.production.yaml
docker compose pull &&
docker compose run --rm backend ./node_modules/.bin/prisma migrate deploy &&
docker compose up -d --wait
docker compose logs --tail 50 backend
docker exec caddy wget -qO- http://jdg-backend:4100/health
docker exec caddy caddy validate --config /etc/caddy/Caddyfile &&
docker exec caddy caddy reload --config /etc/caddy/Caddyfile
curl -fsS https://jdg-backend.irfan.bond/health
curl -fsS https://jdg-backend.irfan.bond/ready
```

For Vercel enable imports outside the root directory and use the full repository, root `application/frontend`, build `bun run build`, output `dist`, and set VITE_API_URL to the API HTTPS origin before building. Attach the web domain used for FRONTEND_ORIGIN. Test sign-in, generation (uses credits), reload history, download and deletion with a test account.

### Automatic deployment to Lightsail

Requires the existing healthy deployment in /opt/apps/jdg using a full SHA tag, Docker Compose, curl and flock. Keep migrations compatible with the previous image and back up Neon before schema changes. A failed migration stops deployment before replacement. Failed startup or public readiness triggers an attempt to restore the previous image, leaving database changes in place. Expect brief downtime during replacement.

From your trusted local checkout in application/backend, use a fresh key filename and the existing lightsail SSH alias. Leave the passphrase empty for this dedicated automation key only.

```sh
ssh-keygen -t ed25519 -f ~/.ssh/jdg_actions -C jdg-actions
scp scripts/deploy.sh lightsail:/opt/apps/jdg/deploy.sh
printf 'restrict,command="/bin/bash /opt/apps/jdg/deploy.sh" %s\n' "$(cat ~/.ssh/jdg_actions.pub)" |
  ssh lightsail 'umask 077; cat >> ~/.ssh/authorized_keys'
ssh lightsail 'cat /etc/ssh/ssh_host_ed25519_key.pub'
```

In GitHub Settings → Environments create production, restrict deployments to main and add these environment secrets.

- VPS_HOST is the Lightsail public IP, VPS_USER is ubuntu and VPS_PORT defaults to 22.
- VPS_SSH_KEY is the entire private key from ~/.ssh/jdg_actions including the header and footer. Keep it out of Git and chat.
- VPS_HOST_KEY is the full public host key line from the last command above. The workflow checks it before signing in.

Ensure the runner can reach SSH under your firewall policy. Set the **repository variable** JDG_AUTO_DEPLOY to true under Settings → Secrets and variables → Actions → Variables. Merge the workflow into main or manually run it on main. Inspect both jobs and confirm the public readiness response. Set the variable to false to pause future deployments. The deployment skips builds superseded by backend or workflow changes. Unrelated merges do not block deployment.

The workflow updates the backend image only. Copy future changes to compose.production.yaml and scripts/deploy.sh separately. Keep .env.production on the VPS. For manual recovery use the previous SHA with the Compose commands above.

### JDG image retention on Lightsail

After public readiness succeeds, the deploy script keeps the current and
previous backend tags, filling a total of three with the newest remaining
builds by image creation time. Tags used by running or stopped containers
are also protected. Only local `irfan140/jdg-backend` tags with a full commit
SHA are eligible. Cleanup failures warn without rolling back a healthy app.
Docker Hub tags, volumes and other repositories are untouched.

To update an existing installation, run from `application/backend` after
reviewing the script. The next successful deployment activates cleanup.

```sh
scp scripts/deploy.sh lightsail:/opt/apps/jdg/deploy.sh.new
ssh lightsail 'cd /opt/apps/jdg && bash -n deploy.sh.new && cp -p deploy.sh deploy.sh.bak && mv deploy.sh.new deploy.sh'
```

Run `bash tests/deploy.sh` locally to exercise deployment and retention with
mock commands.
