#!/bin/bash
# ABAAD — restore check, ON THE SERVER ONLY. Proves one thing: the CONTENT of the database can be restored into an empty database.
#
# It does NOT prove that an encrypted backup file can be decrypted — the server never holds the private key, so that is a different test
# (see DAILY-BACKUP-SERVER-PLAN-AR.md). This script says so in its own output.
#
# How: a live pg_dump is piped straight into pg_restore, which writes into a TEMPORARY database with its own name. No dump file is ever
# written (nothing in RAM-disk, nothing on disk, nothing unencrypted left behind). The live database is only READ. The app is not pointed
# at the temporary database, no app service is started, and the temporary database is dropped on every exit — and checked to be gone.
# Then every table's row count in the copy is compared with the live one — at the SAME instant: a snapshot is exported first, pg_dump reads
# that snapshot, and the live counts are taken under it too, so customers' transactions during the run cause no false differences (exact equality).
# The temporary database refuses every connection but the superuser's (CONNECT revoked from PUBLIC) and its name is unknown to the app.
# A watchdog stops the run if production load or free memory crosses a limit (START_LOAD_PCT / ABORT_LOAD_PCT of the CPU count, MIN_MEM_MB / ABORT_MEM_MB).
#
# Safety: one run at a time (lock); refuses when free disk < 2x the database + 1 GB, or free memory is under MIN_MEM_MB;
# nice/ionice so the app is not starved; peak load, peak memory use and disk used are measured and printed.
# Result, one line:  /var/log/abaad-restore-check.status   ("OK ..." or "FAIL <step> <reason> <utc>")
set -uo pipefail
umask 077
APP_DIR="${APP_DIR:-/var/www/abaad}"
OUT="${OUT:-/var/backups/abaad}"
LOG="${LOG:-/var/log/abaad-backup.log}"
STATUS="${STATUS:-/var/log/abaad-restore-check.status}"
DB_AS="${DB_AS:-postgres}"                 # tests: DB_AS=- runs the pg tools as the caller
MIN_MEM_MB="${MIN_MEM_MB:-300}"
ABORT_MEM_MB="${ABORT_MEM_MB:-150}"
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"
now() { date -u '+%F %T'; }
mkdir -p "$(dirname "$LOG")" "$(dirname "$STATUS")" "$OUT"
as_pg() { if [ "$DB_AS" = "-" ]; then "$@"; else sudo -u "$DB_AS" "$@"; fi; }
TMPDB=""; RTROLE=""; SAMPLER=""; HOLDER=""; HOLDFIFO=""; LOCK="$OUT/.restore-lock"; HAVE_LOCK=0
finish() {
    local rc=$?
    [ -n "$SAMPLER" ] && kill "$SAMPLER" 2>/dev/null
    if [ -n "$HOLDER" ]; then printf "COMMIT;\n\\q\n" >&4 2>/dev/null; exec 4>&- 2>/dev/null; kill "$HOLDER" 2>/dev/null; fi
    [ -n "$HOLDFIFO" ] && rm -rf "$HOLDFIFO"
    if [ -n "$TMPDB" ]; then
        as_pg dropdb --if-exists "$TMPDB" >/dev/null 2>&1
        if [ "$(as_pg psql -XAtq -d postgres -c "select count(*) from pg_database where datname='$TMPDB'" 2>/dev/null)" != "0" ]; then
            printf 'FAIL cleanup the temporary database %s could NOT be dropped — drop it by hand %s\n' "$TMPDB" "$(now)" > "$STATUS"
            printf '%s RESTORECHECK FAIL step=cleanup reason=temp db %s not dropped\n' "$(now)" "$TMPDB" >> "$LOG"; rc=1
        fi
    fi
    [ -z "$RTROLE" ] || as_pg psql -XAtq -d postgres -c "DROP ROLE IF EXISTS \"$RTROLE\"" </dev/null >/dev/null 2>&1
    [ "$HAVE_LOCK" = 1 ] && rmdir "$LOCK" 2>/dev/null
    exit $rc
}
trap finish EXIT INT TERM
bad() { printf 'FAIL %s %s %s\n' "$1" "$2" "$(now)" > "$STATUS"; printf '%s RESTORECHECK FAIL step=%s reason=%s\n' "$(now)" "$1" "$2" >> "$LOG"; printf 'FAIL (%s): %s\n' "$1" "$2" >&2; exit 1; }

mkdir "$LOCK" 2>/dev/null || bad lock "another restore check holds $LOCK"
HAVE_LOCK=1
if [ -z "${DB:-}" ]; then
    grep -q '^DB_CONNECTION=pgsql' "$APP_DIR/.env" 2>/dev/null || bad database "the app is not on PostgreSQL"
    DB="$(grep '^DB_DATABASE=' "$APP_DIR/.env" | cut -d= -f2 | tr -d '"'"'"' ')"
