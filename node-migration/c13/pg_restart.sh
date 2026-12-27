#!/bin/bash
# PostgreSQL is stopped and started again under the running Node server: the same processes stay, and pages answer afterwards.
#   bash node-migration/c13/pg_restart.sh      run it alone: anything else on the same pg-data loses its connections
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; bash servers.sh start > /dev/null 2>&1; pg() { "$PGBIN/pg_ctl" -D "$POC/pg-data" "$@" > /dev/null; }
code() { curl -s -m 20 -o /dev/null -w '%{http_code} ' "http://127.0.0.1:$ABAAD_NODE_PORT/login"; }
pids() { pgrep -f "bin/server.ts|ace serve" | while read -r p; do [ "$(readlink "/proc/$p/cwd")" = "$POC/server" ] && echo -n "$p "; done; }
before=$(for _ in 1 2 3 4 5 6; do code & done; wait); was=$(pids)
pg -m fast stop; sleep 1; down=$(code); pg -l "$POC/results/postgres.log" -w start; sleep 2
after="$(code)$(code)$(code)"; now=$(pids)
echo "before: $before| down: $down| after: $after| processes: $was→ $now"
[ -n "$was" ] && [ "$was" = "$now" ] && [ "$after" = '200 200 200 ' ] && [ "$down" = '500 ' ] && echo "C13-PG-RESTART PASS" || { echo "C13-PG-RESTART FAIL"; exit 1; }
