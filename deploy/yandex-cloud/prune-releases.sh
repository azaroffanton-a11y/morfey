#!/usr/bin/env bash
# Called under the deployment lock, only after a successful switch.
prune_morfey_releases() (
  set -euo pipefail
  local root=$1 config=$2 candidate=$3 entry referenced index=0 port
  local -a releases protected=("$candidate")
  [[ -d $root && ! -L $root ]] || return 0
  # Protect both slots even when stopped: they are also the rollback targets.
  # Never source environment files here (they contain private settings).
  for port in 3000 3001; do
    if [[ -e $config/$port.env ]]; then
      [[ -f $config/$port.env && -r $config/$port.env ]] || return 0
      referenced=$(grep '^RELEASE=' "$config/$port.env" || true)
      [[ $referenced == RELEASE="$root/"* && $referenced != *$'\n'* ]] || {
        echo 'Release cleanup skipped: slot reference is unreadable'; return 0;
      }
      protected+=("${referenced#RELEASE=}")
    fi
  done
  mapfile -t releases < <(find -P "$root" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -t- -k2,2nr)
  for entry in "${releases[@]}"; do
    # Only generated release names; leave unrelated files and symlinks alone.
    [[ $entry =~ ^[0-9a-f]{40,64}-[0-9]+$ ]] || continue
    index=$((index + 1))
    (( index > 5 )) || continue
    for referenced in "${protected[@]}"; do
      [[ $root/$entry != "$referenced" ]] || continue 2
    done
    [[ ! -L $root/$entry ]] || continue
    rm -rf -- "$root/$entry"
  done
)