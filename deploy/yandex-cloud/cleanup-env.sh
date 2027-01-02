#!/usr/bin/env bash
# One-time cleanup after moving production to its own backend. No live process is stopped.
# Keep the operational settings; remove only the obsolete managed-cloud credentials.
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo'; exit 1; }
file=/etc/morfey/app.env
[[ -s $file ]] || { echo 'No application environment found'; exit 1; }
tmp=$(mktemp /etc/morfey/app.env.XXXXXX)
trap 'rm -f "$tmp"' EXIT
chmod 600 "$tmp"
awk '!/^[[:space:]]*(export[[:space:]]+)?(VITE_SUPABASE_[A-Z_]+|SUPABASE_[A-Z_]+|LOVABLE_API_KEY)=/' "$file" > "$tmp"
chown root:root "$tmp"
mv "$tmp" "$file"
# Remove the obsolete scheduler only when no old update is running.
if systemctl is-active --quiet morfey-update.service; then
  echo 'Old update is running; scheduler files kept. Retry after it ends.'
else
  systemctl disable --now morfey-update.timer 2>/dev/null || true
  rm -f /etc/systemd/system/morfey-update.timer /etc/systemd/system/morfey-update.service
  systemctl daemon-reload
fi
echo 'Obsolete cloud settings removed. Active service and TLS unchanged.'
