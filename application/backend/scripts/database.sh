#!/usr/bin/env bash
# Local Compose only. Never overwrite an existing database or backup.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
compose=(docker compose --env-file .env.development)
case "${1:-}" in
  backup)
    dir="${XDG_DATA_HOME:-$HOME/.local/share}/jdg/backups"
    mkdir -p "$dir"
    tmp=$(mktemp "$dir/jdg-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX.partial")
    trap 'rm -f -- "$tmp"' EXIT
    "${compose[@]}" exec -T postgres pg_dump -U ringfir -d ringfir -Fc >"$tmp"
    "${compose[@]}" exec -T postgres pg_restore --file=/dev/null <"$tmp"
    archive="${tmp%.partial}.dump"
    ln "$tmp" "$archive"
    echo "$archive"
    ;;
  verify)
    archive=${2:?Pass the absolute path to a trusted JDG dump}
    test -s "$archive"
    # No published port, network, host mounts or production credentials.
    instance=$(docker run -d --rm --network none --tmpfs /var/lib/postgresql/data \
      -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_USER=ringfir postgres:17-alpine)
    trap 'docker stop -t 2 "$instance" >/dev/null' EXIT
    for _ in {1..60}; do
      if docker exec "$instance" pg_isready -h 127.0.0.1 -U ringfir -q; then break; fi
      sleep 1
    done
    docker exec -i "$instance" pg_restore -h 127.0.0.1 -U ringfir -d ringfir --exit-on-error --no-owner --no-acl <"$archive"
    docker exec "$instance" psql -U ringfir -d ringfir -v ON_ERROR_STOP=1 \
      -c 'SELECT count(*) AS designs, count(png) AS local_pngs, count("objectKey") AS r2_references FROM designs;'
    ;;
  *) echo 'Use backup or verify /absolute/path/to/backup.dump' >&2; exit 2 ;;
esac
