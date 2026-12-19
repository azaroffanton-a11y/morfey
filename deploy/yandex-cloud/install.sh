#!/usr/bin/env bash
# Execute once on the existing VM. Never recreates the VM or requests a certificate.
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo'; exit 1; }
[[ -s /opt/morfey/.env ]] || { echo 'Existing VM environment not found'; exit 1; }
[[ -s /etc/letsencrypt/live/morfey.kids/fullchain.pem ]] || { echo 'Existing certificate not found; stop'; exit 1; }
# Review enabled sites for conflicting server_name before running this installer.
[[ ${MORFEY_NGINX_REVIEWED:-} == yes ]] || { echo 'Review nginx -T, then set MORFEY_NGINX_REVIEWED=yes. No changes made.'; exit 1; }
command -v bun >/dev/null || { echo 'Install Bun 1.4.5 first; no changes made'; exit 1; }
command -v node >/dev/null || exit 1
systemctl disable --now morfey-update.timer 2>/dev/null || true
# Wait for any already-running old update job to finish; do not cancel paid work.
if systemctl is-active --quiet morfey-update.service; then echo 'An old update is running; retry after it finishes'; exit 1; fi
mkdir -p /opt/morfey-tools /etc/morfey /opt/morfey-assets
chmod 700 /etc/morfey
if [[ ! -e /etc/morfey/app.env ]]; then install -m 600 /opt/morfey/.env /etc/morfey/app.env; fi
# Copy existing public settings under the exact names the application uses.
set -a; source /etc/morfey/app.env; set +a
pub=${SUPABASE_PUBLISHABLE_KEY:-${VITE_SUPABASE_PUBLISHABLE_KEY:-${VITE_SUPABASE_ANON_KEY:-}}}
url=${SUPABASE_URL:-${VITE_SUPABASE_URL:-}}
[[ -n $pub && -n $url ]] || { echo 'Missing public Cloud settings'; exit 1; }
# Public keys are not credentials; private keys are never copied into browser variables.
[[ -n ${SUPABASE_PUBLISHABLE_KEY:-} ]] || printf '\nSUPABASE_PUBLISHABLE_KEY=%s\n' "$pub" >> /etc/morfey/app.env
[[ -n ${SUPABASE_URL:-} ]] || printf '\nSUPABASE_URL=%s\n' "$url" >> /etc/morfey/app.env
[[ -n ${VITE_SUPABASE_PUBLISHABLE_KEY:-} ]] || printf '\nVITE_SUPABASE_PUBLISHABLE_KEY=%s\n' "$pub" >> /etc/morfey/app.env
[[ -n ${VITE_SUPABASE_URL:-} ]] || printf '\nVITE_SUPABASE_URL=%s\n' "$url" >> /etc/morfey/app.env
for name in YANDEX_API_KEY YANDEX_FOLDER_ID PROXYAPI_KEY; do
  [[ -n ${!name:-} ]] || { echo "Missing private setting: $name. Add it securely to /etc/morfey/app.env"; exit 1; }
done
[[ ${AI_PROVIDER:-} == proxyapi ]] || { echo 'Set AI_PROVIDER=proxyapi in the protected VM environment'; exit 1; }
git -C /opt/morfey archive origin/main deploy/yandex-cloud | tar -x -C /opt/morfey-tools
files=/opt/morfey-tools/deploy/yandex-cloud
install -m 755 "$files/deploy.sh" /usr/local/sbin/morfey-deploy
backup="/root/morfey-nginx-$(date +%s)"
cp -a /etc/nginx "$backup"
# This name must match the reviewed active site; do not replace unrelated sites.
[[ -e /etc/nginx/sites-enabled/morfey ]] || { echo 'Expected reviewed site /etc/nginx/sites-enabled/morfey not found; no nginx changes made'; exit 1; }
printf 'proxy_pass http://127.0.0.1:3000;\n' > /etc/nginx/morfey-upstream.conf
install -m 644 "$files/nginx.conf" /etc/nginx/sites-available/morfey
ln -sfn /etc/nginx/sites-available/morfey /etc/nginx/sites-enabled/morfey
if ! nginx -t; then
  cp -a "$backup"/. /etc/nginx/
  echo 'Configuration rejected and restored; no reload performed'; exit 1
fi
systemctl reload nginx
/usr/local/sbin/morfey-deploy
