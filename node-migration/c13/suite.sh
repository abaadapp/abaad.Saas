#!/bin/bash
# C13 — runs one worker's own checks inside a copy of the slot database: <id>/run.sh when it ships one, otherwise the commands its headers describe. Adds no check, removes none.
#   bash c13/suite.sh c5|c6|…|c15      exits 1 when any command exits non-zero
# The slot database is copied before (CREATE DATABASE … TEMPLATE) and swapped back after, so a suite that dies cannot leak rows into the next one.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; ID="$1"; OUT="results/c13/$ID"; mkdir -p "$OUT"; fail=0; DB="$ABAAD_POC_DB"; KEEP="${DB}_c13keep"
case "$DB" in abaad | '') echo "refusing: $DB"; exit 2 ;; esac
export T4_SESSION_OWNER=laravel
sql() { "$PGBIN/psql" -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }
kick() { sql "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('$DB','$KEEP') and pid <> pg_backend_pid()" > /dev/null; }
restart() { bash servers.sh stop-keep-db > /dev/null; "$@" > /dev/null; }
run() { local n="$1" t0=$SECONDS; shift; "$@" > "$OUT/$n.log" 2>&1; local c=$?
  if [ $c = 0 ]; then echo "PASS  $ID/$n ($((SECONDS - t0))s) $(tail -1 "$OUT/$n.log" | cut -c1-300)"; else fail=1; echo "FAIL  $ID/$n exit=$c ($((SECONDS - t0))s) $OUT/$n.log"; grep -vE '^(PASS|ok) ' "$OUT/$n.log" | tail -60 | cut -c1-900; fi; }
bash servers.sh stop-keep-db > /dev/null; kick
[ "$(sql "select 1 from pg_database where datname='$KEEP'")" = 1 ] && { sql "drop database \"$DB\"" && sql "alter database \"$KEEP\" rename to \"$DB\""; echo "# restored a snapshot left by an interrupted run"; }
sql "create database \"$KEEP\" template \"$DB\"" || exit 1
cp laravel-ref/.env "$OUT/env.keep"; chmod 600 "$OUT/env.keep"
finish() { bash servers.sh stop-keep-db > /dev/null; kick; sql "drop database \"$DB\"" && sql "alter database \"$KEEP\" rename to \"$DB\""
  cat "$OUT/env.keep" > laravel-ref/.env; rm -f "$OUT/env.keep"
  for f in AppServiceProvider.php ManualDnsProvider.php; do [ -f "$OUT/$f" ] && cp "$OUT/$f" "$(cat "$OUT/$f.path")"; done
  [ -f "$OUT/laravel.tgz" ] && { rm -f laravel-ref/app/Support/RecoveryDoor.php laravel-ref/app/Support/RestoreIsolation.php laravel-ref/app/Casts/PermissionList.php; tar xzf "$OUT/laravel.tgz" -C laravel-ref; (cd laravel-ref && composer dump-autoload -q 2> /dev/null); rm -f "$OUT/laravel.tgz"; }
  [ -f "$OUT/en.keep" ] && { cat "$OUT/en.keep" > ../lang/en.json; rm -f "$OUT/en.keep"; (cd server && node scripts/prepare-lang.mjs > /dev/null); }
  [ -f "$OUT/server.env.keep" ] && mv "$OUT/server.env.keep" server/.env
  git checkout -q server/vite.config.ts server/start server/config 2> /dev/null
  bash servers.sh start > /dev/null; }
trap finish EXIT
bash servers.sh start > /dev/null
hook_c9() { for p in Providers/AppServiceProvider.php Support/Website/Domain/ManualDnsProvider.php; do f=$(basename $p); [ -f "$OUT/$f" ] || cp "laravel-ref/app/$p" "$OUT/$f"; echo "laravel-ref/app/$p" > "$OUT/$f.path"; done
  git checkout -q server/vite.config.ts   # c8's hook leaves its one host there
  python3 c9/hooks.py
  # Vite's development server refuses every host it does not know; c9/front.mjs asks as the shops' own domains. Put back in finish().
  python3 -c "p='server/vite.config.ts'; s=open(p).read(); open(p,'w').write(s if 'allowedHosts' in s else s.replace('  resolve: {\n', '  server: { allowedHosts: true },\n  resolve: {\n', 1))"
  restart bash servers.sh start; }
