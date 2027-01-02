#!/usr/bin/env bash
# Manual, locked, staged deploy. Never schedule this script on the serving VM.
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo'; exit 1; }
exec 9>/run/morfey-deploy.lock
flock -n 9 || { echo 'Another deployment is running'; exit 1; }
repo=/opt/morfey
command -v bun >/dev/null || { echo 'Install Bun before deploying'; exit 1; }
[[ $(node -p 'Number(process.versions.node.split(".")[0])') -ge 22 ]] || { echo 'Node.js 22+ is required'; exit 1; }
[[ -s /etc/letsencrypt/live/morfey.kids/fullchain.pem && -s /etc/letsencrypt/live/morfey.kids/privkey.pem ]] || { echo 'Existing TLS certificate is required; no certificate is requested'; exit 1; }
[[ -s /etc/morfey/app.env ]] || { echo 'Create /etc/morfey/app.env from the existing VM environment first'; exit 1; }
# Do not print credentials. Public browser settings must be present at build time too.
set -a; source /etc/morfey/app.env; set +a
for name in YANDEX_API_KEY YANDEX_FOLDER_ID PROXYAPI_KEY MEDIA_ENDPOINT MEDIA_BUCKET MEDIA_ACCESS_KEY_ID MEDIA_SECRET_ACCESS_KEY; do
  [[ -n ${!name:-} ]] || { echo "Missing setting: $name"; exit 1; }
done
# The database strings are read, never exported: the build and its tools do not see them, and
# the serving process receives only the application role's.
[[ -s /etc/morfey/db.env ]] || { echo 'Create /etc/morfey/db.env with the database connection strings first'; exit 1; }
database_url=$(sed -n 's/^DATABASE_URL=//p' /etc/morfey/db.env)
migration_url=$(sed -n 's/^DATABASE_MIGRATION_URL=//p' /etc/morfey/db.env)
[[ -n $database_url && -n $migration_url ]] || { echo 'Missing database connection strings in /etc/morfey/db.env'; exit 1; }
[[ ${AI_PROVIDER:-} == proxyapi ]] || { echo 'Set AI_PROVIDER=proxyapi for the VM; no fallback to Lovable'; exit 1; }
systemctl disable --now morfey-update.timer 2>/dev/null || true
if systemctl is-active --quiet morfey-update.service; then echo "Old update still running; deploy later"; exit 1; fi
# Leave the currently serving process and its working tree untouched.
git -C "$repo" fetch origin main
rev=$(git -C "$repo" rev-parse origin/main)
release="/opt/morfey-releases/${rev}-$(date +%s)"
mkdir -p "$release" /opt/morfey-assets /etc/morfey
chmod 755 /opt/morfey-releases /opt/morfey-assets "$release"
git -C "$repo" archive "$rev" | tar -x -C "$release"
cd "$release"
bun install --frozen-lockfile
# Music and effects are files of this release: refuse a build that lost any of them.
bun scripts/sync-sounds.mjs --check
bun run build:vm
[[ $(find dist-node/public/sounds -type f | wc -l) -eq $(find public/sounds -type f | wc -l) ]] || { echo 'Built release is missing sound files; old instance kept'; exit 1; }
# Read-only authenticated catalog check before starting or switching any instance.
bun deploy/yandex-cloud/check-models.ts
# Bring the schema up to date as its owner, then prove the application's own role can reach it.
# Changes are additive: the instance still serving keeps working against them.
DATABASE_MIGRATION_URL="$migration_url" bun db/apply.ts
DATABASE_URL="$database_url" bun deploy/yandex-cloud/check-db.ts
getent passwd morfey >/dev/null || useradd --system --home /nonexistent --shell /usr/sbin/nologin morfey
install -m 644 deploy/yandex-cloud/morfey@.service /etc/systemd/system/morfey@.service
systemctl daemon-reload
# If the previous instance is still draining, never overwrite it or kill it.
old=$(cat /etc/morfey/active-port 2>/dev/null || echo 3000)
if [[ $old == 3000 ]]; then new=3001; else new=3000; fi
if systemctl is-active --quiet "morfey@$new" || [[ $(systemctl show "morfey@$new" -p ActiveState --value) == deactivating ]]; then
  echo 'Previous instance is still finishing an evening; deploy later'; exit 1