fi
[[ "$DB" =~ ^[A-Za-z0-9_]+$ ]] || bad database "unexpected database name"

size="$(as_pg psql -XAtq -d "$DB" -c "select pg_database_size(current_database())" 2>/dev/null)" || bad database "cannot read the live database size"
datadir="$(as_pg psql -XAtq -d postgres -c "show data_directory" 2>/dev/null)"; [ -d "$datadir" ] || datadir="$OUT"
free_kb="$(df -Pk "$datadir" | awk 'NR==2{print $4}')"
need_kb=$(( (size * 2) / 1024 + 1048576 ))
[ "$free_kb" -gt "$need_kb" ] || bad space "free ${free_kb} KB under the ${need_kb} KB needed (2x the database + 1 GB)"
if [ -r /proc/meminfo ]; then
    mem_mb="$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)"
    [ "$mem_mb" -ge "$MIN_MEM_MB" ] || bad memory "only ${mem_mb} MB available (minimum $MIN_MEM_MB)"
fi

ncpu="$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 1)"
START_LOAD_PCT="${START_LOAD_PCT:-70}"; ABORT_LOAD_PCT="${ABORT_LOAD_PCT:-100}"   # of the CPU count, 1-minute load
load100() { awk '{printf "%d", $1*100}' /proc/loadavg 2>/dev/null || uptime | sed 's/.*load averages*: *//' | awk '{gsub(",","."); printf "%d", $1*100}'; }
l0="$(load100)"; [ "${l0:-0}" -le $(( ncpu * START_LOAD_PCT )) ] || bad load "load $(awk -v l="$l0" 'BEGIN{printf "%.2f", l/100}') is above ${START_LOAD_PCT}% of $ncpu CPU(s) — not starting"

TMPDB="abaad_restorecheck_$(date -u +%Y%m%d%H%M%S)"
[ "$TMPDB" != "$DB" ] || bad database "temporary name equals the live name"
used_before_kb="$(df -Pk "$datadir" | awk 'NR==2{print $3}')"
peak="$(mktemp "${TMPDIR:-/tmp}/abaad-rc-peak.XXXXXX")"; echo "0 0" > "$peak"; rm -f "$peak.pp" "$peak.abort"
(
    pl=0; pm=0
    while :; do
        l="$(load100)"
        m=0; av=999999; if [ -r /proc/meminfo ]; then m="$(awk '/MemTotal/{t=$2}/MemAvailable/{a=$2}END{print int((t-a)/1024)}' /proc/meminfo)"; av="$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)"; fi
        [ "${l:-0}" -gt "$pl" ] && pl="$l"; [ "${m:-0}" -gt "$pm" ] && pm="$m"
        echo "$pl $pm" > "$peak"
        if [ -f "$peak.pp" ] && { [ "${l:-0}" -gt $(( ncpu * ABORT_LOAD_PCT )) ] || [ "$av" -lt "$ABORT_MEM_MB" ]; }; then
            echo "load=$l mem_available_mb=$av" > "$peak.abort"
            pp="$(cat "$peak.pp")"; pkill -P "$pp" 2>/dev/null; kill "$pp" 2>/dev/null
        fi
        sleep "${SAMPLE_SECS:-2}"
    done
) & SAMPLER=$!
t0="$(date +%s)"

# the copy belongs to a throwaway role with no rights: what the dump runs (an index or a default calling a function) runs as it
RTROLE="abaad_rt_${TMPDB##*_}"
as_pg psql -XAtq -d postgres -c "CREATE ROLE \"$RTROLE\" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS" </dev/null >/dev/null 2>&1 || { RTROLE=""; bad create "cannot create the throwaway role"; }
as_pg createdb -O "$RTROLE" "$TMPDB" </dev/null 2>/dev/null || bad create "cannot create the temporary database $TMPDB"
# nobody but a superuser can connect to it: the app's role and every customer-facing role are refused
as_pg psql -XAtq -d postgres -c "REVOKE CONNECT ON DATABASE \"$TMPDB\" FROM PUBLIC" </dev/null >/dev/null 2>&1 || bad isolation "could not revoke CONNECT on the temporary database"
APP_USER="$(grep '^DB_USERNAME=' "$APP_DIR/.env" 2>/dev/null | cut -d= -f2 | tr -d '"'"'"' ')"
if [ -n "$APP_USER" ]; then
    [ "$(as_pg psql -XAtq -d postgres -c "select has_database_privilege('$APP_USER', '$TMPDB', 'CONNECT')" 2>/dev/null)" = "f" ] \
        || bad isolation "the app's database role ($APP_USER) could connect to the temporary database — stopped before restoring anything"
fi

