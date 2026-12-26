#!/bin/bash
# C15 — قاعدةُ الأوراق: C2 ثمّ c15/seed.php، بلقطتين فيُعاد البذر في ثوانٍ.   c15/db.sh seed | restore
#   لقطة <db>_c15base = بعد بذور C2؛ وC2 نفسها تحفظ الأصل في <db>_c2keep وتعيده
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; DB="$ABAAD_POC_DB"; BASE="${DB}_c15base"
case "$DB" in abaad|'') echo "refusing: $DB"; exit 2;; esac
sql() { "$PGBIN/psql" -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }
has() { [ "$(sql "select 1 from pg_database where datname='$1'")" = 1 ]; }
kick() { sql "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('$DB','$BASE') and pid <> pg_backend_pid()" >/dev/null; }
case "${1:-}" in
  seed)
    if has "$BASE"; then kick; sql "drop database \"$DB\""; sql "create database \"$DB\" template \"$BASE\""
    else bash c2/db.sh seed; bash servers.sh stop-keep-db >/dev/null; kick; sql "create database \"$BASE\" template \"$DB\""; fi
    php c15/seed.php; "$PGBIN/vacuumdb" -q -z -d "$DB" ;;
  restore) bash servers.sh stop-keep-db >/dev/null; kick; if has "$BASE"; then sql "drop database \"$BASE\""; fi; bash c2/db.sh restore ;;
  *) echo "usage: db.sh seed|restore"; exit 2 ;;
esac
