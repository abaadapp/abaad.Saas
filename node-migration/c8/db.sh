#!/bin/bash
# C8 — بذورُ القسم على لقطةٍ من قاعدة الفتحة وإعادتُها كما كانت. يكفيه مسارٌ خارجٌ لتوّه من setup.sh.
#   c8/db.sh seed     القاعدةُ ⇐ ‎<db>_c8keep‎، ثمّ بذورُ C2 (إن غابت) فبذورُ C8، ثمّ الخوادم
#                     C8_FOREIGN=1: ومعها صفوفٌ لغيرنا بمفاتيحنا (c8/foreign.sql) تُثبت الاستقلال
#   c8/db.sh restore  يعيد القاعدة كما كانت ويحذف اللقطة
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; DB="$ABAAD_POC_DB"; KEEP="${DB}_c8keep"
case "$DB" in abaad|'') echo "refusing: $DB"; exit 2;; esac
sql() { "$PGBIN/psql" -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }
has() { [ "$(sql "select 1 from pg_database where datname='$1'")" = 1 ]; }
free() { sql "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('$DB','$KEEP') and pid <> pg_backend_pid()" >/dev/null; }
case "${1:-}" in
  seed)
    bash servers.sh stop-keep-db >/dev/null; "$PGBIN/pg_isready" -q || "$PGBIN/pg_ctl" -D "$POC/pg-data" -w -l results/postgres.log start >/dev/null
    free; if has "$KEEP"; then sql "drop database \"$DB\""; else sql "alter database \"$DB\" rename to \"$KEEP\""; fi
    free; sql "create database \"$DB\" template \"$KEEP\""
    [ "$("$PGBIN/psql" -d "$DB" -Atc 'select count(*) from businesses where id = 7')" = 1 ] || php c2/seed.php --big
    [ -z "${C8_FOREIGN:-}" ] || "$PGBIN/psql" -d "$DB" -v ON_ERROR_STOP=1 -q -f c8/foreign.sql >/dev/null
    php t4/oracle.php >/dev/null; php c8/seed.php; "$PGBIN/vacuumdb" -q -z -d "$DB"
    bash servers.sh start ;;
  restore)
    has "$KEEP" || { echo "لا لقطة"; exit 0; }
    bash servers.sh stop-keep-db >/dev/null; free; sql "drop database \"$DB\""; sql "alter database \"$KEEP\" rename to \"$DB\""
    php t4/oracle.php >/dev/null; bash servers.sh start ;;
  *) echo "usage: db.sh seed|restore"; exit 2 ;;
esac
