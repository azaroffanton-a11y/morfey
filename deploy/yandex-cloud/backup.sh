#!/usr/bin/env bash
# Installed as /usr/local/sbin/morfey-backup. Runs the copy with the code of the release that
# is serving now; the settings come from the unit (or from the caller's environment).
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo'; exit 1; }
if [[ -z ${DATABASE_MIGRATION_URL:-} ]]; then
  set -a; source /etc/morfey/app.env; source /etc/morfey/db.env; set +a
fi
port=$(cat /etc/morfey/active-port)
release=$(sed -n 's/^RELEASE=//p' "/etc/morfey/$port.env")
[[ -d $release ]] || { echo 'No active release found'; exit 1; }
cd "$release"
exec __BUN__ deploy/yandex-cloud/backup-db.ts
