#!/bin/bash
# C13 — runs one worker's own checks (those that ship no <id>/run.sh) exactly as the worker's headers describe them; adds no check, removes none.
#   bash c13/suite.sh c5|c6|c7|c8|c9|c10|c11|c12|c15      exits 1 when any command exits non-zero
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
case "$ID" in
  c5) run pages node c5/pages.mjs; run writes node c5/writes.mjs --quiet ;;
  c6) run map node c6/map.mjs --check; run vectors node c6/vectors.mjs; run writes node c6/writes.mjs --quiet ;;
  c7) run seed node c7/seed.mjs; run pages node c7/pages.mjs; for s in ledger payroll receivables; do run "$s" node c7/run-scenarios.mjs $s; done
      run closed node c7/run-scenarios.mjs closed --closed "${C13_CLOSED:-2026-11-30}" ;;
  c8) run seed-c2 php c2/seed.php --big; php t4/oracle.php > /dev/null   # c8/world.mjs reads shop 7 and the c2-* users, which only C2's seed writes
      run routes node c8/routes.mjs --check; run pages node c8/pages.mjs; run writes node c8/writes.mjs --quiet ;;
  c9) for p in Providers/AppServiceProvider.php Support/Website/Domain/ManualDnsProvider.php; do f=$(basename $p); [ -f "$OUT/$f" ] || cp "laravel-ref/app/$p" "$OUT/$f"; echo "laravel-ref/app/$p" > "$OUT/$f.path"; done
      python3 c9/hooks.py; restart bash servers.sh start; node c9/stub.mjs > "$OUT/stub.log" 2>&1 & STUB=$!; sleep 1
      run pages node c9/pages.mjs; run writes node c9/writes.mjs --quiet; kill $STUB ;;
  c10) restart bash c10/servers.sh start; run auth node c10/auth.mjs ;;
  c11) run pages node c11/pages.mjs; run writes node c11/writes.mjs --quiet ;;
  c12) run writes node c12/writes.mjs --quiet ;;
  c15) run parity node c15/parity.mjs ;;
  *) echo "unknown suite $ID"; exit 2 ;;
esac
exit $fail