fi
printf 'RELEASE=%s\nDATABASE_URL=%s\n' "$release" "$database_url" > "/etc/morfey/$new.env"
chmod 600 "/etc/morfey/$new.env"
systemctl start "morfey@$new"
ready=false
for i in $(seq 1 60); do
  if curl -fsS --max-time 2 "http://127.0.0.1:$new/healthz" >/dev/null; then ready=true; break; fi
  sleep 1
done
if [[ $ready != true ]] || ! curl -fsS --max-time 20 "http://127.0.0.1:$new/" >/dev/null \
  || ! curl -fsS --max-time 20 -o /dev/null "http://127.0.0.1:$new/sounds/sphere-bed.mp3"; then
  systemctl stop --no-block "morfey@$new"; echo 'Candidate failed; old instance kept'; exit 1
fi
# Append content-addressed assets: open pages from the old release still need them.
cp -an dist-node/public/assets/. /opt/morfey-assets/
chmod -R a+rX /opt/morfey-assets
# Sounds and icons keep their names between releases; nginx serves this shared copy and
# falls back to the application for anything absent.
mkdir -p /opt/morfey-public
cp -a dist-node/public/sounds dist-node/public/icons /opt/morfey-public/
cp -a dist-node/public/favicon.ico dist-node/public/favicon.png /opt/morfey-public/
chmod -R a+rX /opt/morfey-public
backup=/etc/nginx/morfey-upstream.conf.previous
# The site file is replaced only while it is still the exact copy an earlier release
# installed; a file edited by hand on the VM is never overwritten. TLS files are untouched.
site=/etc/nginx/sites-available/morfey
site_backup=/etc/morfey/nginx-site.previous
site_changed=false
previous_release=$(sed -n 's/^RELEASE=//p' "/etc/morfey/$old.env" 2>/dev/null || true)
if [[ -f $site ]] && ! cmp -s deploy/yandex-cloud/nginx.conf "$site"; then
  if [[ -n $previous_release && -f $previous_release/deploy/yandex-cloud/nginx.conf ]] \
    && cmp -s "$previous_release/deploy/yandex-cloud/nginx.conf" "$site"; then
    cp "$site" "$site_backup"
    install -m 644 deploy/yandex-cloud/nginx.conf "$site"
    site_changed=true
  else
    echo 'nginx site differs from the copy this project installed; left as is (static files keep coming from the app).'
  fi
fi
if [[ -f /etc/nginx/morfey-upstream.conf ]]; then cp /etc/nginx/morfey-upstream.conf "$backup"; fi
printf 'proxy_pass http://127.0.0.1:%s;\n' "$new" > /etc/nginx/morfey-upstream.conf
# Initial nginx installation is a separate reviewed step. No TLS configuration is replaced here.
if ! nginx -t || ! systemctl reload nginx; then
  [[ ! -f $backup ]] || cp "$backup" /etc/nginx/morfey-upstream.conf
  [[ $site_changed != true ]] || cp "$site_backup" "$site"
  systemctl stop --no-block "morfey@$new"; echo 'Switch rejected; old instance kept'; exit 1
fi
printf '%s\n' "$new" > /etc/morfey/active-port
systemctl enable "morfey@$new"
# Existing nginx worker connections finish under the previous process.
if systemctl is-active --quiet "morfey@$old"; then
  systemctl disable "morfey@$old"
  systemctl stop --no-block "morfey@$old"
else
  echo 'First transition: stop legacy morfey.service only after the owner finishes all evenings.'
fi
echo "Production candidate activated on port $new. Preserve the previous release for rollback."
# Cleanup must never invalidate either service slot or fail the activated deploy.
source "$release/deploy/yandex-cloud/prune-releases.sh"
prune_morfey_releases /opt/morfey-releases /etc/morfey "$release" || echo 'Release cleanup failed; active version kept'
# The nightly database copy runs the active release's code; bun is named by its full path
# because the timer's environment has no login PATH.
sed "s#__BUN__#$(command -v bun)#" "$release/deploy/yandex-cloud/backup.sh" > /usr/local/sbin/morfey-backup
chmod 755 /usr/local/sbin/morfey-backup
install -m 644 "$release/deploy/yandex-cloud/morfey-backup.service" "$release/deploy/yandex-cloud/morfey-backup.timer" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now morfey-backup.timer || echo 'Backup timer was not enabled; run sudo morfey-backup by hand'
# Keep the manual entry point current for subsequent deployments.
install -m 755 "$release/deploy/yandex-cloud/deploy.sh" /usr/local/sbin/morfey-deploy
