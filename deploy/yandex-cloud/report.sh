#!/usr/bin/env bash
# Installed as /usr/local/sbin/morfey-report. Read-only: it changes nothing on the machine.
#   sudo morfey-report            the last 24 hours in numbers: health, journal, evenings
#   sudo morfey-report 72         the same for the last 72 hours
#   sudo morfey-report evening    the last evening as text: the talk and the tale
# The numbers report holds no speech, names, addresses or keys. The evening report is the
# family's own text: the owner decides whom to show it to.
set -uo pipefail
[[ $EUID == 0 ]] || { echo 'Run with sudo'; exit 1; }
query() { runuser -u postgres -- psql -d morfey -X -q -v ON_ERROR_STOP=1 "$@"; }

if [[ ${1:-} == evening ]]; then
  echo '== Talk =='
  query -At -c "SELECT 'started ' || created_at || ', ' || status || ', ' || COALESCE(round(seconds::numeric)::text, '?') || ' s' || E'\n' || jsonb_pretty(transcript) || E'\nnotes: ' || COALESCE(jsonb_pretty(context_notes), 'none')
    FROM public.child_voice_sessions ORDER BY created_at DESC LIMIT 1"
  echo '== Tale =='
  query -At -c "SELECT '# ' || (s.data->>'title') || E'\n' || (s.data->>'summary') || E'\n\n' || string_agg('## ' || (scene->>'title') || E'\n' || (scene->>'text') || E'\n[sfx: ' || COALESCE(scene->>'sfx','') || ', ambience: ' || COALESCE(scene->>'ambience','none') || ']', E'\n\n' ORDER BY n)
    FROM (SELECT data FROM public.stories ORDER BY (data->>'createdAt') DESC LIMIT 1) s, jsonb_array_elements(s.data->'scenes') WITH ORDINALITY AS t(scene, n)
    GROUP BY s.data"
  exit 0
fi

hours=${1:-24}
[[ $hours =~ ^[0-9]+$ ]] || { echo 'Usage: morfey-report [hours] | morfey-report evening'; exit 1; }
port=$(cat /etc/morfey/active-port 2>/dev/null || echo '?')
release=$(sed -n 's/^RELEASE=//p' "/etc/morfey/$port.env" 2>/dev/null)
echo "== Morfey report, last $hours h, $(date -u +%FT%TZ) =="
echo "release: $(basename "${release:-unknown}" | cut -c1-12), port $port"
for unit in "morfey@$port" postgresql nginx morfey-backup.timer; do echo "$unit: $(systemctl is-active "$unit")"; done
echo "last backup: $(systemctl show morfey-backup.service -p Result --value), $(systemctl show morfey-backup.service -p ExecMainExitTimestamp --value)"
echo "load: $(cut -d' ' -f1-3 /proc/loadavg); memory: $(free -m | awk '/^Mem/ {print $3 "/" $2 " MB"}'); disk: $(df -h / | awk 'NR==2 {print $3 "/" $2 " (" $5 ")"}')"

echo; echo '== Journal =='
journalctl -u 'morfey@*' --since "-$hours hours" --no-pager -o short-iso \
  | grep -E 'Evening|Story stage|Story total|Model usage|Speech usage|Voice usage|narration failure|timed out|[Ee]rror|Started|Stopped' | tail -n 600

echo; echo '== Database =='
query -c "SELECT (SELECT count(*) FROM auth.users) AS accounts, (SELECT count(*) FROM public.stories) AS tales, (SELECT count(*) FROM public.child_voice_sessions) AS talks, pg_size_pretty(pg_database_size('morfey')) AS size"
echo 'Talks'
query -c "SELECT left(id::text, 8) AS talk, to_char(created_at, 'MM-DD HH24:MI:SS') AS started, status, round(seconds::numeric) AS seconds, jsonb_array_length(transcript) AS lines, knowledge_status AS memory
  FROM public.child_voice_sessions WHERE created_at > now() - make_interval(hours => $hours) ORDER BY created_at"
echo 'Tale requests'
query -c "SELECT left(id::text, 8) AS talk, to_char(created_at, 'MM-DD HH24:MI:SS') AS asked, status, round(extract(epoch FROM creating_at - created_at)::numeric, 1) AS wait_s, finished, scene, round(elapsed::numeric) AS played_s, playback_outcome AS outcome, left(story_id, 8) AS tale
  FROM public.sphere_story_requests WHERE created_at > now() - make_interval(hours => $hours) ORDER BY created_at"
echo 'Writing jobs'
query -c "SELECT to_char(started_at, 'MM-DD HH24:MI:SS') AS started, status, left(story_id, 8) AS tale, left(error, 60) AS error
  FROM public.generation_jobs WHERE started_at > now() - make_interval(hours => $hours) ORDER BY started_at"
echo 'Recordings'
query -c "SELECT left(story_id, 8) AS tale, scene, status, manual_retries AS retries, to_char(created_at, 'MM-DD HH24:MI:SS') AS at
  FROM public.story_narration WHERE created_at > now() - make_interval(hours => $hours) ORDER BY created_at, scene"
