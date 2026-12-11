# Prism fork — build & deploy to gateway-2

## 1. Add the workflow to the fork

Copy `docker-publish.yml` to `.github/workflows/docker-publish.yml` in the
fork (replacing upstream's release-triggered version). Push to the
`perf-fixes` branch (or run it manually via Actions → workflow_dispatch).

It builds `linux/arm64` on a native ARM runner and pushes to
`ghcr.io/<owner>/prism` with tags: `perf-fixes`, `sha-<short>`, and
`latest`. First build is slow (Next.js, cold cache); later builds reuse the
GitHub Actions layer cache.

Note: GitHub disables Actions on forks by default until you enable them
(Actions tab → "I understand my workflows, enable them"). Also check the
fork's other inherited workflows (ci.yml etc.) — they may run on push too;
disable any you don't want burning minutes.

## 2. Make the package pullable

GHCR packages are **private by default**, even from a public repo. After the
first successful build:

- GitHub profile → Packages → `prism` → Package settings → Change
  visibility → **Public**. Then gateway-2 can pull with no credentials.
- Or keep it private and authenticate the VM:
  `docker login ghcr.io -u <owner>` with a classic PAT that has
  `read:packages`. Public is simpler and the image contains no secrets
  (telemetry URL build-arg is deliberately not passed).

Also link the package to the fork repo in package settings if it isn't
auto-linked, so permissions inherit correctly.

## 3. Deploy on gateway-2

Prism lives at `/opt/services/prism` (compose: app + Postgres + Redis, app
bound to 100.121.205.6:3000, HTTPS via Tailscale Serve :8443).

```bash
cd /opt/services/prism

# Back up the DB first (frontend-only patch, but cheap insurance)
sudo docker compose exec -T db pg_dump -U prism prism > prism-backup-$(date +%Y%m%d).sql
# (adjust user/db names to match .env if different)

# Point the app service at the fork image, pinned to the sha tag you tested:
#   image: ghcr.io/<owner>/prism:sha-abc1234
# (edit docker-compose.yml; keep the upstream line commented for rollback)

sudo docker compose pull app
sudo docker compose up -d app
sudo docker compose logs -f app   # watch for healthy startup / migrations
```

Verify: https://gateway-2.tail8ebd9d.ts.net:8443 loads, then test on the
rooted Skylight (Fully Kiosk reload). Pinning the `sha-` tag rather than
`latest`/`perf-fixes` means a new push never changes prod until you
deliberately bump the tag.

## 4. Rollback

Edit the image line back to upstream (`ghcr.io/sandydargoport/prism`, or
whatever tag was running before), then:

```bash
sudo docker compose pull app && sudo docker compose up -d app
```

DB restore only if a migration went wrong:
`sudo docker compose exec -T db psql -U prism prism < prism-backup-YYYYMMDD.sql`
(with the app stopped). Frontend perf patches shouldn't touch the schema.

## Gotchas

- Upstream Dockerfile is multi-stage node:24-alpine; no build args are
  required. `PRISM_TELEMETRY_URL` defaults empty — do not pass upstream's
  telemetry endpoint. `PRISM_GIT_SHA` is passed by the workflow so the
  running commit is identifiable.
- The image includes Chromium (Puppeteer) — it's chunky; first pull on
  gateway-2 will take a bit.
- If the fork is made private, `ubuntu-24.04-arm` runners may not be
  available/free — switch to `ubuntu-latest` + QEMU (see workflow comments).
