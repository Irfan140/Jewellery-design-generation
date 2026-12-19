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

# Only full commit tags from this backend are candidates. Protect the
# rollback target even when deploying an older build or repeating a SHA.
retain_images() {
  local tags tag created ranked containers
  local -a candidates=()
  local slots=1
  if [[ "$previous" == "$JDG_IMAGE" ]]; then slots=2; fi
  tags=$(docker image ls --format '{{.Repository}}:{{.Tag}}' irfan140/jdg-backend) || return 1
  while IFS= read -r tag; do
    [[ "$tag" =~ ^irfan140/jdg-backend:[0-9a-f]{40}$ ]] || continue
    [[ "$tag" != "$JDG_IMAGE" && "$tag" != "$previous" ]] || continue
    created=$(docker image inspect --format '{{.Created}}' "$tag") || return 1
    [[ -n "$created" ]] || return 1
    candidates+=("$created $tag")
  done <<< "$tags"

  (( ${#candidates[@]} > slots )) || return 0
  ranked=$(printf '%s\n' "${candidates[@]}" | LC_ALL=C sort -r) || return 1
  while read -r created tag; do
    [[ "$tag" =~ ^irfan140/jdg-backend:[0-9a-f]{40}$ ]] || return 1
    if (( slots > 0 )); then
      slots=$((slots - 1))
      continue
    fi
    containers=$(docker ps -aq --filter "ancestor=$tag") || return 1
    [[ -z "$containers" ]] || continue
    docker image rm --no-prune "$tag" || return 1
  done <<< "$ranked"
}

docker compose pull backend
docker compose run --rm --no-deps backend ./node_modules/.bin/prisma migrate deploy
if docker compose up -d --no-deps --wait --wait-timeout 90 backend && ready; then
  echo "Deployed $JDG_IMAGE"
  retain_images || echo "Warning: JDG image cleanup incomplete. Check Docker disk usage." >&2
  exit 0
fi

echo "Deployment failed. Restoring $previous. Database migrations remain applied." >&2
export JDG_IMAGE="$previous"
docker compose up -d --no-deps --wait --wait-timeout 90 backend
ready
exit 1
