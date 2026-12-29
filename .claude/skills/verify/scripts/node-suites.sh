#!/usr/bin/env bash
# Runs suites of node-migration/run-all.sh, each from the same clean database. Called by `verify.py node`, as the user abaad.
# One after another on one database they collide: c5's seed meets the invoices that t3c left. Prints one line a suite.
cd /home/abaad/work/verify || exit 1
source node-migration/env.sh || exit 1
CLEAN=${ABAAD_POC_DB}_clean; fail=0
case "$ABAAD_POC_DB" in abaad | '') echo "refused: $ABAAD_POC_DB"; exit 2 ;; esac
sql() { "$PGBIN/psql" -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }
[ "$(sql "select 1 from pg_database where datname = '$CLEAN'")" = 1 ] || { echo "no clean database: run node-setup.sh again"; exit 1; }
clean() {
  bash node-migration/servers.sh stop-keep-db > /dev/null
  sql "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('$ABAAD_POC_DB', '$CLEAN')" > /dev/null
  sql "drop database if exists \"${ABAAD_POC_DB}_c13keep\"" 2> /dev/null; sql "drop database if exists \"$ABAAD_POC_DB\"" 2> /dev/null
  sql "create database \"$ABAAD_POC_DB\" template \"$CLEAN\"" || exit 1
  git checkout -q -- node-migration lang                      # what a stopped suite had changed for its run
  bash node-migration/servers.sh start > /dev/null
}
trap 'clean' EXIT
for s in "$@"; do
  clean; t=$SECONDS
  out=$(bash node-migration/run-all.sh --targeted "$s" 2>&1); code=$?
  line=$(grep -E "^(PASS|FAIL|SKIP) +$s( |$)" <<< "$out" | tail -1)
  echo "${line:-FAIL  $s  (no result)}  $((SECONDS - t))s"
  if [ $code -ne 0 ] || [[ "$line" != PASS* ]]; then fail=1; grep -vE '^(PASS|ok)' <<< "$out" | tail -5; grep -E '^FAIL|✗' "node-migration/results/$s.log" 2> /dev/null | cut -c1-300 | head -12; fi
done
exit $fail
