#!/usr/bin/env bash
# Exercise the forced command without Docker, SSH or a production directory.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
sed 's|^cd /opt/apps/jdg$|cd "$work"|' scripts/deploy.sh > "$work/deploy.sh"
tag() { printf 'irfan140/jdg-backend:%040d\n' "$1"; }
SSH_ORIGINAL_COMMAND=$(printf '%040d' 1)
old=2
scenario=success
curl() { [[ "$scenario" != rollback || "$JDG_IMAGE" == "$(tag 2)" ]]; }
docker() {
  case "$1 $2" in
    'compose ps') echo backend ;;
    'inspect --format') tag "$old" ;;
    'compose pull'|'compose run') return 0 ;;
    'compose up') echo "$JDG_IMAGE" >> "$work/up" ;;
    'image ls')
      for i in 4 1 6 3 5 2; do tag "$i"; done
      echo irfan140/jdg-backend:latest
      echo "other/backend:$SSH_ORIGINAL_COMMAND"
      ;;
    'image inspect')
      if [[ "$scenario" == incomplete && "$5" == "$(tag 3)" ]]; then return 1; fi
      echo "2026-01-0${5: -1}T00:00:00Z"
      ;;
    'ps -aq')
      if [[ "$4" == "ancestor=$(tag 4)" ]]; then echo stopped; fi
      ;;
    'image rm')
      [[ "$3" == --no-prune && "$#" == 4 ]] || exit 90
      echo "$4" >> "$work/removed"
      ;;
    *) exit 91 ;;
  esac
}
run() {
  : > "$work/removed"
  (source "$work/deploy.sh")
}
run
[[ $(cat "$work/removed") == "$(tag 5; tag 3)" ]]
old=1
run
[[ $(cat "$work/removed") == "$(tag 3; tag 2)" ]]
old=2
scenario=incomplete
run 2>"$work/warning"
grep -q 'cleanup incomplete' "$work/warning"
[[ ! -s "$work/removed" ]]
scenario=rollback
if run; then exit 1; fi
[[ ! -s "$work/removed" && $(tail -1 "$work/up") == "$(tag 2)" ]]
echo "Deployment retention checks passed"
