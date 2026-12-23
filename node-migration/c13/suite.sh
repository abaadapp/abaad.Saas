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
  bash servers.sh start > /dev/null; }
trap finish EXIT
bash servers.sh start > /dev/null
seed_c2() { run seed-c2 php c2/seed.php --big; php t4/oracle.php > /dev/null; }   # shops 2–7 of C2, read by c8 (and written nowhere else)
hook_c9() { for p in Providers/AppServiceProvider.php Support/Website/Domain/ManualDnsProvider.php; do f=$(basename $p); [ -f "$OUT/$f" ] || cp "laravel-ref/app/$p" "$OUT/$f"; echo "laravel-ref/app/$p" > "$OUT/$f.path"; done
  python3 c9/hooks.py; restart bash servers.sh start; }
own() { run "$ID" bash "$ID/run.sh"; }   # the owner's run.sh, unchanged
case "$ID" in
  c8) python3 c8/hooks.py; restart bash servers.sh start; seed_c2; own ;;
  c14) python3 c14/hooks.py; restart bash servers.sh start; own ;;   # opens Laravel's image gate in the reference; .env is put back at the end
  c9) hook_c9; own; pkill -u "$(id -u)" -f 'c9/stub.mjs' ;;
  c6) export ABAAD_PAYMOB_BASE=http://127.0.0.1:$((ABAAD_NODE_PORT + 1000)); restart bash servers.sh start; own ;;   # c6/run.sh asks for it: the local stub of Paymob
  c10) export MAIL_PORT=$((ABAAD_NODE_PORT - 734)); restart bash c10/servers.sh start
       run vectors node c10/vectors.mjs; for s in auth panel money backup matrix; do run "$s" node c10/$s.mjs; done ;;
  c5) run pages node c5/pages.mjs; run writes node c5/writes.mjs --quiet ;;
  c12) run routes node c12/routes.mjs --check; run writes node c12/writes.mjs --quiet ;;
  c15) run lint node c15/lint.mjs; run qr node c15/qr.mjs; run seed bash c15/db.sh seed; run parity node c15/parity.mjs; bash c15/db.sh restore > /dev/null ;;
  *) [ -f "$ID/run.sh" ] || { echo "unknown suite $ID"; exit 2; }; own ;;
esac
exit $fail
