#!/usr/bin/env bash
set -euo pipefail
read -r available swap_free swap_total < <(
  awk '/^MemAvailable:/ {a=$2} /^SwapFree:/ {f=$2} /^SwapTotal:/ {t=$2}
       END {if (a>0 && f>=0 && t>=0) print int(a/1024),int(f/1024),int(t/1024)}' /proc/meminfo
)
disk=$(df -P / | awk 'NR==2 {sub(/%$/, "", $5); print $5}')
read -r _ _ load _ < /proc/loadavg
cores=$(nproc)
[[ $disk =~ ^[0-9]+$ ]]
echo "JDG host available=${available}MiB swap-free=${swap_free}/${swap_total}MiB root-used=${disk}% load15=$load CPUs=$cores"
failed=0
warn() { echo "WARNING: $1" >&2; failed=1; }
if (( available < 100 )); then warn "Below 100 MiB available memory"; fi
if (( swap_total > 0 && swap_free * 10 < swap_total )); then warn "Below 10% free swap"; fi
if (( disk >= 85 )); then warn "Root filesystem at least 85% full"; fi
overloaded=$(awk -v avg="$load" -v cores="$cores" 'BEGIN {print (avg > 2*cores)}')
if [[ $overloaded == 1 ]]; then
  warn "15-minute load exceeds twice the CPU count"
fi
exit "$failed"