# servers.sh waits a fixed nine seconds; on a loaded machine that is too short and the owner's first check says «not registered»
ready() { for i in $(seq 1 60); do [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/expenses")" = 419 ] && [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$ABAAD_LARAVEL_PORT/login")" = 200 ] && return; sleep 2; done; echo "# servers not ready after two minutes"; }
export NODE_OPTIONS="${NODE_OPTIONS:-} --import $POC/c13/net_retry.mjs"   # every suite's client: no idle socket left to go stale (c2 and c7 stopped on that); it leaves the server's own process alone
own() { ready; run "$ID" bash "$ID/run.sh"; }   # the owner's run.sh, unchanged
case "$ID" in
  c8) python3 c8/hooks.py; restart bash servers.sh start; own ;;
  c14) python3 c14/hooks.py; restart bash servers.sh start; own ;;   # opens Laravel's image gate in the reference; .env is put back at the end
  c14conv) export C16_PYTHON="${C16_PYTHON:-$HOME/venv/bin/python}" ABAAD_PDF_CHROMIUM="${ABAAD_PDF_CHROMIUM:-/opt/pw-browsers/chromium_headless_shell}" ABAAD_PDF_NO_SANDBOX=1; hook_c9; ready; run "$ID" bash c14/conversations/run.sh; bash c16/up.sh stop > /dev/null 2>&1 ;;   # its own hooks write .env and AppServiceProvider: both put back in finish()
  c9) hook_c9; own; for p in $(pgrep -u "$(id -u)" -f 'c9/stub.mjs'); do case "$(readlink /proc/$p/cwd)" in "$POC"*) kill $p ;; esac; done ;;   # this slot's own, not a neighbour's
  c6) export QUEUE_CONNECTION=database ABAAD_PAYMOB_BASE=http://127.0.0.1:$((ABAAD_NODE_PORT + 1000)); restart bash servers.sh start; own ;;   # c6/run.sh asks for it: the local stub of Paymob
  c15) export ABAAD_PDF_PARALLEL=1 ABAAD_PDF_IDLE_MS=300000 ABAAD_PDF_CHROMIUM="${ABAAD_PDF_CHROMIUM:-/opt/pw-browsers/chromium_headless_shell}" ABAAD_PDF_NO_SANDBOX=1 C15_PYTHON="${C15_PYTHON:-$HOME/venv/bin/python}"; cp server/.env "$OUT/server.env.keep"; python3 c15/hooks.py; restart bash servers.sh start; own; bash c15/db.sh restore > /dev/null 2>&1 ;;
  c5) export QUEUE_CONNECTION=database; restart bash servers.sh start; own ;;   # production's setting (.env.example); setup.sh puts sync in the reference, where the mail job leaves no row
  c2) export NODE_OPTIONS="--experimental-transform-types --import $POC/c13/net_retry.mjs"; own ;;   # links_c2 imports C15's runtime, whose classes use parameter properties: plain `node` cannot load them
  c16) export C16_PYTHON="${C16_PYTHON:-$HOME/venv/bin/python}" ABAAD_PDF_CHROMIUM="${ABAAD_PDF_CHROMIUM:-/opt/pw-browsers/chromium_headless_shell}" ABAAD_PDF_NO_SANDBOX=1; hook_c9; python3 c16/hooks.py; restart true; bash c16/up.sh start; own; bash c16/up.sh stop > /dev/null 2>&1 ;;
  c12) cp server/.env "$OUT/server.env.keep"; export ABAAD_PDF_CHROMIUM="${ABAAD_PDF_CHROMIUM:-/opt/pw-browsers/chromium_headless_shell}" ABAAD_PDF_NO_SANDBOX=1; python3 c12/hooks.py; restart bash servers.sh start; own ;;   # the queue, Meta's closed port and the synthetic keys its scenarios expect
  c10) tar czf "$OUT/laravel.tgz" -C laravel-ref app lang; cp ../lang/en.json "$OUT/en.keep"; python3 c10/hooks.py; own ;;   # compares with Laravel PLUS C10's four security fixes (c10/laravel-fix.patch, not in main): only inside this step
  c11) F=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1; [ -f $F ] && export C11_FAKETIME="${C11_FAKETIME:-$F}"   # the system's own: the harness copy is built for another C library and `node` refuses it
    [ -f /opt/abaad-harness/faketime/lib/libfaketime.so.1 ] && export C11_FAKETIME="${C11_FAKETIME:-/opt/abaad-harness/faketime/lib/libfaketime.so.1}"; own ;;
  c13limits) hook_c9; ready; run login node c13/login_burst.mjs; run audit node c12/throttle_audit.mjs; run burst node c12/throttle_audit.mjs --burst; curl -s -m 2 -o /dev/null http://127.0.0.1:$C9_STUB_PORT/__calls || { nohup node c9/stub.mjs > /dev/null 2>&1 & sleep 1; }; run flood node c9/flood.mjs ;;   # request limits on the whole system, one by one and all at once
  c13origin) hook_c9; ready; run same-origin node c13/same_origin.mjs ;;   # the shops' own hosts need c9's hook
  c13closed) hook_c9; ready; curl -s -m 2 -o /dev/null http://127.0.0.1:${C9_STUB_PORT:-8980}/__calls || { nohup node c9/stub.mjs > /dev/null 2>&1 & sleep 1; }   # one of the doors asks the stub of Paymob
    run policy-doors node c13/policy_doors.mjs ;;   # every policy key written in the shop's settings, and the closed doors stay closed in both
  # what is bound to a host name: the customer portal of RIBBON, and a shop's own domain with its switch on
  c13domains) hook_c9; ready; curl -s -m 2 -o /dev/null http://127.0.0.1:${C9_STUB_PORT:-8980}/__calls || { nohup node c9/stub.mjs > /dev/null 2>&1 & sleep 1; }
    run portal node c9/portal.mjs; run own-domain bash c9/custom_domains.sh; python3 c8/hooks.py > /dev/null; bash c8/db.sh seed > "$OUT/c8seed.log" 2>&1; run my node c8/writes.mjs my/; bash c8/db.sh restore > /dev/null 2>&1
    bash c15/db.sh seed > "$OUT/c15seed.log" 2>&1; bash servers.sh start > /dev/null; run papers node c15/portal.mjs; bash c15/db.sh restore > /dev/null 2>&1 ;;
  *) [ -f "$ID/run.sh" ] || { echo "unknown suite $ID"; exit 2; }; own ;;
esac
exit $fail
