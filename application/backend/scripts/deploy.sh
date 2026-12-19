#!/usr/bin/env bash
# Installed on the VPS as the forced command for the JDG deploy key.
set -euo pipefail
cd /opt/apps/jdg
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^[0-9a-f]{40}$ ]] || exit 64
exec 9>.deploy.lock
flock -n 9 || { echo "Deployment already running" >&2; exit 1; }

export COMPOSE_FILE=compose.production.yaml
export JDG_IMAGE="irfan140/jdg-backend:$SSH_ORIGINAL_COMMAND"
previous=$(docker compose ps -q backend)
[[ -n "$previous" ]] || { echo "Expected a running JDG backend" >&2; exit 1; }
previous=$(docker inspect --format '{{.Config.Image}}' "$previous")
[[ "$previous" =~ ^irfan140/jdg-backend:[0-9a-f]{40}$ ]] || exit 65

ready() {
  curl --fail --silent --show-error --max-time 12 --retry 5 --retry-delay 5 \
    --retry-all-errors https://jdg-backend.irfan.bond/ready
}

docker compose pull backend
docker compose run --rm --no-deps backend ./node_modules/.bin/prisma migrate deploy
if docker compose up -d --no-deps --wait --wait-timeout 90 backend && ready; then
  echo "Deployed $JDG_IMAGE"
  exit 0
fi

echo "Deployment failed. Restoring $previous. Database migrations remain applied." >&2
export JDG_IMAGE="$previous"
docker compose up -d --no-deps --wait --wait-timeout 90 backend
ready
exit 1
