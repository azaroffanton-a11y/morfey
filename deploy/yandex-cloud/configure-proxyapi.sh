#!/usr/bin/env bash
# Enter the provider key privately on the VM; do not put it in shell history.
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo'; exit 1; }
[[ -s /etc/morfey/app.env ]] || { echo 'Existing VM environment is required'; exit 1; }
IFS= read -r -s -p 'ProxyAPI key (hidden input): ' key
printf '\n'
[[ -n $key && $key != *[[:space:]\'\"\`\$\\]* ]] || { unset key; echo 'Invalid input; no settings changed'; exit 1; }
tmp=$(mktemp /etc/morfey/app.env.XXXXXX)
trap 'unset key; rm -f "$tmp"' EXIT
chmod 600 "$tmp"
# Keep all existing settings except the two being configured.
awk '!/^[[:space:]]*(export[[:space:]]+)?(AI_PROVIDER|PROXYAPI_KEY)=/' /etc/morfey/app.env > "$tmp"
printf '\nAI_PROVIDER=proxyapi\nPROXYAPI_KEY=%s\n' "$key" >> "$tmp"
unset key
chown root:root "$tmp"
mv "$tmp" /etc/morfey/app.env
echo 'ProxyAPI configured. Existing evenings remain on their current process until deployment.'