# one consistent instant: export a snapshot, hold it open, dump AND count the live tables under it
HOLDFIFO="$(mktemp -d "${TMPDIR:-/tmp}/abaad-rc-hold.XXXXXX")"; mkfifo "$HOLDFIFO/in"
as_pg psql -XAtq -d "$DB" < "$HOLDFIFO/in" > "$HOLDFIFO/out" 2>&1 & HOLDER=$!
exec 4> "$HOLDFIFO/in"
printf 'BEGIN ISOLATION LEVEL REPEATABLE READ;\nSELECT pg_export_snapshot();\n' >&4
SNAP=""; for _ in $(seq 1 50); do SNAP="$(head -1 "$HOLDFIFO/out" 2>/dev/null)"; [ -n "$SNAP" ] && break; sleep 0.2; done
[[ "$SNAP" =~ ^[0-9A-F-]+$ ]] || bad snapshot "could not export a consistent snapshot of the live database"

PRE=(); command -v ionice >/dev/null 2>&1 && PRE=(nice -n 19 ionice -c3)
# no file anywhere: the dump streams from the live database into the temporary one
err="$(mktemp "${TMPDIR:-/tmp}/abaad-rc-err.XXXXXX")"
if [ "$DB_AS" = "-" ]; then PG=(); else PG=(sudo -u "$DB_AS"); fi
{ sleep "${TEST_STREAM_DELAY:-0}"; ${PRE[@]+"${PRE[@]}"} ${PG[@]+"${PG[@]}"} pg_dump -Fc --no-password --snapshot="$SNAP" "$DB" </dev/null \
    | ${PRE[@]+"${PRE[@]}"} ${PG[@]+"${PG[@]}"} pg_restore --no-owner --no-privileges --exit-on-error --role="$RTROLE" -d "$TMPDB"; } 2>"$err" &
PP=$!; echo "$PP" > "$peak.pp"
wait "$PP"; prc=$?
rm -f "$peak.pp"
if [ -f "$peak.abort" ]; then a="$(cat "$peak.abort")"; rm -f "$err" "$peak.abort"; bad aborted "stopped to protect production ($a)"; fi
[ "$prc" -eq 0 ] || { m="$(head -c 200 "$err" | tr '\n' ' ')"; rm -f "$err"; bad restore "the dump/restore stream failed: $m"; }
rm -f "$err"

COUNTSQL="select tablename, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', schemaname, tablename), false, true, '')))[1]::text::bigint from pg_tables where schemaname='public' order by 1"
counts() { as_pg psql -XAtq -d "$1" -F $'\t' -c "SET ROLE \"$RTROLE\"" -c "$COUNTSQL"; }
live="$(printf 'BEGIN ISOLATION LEVEL REPEATABLE READ;\nSET TRANSACTION SNAPSHOT '"'%s'"';\n%s;\nCOMMIT;\n' "$SNAP" "$COUNTSQL" | as_pg psql -XAtq -d "$DB" -F $'\t')"
copy="$(counts "$TMPDB")"
[ -n "$copy" ] && [ -n "$live" ] || bad compare "no tables read (live or restored)"
nlive="$(printf '%s\n' "$live" | wc -l | tr -d ' ')"; ncopy="$(printf '%s\n' "$copy" | wc -l | tr -d ' ')"
[ "$nlive" = "$ncopy" ] || bad compare "tables: live $nlive, restored $ncopy"
diffs="$(diff <(printf '%s\n' "$live" | sort) <(printf '%s\n' "$copy" | sort) | grep '^[<>]' | head -6 | tr '\t\n' ': ')"
[ -z "$diffs" ] || bad compare "row counts differ at the same instant: $diffs"
rows="$(printf '%s\n' "$copy" | awk -F'\t' '{s+=$2} END{print s+0}')"
last_live="$(as_pg psql -XAtq -d "$DB" -c "select max(migration) from migrations" 2>/dev/null)"
last_copy="$(as_pg psql -XAtq -d "$TMPDB" -c "SET ROLE \"$RTROLE\"" -c "select max(migration) from migrations" 2>/dev/null)"
[ "$last_live" = "$last_copy" ] || bad compare "last migration: live '$last_live', restored '$last_copy'"

secs=$(( $(date +%s) - t0 )); read -r pl pm < "$peak"; rm -f "$peak"
used_after_kb="$(df -Pk "$datadir" | awk 'NR==2{print $3}')"
msg="OK tables=$ncopy rows=$rows seconds=$secs peak_load=$(awk -v l="$pl" 'BEGIN{printf "%.2f", l/100}') peak_mem_used_mb=$pm disk_used_during_mb=$(( (used_after_kb - used_before_kb) / 1024 )) content-restorable (decryption NOT tested)"
printf '%s %s\n' "$msg" "$(now)" > "$STATUS"
printf '%s RESTORECHECK %s\n' "$(now)" "$msg" >> "$LOG"
printf '%s\nThis proves the database CONTENT restores into an empty database. It does NOT prove an encrypted backup file can be decrypted (the server has no private key).\n' "$msg"
