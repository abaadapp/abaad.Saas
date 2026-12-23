#!/bin/bash
# لقطة قاعدة الفتحة (template) قبل بذور C2 وإعادتها — فلا تتسرّب بياناتها إلى خطوات T4..T5.
#   c2/db.sh seed    يوقف الخوادم، ينسخ القاعدة إلى <db>_c2keep، يبذر (وثوابت t4)، يشغّل
#   c2/db.sh restore يعيد القاعدة كما كانت ويحذف اللقطة
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; DB="$ABAAD_POC_DB"; KEEP="${DB}_c2keep"
case "$DB" in abaad|'') echo "refusing: $DB"; exit 2;; esac
sql() { "$PGBIN/psql" -d postgres -v ON_ERROR_STOP=1 -qAtc "$1"; }
has() { [ "$(sql "select 1 from pg_database where datname='$1'")" = 1 ]; }
swap() { sql "select pg_terminate_backend(pid) from pg_stat_activity where datname in ('$DB','$KEEP') and pid <> pg_backend_pid()" >/dev/null; }
case "${1:-}" in
  seed)
    bash servers.sh stop-keep-db >/dev/null; "$PGBIN/pg_ctl" -D "$POC/pg-data" status >/dev/null 2>&1 || "$PGBIN/pg_ctl" -D "$POC/pg-data" -w -l results/postgres.log start >/dev/null
    if has "$KEEP"; then swap; sql "drop database \"$DB\""; else swap; sql "alter database \"$DB\" rename to \"$KEEP\""; fi
    swap; sql "create database \"$DB\" template \"$KEEP\""
    php c2/seed.php --big; php t4/oracle.php >/dev/null; "$PGBIN/vacuumdb" -q -z -d "$DB"
    bash servers.sh start ;;
  restore)
    has "$KEEP" || { echo "لا لقطة"; exit 0; }
    bash servers.sh stop-keep-db >/dev/null; swap; sql "drop database \"$DB\""; sql "alter database \"$KEEP\" rename to \"$DB\""
    php t4/oracle.php >/dev/null; bash servers.sh start ;;
  *) echo "usage: db.sh seed|restore"; exit 2 ;;
esac
