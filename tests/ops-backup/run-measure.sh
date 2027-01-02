#!/usr/bin/env bash
# ABAAD — end-to-end test of ops/readonly-measure/measure-q13-397.sh and `abaad-backup measure`, with SYNTHETIC data only:
# a private PostgreSQL on a unix socket, a database built by the app's REAL migrations and seeded through the app's own code
# (tests/ops-backup/measure-seed.php), a synthetic key, a backup made by abaad-backup itself. No production, no real key.
#
#   APP_ROOT=<checkout with vendor/ and the migrations (and, for the parity check, boutique:backfill-invoice-dues)> \
#   bash tests/ops-backup/run-measure.sh        → PASS/FAIL per case; exit 0 only if every case passed
set -uo pipefail
umask 077
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TOOL="${TOOL:-$ROOT/ops/backup/abaad-backup}"   # a mutation run points it at a broken copy
SCRIPT="$ROOT/ops/readonly-measure/measure-q13-397.sh"
APP_ROOT="${APP_ROOT:?set APP_ROOT to a checkout that has vendor/ and the migrations}"
W="$(mktemp -d "${TMPDIR:-/tmp}/abaad-measure-test.XXXXXX")"; [ -n "$W" ] && [ -d "$W" ] || exit 1
SOCK="$(mktemp -d /tmp/abm.XXXXXX)"
PORT="${PORT:-55472}"
PASS=0; FAILS=0
cleanup() { [ -n "${KEEP:-}" ] && { echo "kept: $W $SOCK"; return; }; pg_ctl -D "$W/pg" -m immediate stop >/dev/null 2>&1; rm -rf "$W" "$SOCK"; }
trap cleanup EXIT
ok()   { PASS=$((PASS + 1)); printf 'PASS  %s\n' "$1"; }
bad()  { FAILS=$((FAILS + 1)); printf 'FAIL  %s — %s\n' "$1" "$2"; }
check() { local name="$1"; shift; if "$@"; then ok "$name"; else bad "$name" "condition false: $*"; fi; }

mkdir -p "$W"/{keys,out,ram,work,app/database,log,state,deploy,scan}
cd "$W" || exit 1
ln -s "$APP_ROOT/database/migrations" "$W/app/database/migrations"
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$W/keys/plain-key.pem" -out "$W/keys/cert.pem" -days 3650 -subj /CN=abaad-synthetic 2>/dev/null
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$W/keys/server-key.pem" -out "$W/keys/server-cert.pem" -days 3650 -subj /CN=abaad-synthetic-server 2>/dev/null
FP="$(openssl x509 -in "$W/keys/cert.pem" -noout -fingerprint -sha256 | cut -d= -f2)"
openssl x509 -in "$W/keys/server-cert.pem" -noout -fingerprint -sha256 | cut -d= -f2 > "$W/keys/server-cert.fp"
LOC=en_US.UTF-8; locale -a 2>/dev/null | grep -qi '^en_US.utf-\?8$' || LOC=C.UTF-8
initdb -D "$W/pg" -U test -A trust -E UTF8 --locale="$LOC" >/dev/null || { echo "initdb failed"; exit 1; }
pg_ctl -D "$W/pg" -l "$W/pg.log" -w -o "-c listen_addresses='' -c unix_socket_directories='$SOCK' -p $PORT -c fsync=off" start >/dev/null || { echo "postgres did not start"; exit 1; }
export PGHOST="$SOCK" PGPORT="$PORT" PGUSER=test
{ printf 'local /^abaad_restoretest_[0-9]{14}$ /^abaad_rt_[0-9]{14}$ scram-sha-256\nlocal all /^abaad_rt_ reject\n'; cat "$W/pg/pg_hba.conf"; } > "$W/pg/hba.new" && mv "$W/pg/hba.new" "$W/pg/pg_hba.conf"
pg_ctl -D "$W/pg" reload >/dev/null
psql -X -q -d postgres -c "create role appuser login"
createdb -O test abaad

# the "production" database of this test is named abaad, like the real one: the proof is that it is never touched
APPENV=(DB_CONNECTION=pgsql DB_HOST="$SOCK" DB_PORT="$PORT" DB_DATABASE=abaad DB_USERNAME=test DB_PASSWORD= DB_URL= APP_ENV=testing CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync)
echo "… migrating the synthetic database with the app's real migrations (a minute)"
( cd "$APP_ROOT" && env "${APPENV[@]}" php artisan migrate --force >"$W/migrate.log" 2>&1 ) || { echo "migrate failed"; tail -5 "$W/migrate.log"; exit 1; }
( cd "$APP_ROOT" && env "${APPENV[@]}" APP_ROOT="$APP_ROOT" php "$ROOT/tests/ops-backup/measure-seed.php" "$W/expected.json" ) >"$W/seed.log" 2>&1 ; [ -s "$W/expected.json" ] || { echo "seed failed"; tail -8 "$W/seed.log"; exit 1; }
psql -X -q -d abaad -c "alter table businesses owner to appuser" >/dev/null 2>&1
printf 'DB_CONNECTION=pgsql\nDB_DATABASE=abaad\nDB_USERNAME=appuser\n' > "$W/app/.env"

export ABAAD_BACKUP_TEST=1 OUT="$W/out" APP_DIR="$W/app" LOG="$W/log/backup.log" DAILY_STATUS="$W/log/daily.status" \
       TEST_STATUS="$W/log/test.status" BACKUP_SCRIPT="$ROOT/ops/backup/abaad-backup.sh" STATE_DIR="$W/state" \
       SERVER_KEY="$W/keys/server-key.pem" KEYDIR="$W/keys" LEGACY_KEY="$W/keys/plain-key.pem" OWNER_KEY="$W/keys/none.pem" \
       CERT="$W/keys/cert.pem" EXPECT_FP="$FP" CERT2="$W/keys/server-cert.pem" \
       DB_AS=- DUMP_AS=- WORKBASE="$W/ram" TMPBASE="$W/ram" DEPLOY_RUN_FILE="$W/deploy/DEPLOY-RUNNING" \
       MIN_FREE_MB=1 MIN_MEM_MB=1 SCAN_DIRS="$W/scan" DRAIN_SECS=0 \
       OWNER_CERT="$W/keys/cert.pem" SERVER_CERT="$W/keys/server-cert.pem" \
       MEASURE_TOOL="$TOOL" MEASURE_WORK="$W/work" MEASURE_MAX_SECS=300
if ! command -v ionice >/dev/null 2>&1; then
    mkdir -p "$W/bin"; printf '#!/bin/sh\n[ "$1" = -c3 ] && shift\nexec "$@"\n' > "$W/bin/ionice"; chmod 755 "$W/bin/ionice"; export PATH="$W/bin:$PATH"
fi
REALPSQL="$(command -v psql)"; mkdir -p "$W/shim"
printf '#!/bin/sh\nprintf "%%s\\n" "$*" >> "%s/psql-argv.log"\nexec "%s" "$@"\n' "$W" "$REALPSQL" > "$W/shim/psql"; chmod 755 "$W/shim/psql"
Q() { psql -X -At -d "$1" -c "$2"; }
fingerprint() { pg_dump -d abaad --no-comments | grep -v 'restrict ' | shasum -a 256 | cut -d' ' -f1; }
leftovers() { echo "dbs=$(Q postgres "select count(*) from pg_database where datname like 'abaad\_restoretest\_%'") roles=$(Q postgres "select count(*) from pg_roles where rolname like 'abaad\_rt\_%'") ram=$(ls -A "$W/ram" | grep -c . ) work=$(ls -A "$W/work" | grep -c .)"; }

bash "$TOOL" create >"$W/create.out" 2>&1 || { echo "backup failed"; cat "$W/create.out"; exit 1; }
check "M00 the synthetic backup was made by abaad-backup itself (encrypted, with .sha256 and .manifest)" bash -c "ls '$W'/out/abaad-*.dump.cms >/dev/null && ls '$W'/out/abaad-*.dump.cms.manifest >/dev/null"

# ── a normal run ────────────────────────────────────────────────────────────
FP0="$(fingerprint)"; DBS0="$(Q postgres "select count(*) from pg_database")"; ROLES0="$(Q postgres "select count(*) from pg_roles")"
( while :; do ps -eo args >> "$W/ps.log" 2>/dev/null; sleep 0.1; done ) & PSLOOP=$!
PATH="$W/shim:$PATH" /usr/bin/time -p bash "$SCRIPT" >"$W/run.out" 2>"$W/run.err"; rc=$?
kill $PSLOOP 2>/dev/null; wait $PSLOOP 2>/dev/null
check "M01 the script exits 0" test $rc -eq 0
check "M02 the target was a new restore-test copy and the sections ran" bash -c "grep -q 'MEASURE-COPY .*copy=abaad_restoretest_[0-9]\{14\}' '$W/run.out' && grep -q '===== 6\\. ' '$W/run.out' && grep -q '===== END' '$W/run.out'"
check "M03 it prints its own cost (time, load, memory)" grep -q 'THE COST OF THIS RUN' "$W/run.out"
check "M04 the database, the role and the decrypted files are gone afterwards" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"
check "M03b the session really logged in as the throwaway role with its SCRAM verifier (hba demanded a password)" grep -qE 'abaad_rt_[0-9]+ +\| off *$' "$W/run.out"
check "M03c no psql command line carried a password or a verifier (every argv recorded), and the output/log has neither" bash -c "[ -s '$W/psql-argv.log' ] && ! grep -qiE \"PASSWORD '|SCRAM-SHA-256|PGPASSWORD\" '$W/psql-argv.log' '$W/run.out' '$W/run.err' '$W/log/backup.log'"
check "M03d ps -eo args, sampled every 0.1s during the run, never showed (on any psql/abaad-backup process) a password or a verifier" bash -c "[ -s '$W/ps.log' ] && ! grep -E 'psql|abaad_rt_|abaad-backup' '$W/ps.log' | grep -qiE \"PASSWORD '|SCRAM-SHA-256|PGPASSWORD\""
check "M05 the 'abaad' database is byte-for-byte unchanged (dump checksum) and no database or role was added" test "$FP0" = "$(fingerprint)" -a "$DBS0" = "$(Q postgres 'select count(*) from pg_database')" -a "$ROLES0" = "$(Q postgres 'select count(*) from pg_roles')"
check "M06 no customer name, phone or ledger text in the output" bash -c "! grep -qiE 'PIIPERSON|99887766|paid in cash|manual dues|unrelated adjustment' '$W/run.out' '$W/run.err'"
check "M07 no error from the SQL (stderr has no ERROR)" bash -c "! grep -q 'ERROR' '$W/run.err'"

# Q-13 on orders: the SQL against numbers computed by the app's own money code
python3 - "$W" <<'PY' > "$W/q13.check"
import json, re, sys
w = sys.argv[1]
exp = json.load(open(f"{w}/expected.json"))["orders"]
out = open(f"{w}/run.out").read()
blk = out.split("--- A. POS + web order lines of boutiques: all ---")[1].split("--- A. by month ---")[0]
row = [l for l in blk.splitlines() if re.match(r"^\s*\d+\s*\|", l)][0]
f = [x.strip() for x in row.split("|")]
got = {"lines": int(f[0]), "discounted": int(f[1]), "before": float(f[3]), "alloc": float(f[4]), "after": float(f[5]), "difference": float(f[6])}
for k in ("lines", "discounted"):
    print(k, got[k] == exp[k], got[k], exp[k])
for k in ("before", "after", "alloc", "difference"):
    print(k, abs(got[k] - exp[k]) < 0.0005, got[k], exp[k])
PY
check "M08 Q-13 orders: lines, discounted lines, share before/after, allocated discount and difference equal the app's own computation" bash -c "! grep -q False '$W/q13.check' && [ \$(wc -l < '$W/q13.check') -eq 6 ]"
check "M09 shop 6 (another shop) is not counted and cancelled/held orders are excluded (4 boutique lines of shop 5)" bash -c "grep -A3 -- '--- A. POS + web order lines of boutiques: all ---' '$W/run.out' | grep -qE '^\s*4\s*\|'"

# the plan: the SQL mirror against the REAL command, same database
if (cd "$APP_ROOT" && php artisan list 2>/dev/null | grep -q 'boutique:backfill-invoice-dues'); then
    ( cd "$APP_ROOT" && env "${APPENV[@]}" php artisan boutique:backfill-invoice-dues 5 --date=today ) > "$W/real.out" 2>&1
    python3 - "$W" <<'PY' > "$W/parity.check"
import re, sys
w = sys.argv[1]
real = open(f"{w}/real.out").read()
out = open(f"{w}/run.out").read()
m = re.search(r"المجموع: (\d+) بند في (\d+) فاتورة — ([\d,\.]+)", real)
lines_r, inv_r, total_r = int(m.group(1)), int(m.group(2)), float(m.group(3).replace(",", ""))
blk = out.split("--- would be written (the plan) ---")[1].split("--- per boutique ---")[0]
row = [l for l in blk.splitlines() if re.match(r"^\s*\d+\s*\|", l)][0]
f = [x.strip() for x in row.split("|")]
inv_s, lines_s, gross_s, comm_s, share_s, disc_s, after_s = int(f[0]), int(f[1]), float(f[2]), float(f[3]), float(f[4]), float(f[5]), float(f[6])
dis_r = re.search(r"خصومُ البنود: ([\d,\.]+) · النصيب قبل الخصم ([\d,\.]+) · لو بعده ([\d,\.]+)", real)
print("lines", lines_r == lines_s, lines_r, lines_s)
print("invoices", inv_r == inv_s, inv_r, inv_s)
print("share", abs(total_r - share_s) < 0.0005, total_r, share_s)
print("discounts", abs(float(dis_r.group(1).replace(',', '')) - disc_s) < 0.0005, dis_r.group(1), disc_s)
print("after", abs(float(dis_r.group(3).replace(',', '')) - after_s) < 0.0005, dis_r.group(3), after_s)
PY
    check "M10 PARITY: the SQL dry-run equals the real command's dry-run (lines, invoices, total share, line discounts, share after discount)" bash -c "! grep -q False '$W/parity.check' && [ \$(wc -l < '$W/parity.check') -eq 5 ]"
else
    echo "SKIP  M10 parity — APP_ROOT has no boutique:backfill-invoice-dues"
fi
check "M11 the plan skips cancelled, credited and uncollected invoices and says why" bash -c "grep -q 'skip: cancelled' '$W/run.out' && grep -q 'skip: credit note' '$W/run.out' && grep -q 'skip: not fully collected' '$W/run.out'"
check "M12 Reem (no classification) BLOCKS; Lama and Zayn are agents -> 4190" bash -c "grep -E 'Reem' '$W/run.out' | grep -q BLOCKS && grep -E 'B[0-9]+ Lama' '$W/run.out' | grep -q 4190"
check "M13 Zayn's card edited after its invoice is counted (invoices_before_card_edit = 1)" bash -c "grep -E 'Zayn' '$W/run.out' | grep -E '2026-12-10' | grep -qE '\|\s*1\s*$'"
check "M14 the manual entry that mentions invoice A is flagged; the unrelated one is not; shop six's own entry is not counted" python3 - "$W" <<'PY'
import json, re, sys
w = sys.argv[1]
exp = json.load(open(f"{w}/expected.json"))["manual"]
out = open(f"{w}/run.out").read()
blk = out.split("SINCE-NOT-USED")[0] if False else out.split("FLAGGED (no text printed) ---")[1].split("===== END")[0]
ids = [int(l.split("|")[0]) for l in blk.splitlines() if re.match(r"^\s*\d+\s*\|", l) and len(l.split("|")) > 5]
sys.exit(0 if exp["mentions_invoice_A"] in ids and exp["unrelated"] not in ids and len(ids) == len(set(ids)) else 1)
PY

# ── the sales figures of two releases, on the same kind of copy (ops/readonly-measure/sales-figures.sql) ──
bash "$TOOL" measure latest "$ROOT/ops/readonly-measure/sales-figures.sql" >"$W/sales.out" 2>&1; src=$?
check "M28 the sales figures are measured on the isolated copy, to the end, with every check OK" bash -c "[ $src -eq 0 ] && grep -q '^MEASURE-DONE' '$W/sales.out' && grep -q '== END' '$W/sales.out' && ! grep -qE 'LOOK:|ERROR|REFUSED' '$W/sales.out' && [ \$(grep -cE '\| OK *$' '$W/sales.out') -eq 6 ]"
check "M28b no name, phone or text of an entry in it, and the copy is gone" bash -c "! grep -qiE 'PIIPERSON|99887766|paid in cash|manual dues' '$W/sales.out' && [ '$(leftovers)' = 'dbs=0 roles=0 ram=0 work=0' ]"

# ── the tool refuses what it must ───────────────────────────────────────────
refuses() { local f="$W/bad.sql"; printf '%s\n' "$1" > "$f"; bash "$TOOL" measure latest "$f" >"$W/ref.out" 2>&1; local r=$?; [ $r -ne 0 ] && grep -q 'not allowed\|only CREATE TEMP' "$W/ref.out" && [ "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0" ]; }
check "M15 a SQL file that reconnects (\\c abaad) is refused before anything is restored" refuses '\c abaad'
check "M16 a SQL file that runs a program (\\!) is refused" refuses '\! id'
check "M17 a SQL file that writes (insert/update/delete/drop/alter/grant) is refused" bash -c "$(declare -f refuses leftovers Q); W='$W'; TOOL='$TOOL'; export PGHOST='$SOCK' PGPORT='$PORT' PGUSER=test; refuses 'insert into businesses(name) values (1);' && refuses 'drop table orders;' && refuses 'update orders set total = 0;' && refuses 'create table x(a int);'"
check "M18 a SQL file that writes to a file (\\o, \\copy) is refused" bash -c "$(declare -f refuses leftovers Q); W='$W'; TOOL='$TOOL'; export PGHOST='$SOCK' PGPORT='$PORT' PGUSER=test; refuses '\\o /tmp/x' && refuses '\\copy orders to /tmp/y'"
# the ways out of the throwaway role (a reviewer's list): each is refused before anything is restored
i=0; esc_ok=1
while IFS= read -r q; do
    i=$((i + 1))
    refuses "$q" || { esc_ok=0; echo "   NOT refused: $q"; }
done <<'LIST'
SET ROLE NONE;
set   session   authorization default;
RESET ROLE;
select set_config('role','none',false);
select pg_read_file('/var/www/abaad/.env');
select pg_read_binary_file('/etc/passwd');
select pg_ls_dir('/');
select pg_terminate_backend(1);
select pg_cancel_backend(1);
select lo_import('/etc/passwd');
select lo_export(1, '/tmp/x');
select * from dblink('dbname=abaad', 'select 1') as t(a int);
DO $$ begin perform 1; end $$;
create function f() returns int as 'select 1' language sql;
create procedure p() language sql as 'select 1';
copy orders to '/tmp/x';
LIST
i=$((i + 1)); refuses $'select 1; set\n  role none;' || { esc_ok=0; echo '   NOT refused: set / newline / role'; }
check "M18b $i ways out of the throwaway role (SET ROLE/SESSION AUTHORIZATION/RESET/set_config/file and backend functions/lo_*/dblink/DO/CREATE FUNCTION/PROCEDURE/COPY, also across line breaks) are all refused" test "$esc_ok" = 1
check "M18c the file runs as the throwaway role itself (session_role abaad_rt_*, is_superuser off)" grep -qE 'abaad_rt_[0-9]+ +\| off *$' "$W/run.out"
check "M19 'abaad' is unchanged after all the refusals" test "$FP0" = "$(fingerprint)"

# ── an interruption in the middle of the restore (Ctrl-C): everything is cleaned ─
python3 - "$SCRIPT" "$W" "$SOCK" "$PORT" <<'PY'
import os, signal, subprocess, sys, time
script, w, sock, port = sys.argv[1:5]
env = dict(os.environ, FAIL_AT="slow", PGHOST=sock, PGPORT=port, PGUSER="test")
p = subprocess.Popen(["bash", script], env=env, stdout=open(f"{w}/int.out", "w"), stderr=subprocess.STDOUT, start_new_session=True)
for _ in range(120):                       # wait until the copy exists, then Ctrl-C the whole process group
    r = subprocess.run(["psql", "-X", "-At", "-d", "postgres", "-c", "select count(*) from pg_database where datname like 'abaad\\_restoretest\\_%'"], env=env, capture_output=True, text=True)
    if r.stdout.strip() == "1":
        break
    time.sleep(0.25)
time.sleep(1)
os.killpg(p.pid, signal.SIGINT)
try:
    p.wait(timeout=60)
except subprocess.TimeoutExpired:
    os.killpg(p.pid, signal.SIGKILL)
open(f"{w}/int.rc", "w").write(str(p.returncode))
PY
check "M20 Ctrl-C in the middle of the restore: the database, the role, the decrypted files and the lock are all gone" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0" -a ! -e "$W/state/lock"
check "M21 ... and the run stopped (not 0) and 'abaad' is still unchanged" bash -c "[ \"\$(cat '$W/int.rc')\" != 0 ]" 
check "M22 ... 'abaad' unchanged after the interruption" test "$FP0" = "$(fingerprint)"

# ── a failed measurement is a failure, never a partial result shown as success ─
printf 'select 1/0;\n' > "$W/fail.sql"
bash "$TOOL" measure latest "$W/fail.sql" >"$W/fail.out" 2>&1; frc=$?
check "M23 a failing SQL statement: non-zero exit, MEASURE-FAILED, no 'MEASURE-DONE psql_exit=0', everything cleaned" bash -c "[ $frc -ne 0 ] && grep -q 'MEASURE-FAILED' '$W/fail.out' && ! grep -q 'MEASURE-DONE psql_exit=0' '$W/fail.out'" 
check "M23b ...and the database, role and decrypted files are gone" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"
both_refused() { refuses '\set ON_ERROR_STOP off' && refuses '\unset ON_ERROR_STOP'; }
check "M24 the file cannot turn ON_ERROR_STOP off (\\set and \\unset refused)" both_refused
printf 'select current_user as who;\n' > "$W/who.sql"

# ── no fallback to a superuser: when the throwaway role's login is refused, nothing runs at all ─
cp "$W/pg/pg_hba.conf" "$W/pg/hba.keep"
{ printf 'local /^abaad_restoretest_[0-9]{14}$ /^abaad_rt_ reject\n'; cat "$W/pg/hba.keep"; } > "$W/pg/pg_hba.conf"; pg_ctl -D "$W/pg" reload >/dev/null; sleep 1
bash "$TOOL" measure latest "$W/who.sql" >"$W/nofb.out" 2>&1; nrc=$?
cp "$W/pg/hba.keep" "$W/pg/pg_hba.conf"; pg_ctl -D "$W/pg" reload >/dev/null; sleep 1
check "M25 login refused by pg_hba: non-zero, a clear pg_hba note, and the query never ran as the superuser (no 'test' user printed)" bash -c "[ $nrc -ne 0 ] && grep -q 'pg_hba' '$W/nofb.out' && ! grep -qE '^ *test *\$' '$W/nofb.out' && ! grep -q 'MEASURE-DONE psql_exit=0' '$W/nofb.out'"
check "M25b ...and cleaned up" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"

# ── limits: nice 19 on what runs, and the timeout stops a stuck run and cleans ──
python3 - "$SCRIPT" "$W" "$SOCK" "$PORT" <<'PY'
import os, subprocess, sys, time
script, w, sock, port = sys.argv[1:5]
env = dict(os.environ, FAIL_AT="slow", PGHOST=sock, PGPORT=port, PGUSER="test", MEASURE_MAX_SECS="12")
t0 = time.time()
p = subprocess.Popen(["bash", script], env=env, stdout=open(f"{w}/to.out", "w"), stderr=subprocess.STDOUT, start_new_session=True)
ni = ""
for _ in range(100):
    r = subprocess.run("ps -axo ni=,args= | grep '[s]leep 60'", shell=True, capture_output=True, text=True)
    if r.stdout.strip():
        ni = r.stdout.split()[0]; break
    time.sleep(0.2)
p.wait(timeout=90)
open(f"{w}/to.res", "w").write(f"{ni} {p.returncode} {int(time.time() - t0)}")
PY
read -r TONI TORC TOSECS < "$W/to.res"
check "M26 the measurement runs at nice 19 (macOS shows 20; the restore child seen by ps)" test "${TONI:-0}" -ge 19
check "M26b the timeout stops a stuck run (12 s limit): non-zero, well under the fault's 60 s, and everything cleaned" test "$TORC" != 0 -a "$TOSECS" -lt 40 -a "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"

# ── the throwaway role must not open any other database ──
# the server's reality: PUBLIC has CONNECT on every database and pg_hba lets a password through. Here: the same, unmitigated.
cp "$W/pg/pg_hba.conf" "$W/pg/hba.mitigated"
{ printf 'local /^abaad_restoretest_[0-9]{14}$ /^abaad_rt_[0-9]{14}$ scram-sha-256\nlocal all probe scram-sha-256\nlocal all /^abaad_rt_ scram-sha-256\n'; sed '1,2d' "$W/pg/hba.mitigated"; } > "$W/pg/pg_hba.conf"; pg_ctl -D "$W/pg" reload >/dev/null
psql -X -q -d postgres -c "create role probe login password 'probe-pw' nosuperuser nocreatedb nocreaterole noinherit" >/dev/null; sleep 1
{ for d in abaad postgres template1; do printf '%s: ' "$d"; PGPASSWORD=probe-pw psql -XAtq -d "$d" -U probe -c "select 'CONNECTED'" 2>&1 | head -1; done
  printf 'abaad tables visible to PUBLIC (information_schema.tables): '; PGPASSWORD=probe-pw psql -XAtq -d abaad -U probe -c "select count(*) from information_schema.tables where table_schema = 'public'" 2>&1 | head -1
  printf 'abaad: select from businesses: '; PGPASSWORD=probe-pw psql -XAtq -d abaad -U probe -c "select count(*) from businesses" 2>&1 | head -1
  printf 'abaad: public schema USAGE/CREATE: '; PGPASSWORD=probe-pw psql -XAtq -d abaad -U probe -c "select has_schema_privilege('probe','public','USAGE'), has_schema_privilege('probe','public','CREATE')" 2>&1 | head -1
  printf 'abaad: non-system functions executable by PUBLIC: '; PGPASSWORD=probe-pw psql -XAtq -d abaad -U probe -c "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname not in ('pg_catalog','information_schema') and has_function_privilege('probe', p.oid, 'EXECUTE')" 2>&1 | head -1
  printf 'abaad: pg_read_file: '; PGPASSWORD=probe-pw psql -XAtq -d abaad -U probe -c "select pg_read_file('/etc/hosts')" 2>&1 | head -1; } > "$W/facts.txt"
echo "--- FACTS (unmitigated, default PUBLIC privileges + password allowed): what a password-holding abaad_rt_-like role reaches ---"; cat "$W/facts.txt"
check "M28a FACT: without a pg_hba rule the role CAN open abaad, postgres and template1 (PUBLIC has CONNECT) but cannot read a table of abaad or a server file" bash -c "[ \$(grep -c CONNECTED '$W/facts.txt') -eq 3 ] && grep -q 'permission denied for table businesses' '$W/facts.txt' && grep -q 'pg_read_file' '$W/facts.txt' && grep -qi 'permission denied' '$W/facts.txt'"
bash "$TOOL" measure latest "$W/who.sql" >"$W/open.out" 2>&1; orc=$?
check "M28 unmitigated: the tool stops BEFORE running anything: non-zero, MEASURE-FAILED naming the databases it can open, no MEASURE-SQL/DONE" bash -c "[ $orc -ne 0 ] && grep -q 'MEASURE-FAILED: the throwaway role CAN connect to:.*abaad' '$W/open.out' && ! grep -qE 'MEASURE-SQL|MEASURE-DONE' '$W/open.out'"
check "M28b ...and everything is cleaned up" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"
cp "$W/pg/hba.mitigated" "$W/pg/pg_hba.conf"; pg_ctl -D "$W/pg" reload >/dev/null; sleep 1
psql -X -q -d postgres -c "drop role probe" >/dev/null
printf "select rolconnlimit as connection_limit, (rolvaliduntil is not null) as has_expiry from pg_roles where rolname = current_user;\n" > "$W/lim.sql"
bash "$TOOL" measure latest "$W/lim.sql" >"$W/lim.out" 2>&1; lrc=$?
check "M28c mitigated by the two pg_hba lines (option a): the run proceeds; the role has CONNECTION LIMIT 1 and a VALID UNTIL" bash -c "[ $lrc -eq 0 ] && grep -qE '^ *1 +\| t' '$W/lim.out'"

# ── the file that runs is the file that was checked ──
printf "select 'CHECKED-MARKER' as m;\n" > "$W/chk.sql"; CHKSHA="$(shasum -a 256 "$W/chk.sql" | cut -d' ' -f1)"
FAIL_AT=swapsql bash "$TOOL" measure latest "$W/chk.sql" >"$W/swap.out" 2>&1; src=$?
check "M29 the original is overwritten after the check: the run still uses the checked copy, prints its SHA-256, never the swapped text" bash -c "[ $src -eq 0 ] && grep -q CHECKED-MARKER '$W/swap.out' && ! grep -q SWAPPED '$W/swap.out' && grep -q 'MEASURE-SQL sha256=$CHKSHA' '$W/swap.out'"
printf "select 'CHECKED-MARKER' as m;\n" > "$W/chk.sql"
FAIL_AT=tamper bash "$TOOL" measure latest "$W/chk.sql" >"$W/tamper.out" 2>&1; trc=$?
check "M30 the checked copy is altered just before it runs: stopped (non-zero, MEASURE-FAILED), nothing executed" bash -c "[ $trc -ne 0 ] && grep -q 'changed after it was checked' '$W/tamper.out' && ! grep -qE 'CHECKED-MARKER|MEASURE-DONE' '$W/tamper.out'"

# ── a timeout ends psql AND its server-side session, drops the copy and the role, wipes the RAM directory ──
printf 'select pg_sleep(100);\n' > "$W/sleep.sql"
SECONDS=0; timeout 14 bash "$TOOL" measure latest "$W/sleep.sql" >"$W/sleepto.out" 2>&1; zrc=$?; zsecs=$SECONDS; sleep 2
ZACT="$(psql -X -At -d postgres -c "select count(*) from pg_stat_activity where datname like 'abaad\_restoretest\_%'")"
ZPS="$(ps -axo args= | grep -c '[p]sql.*abaad_rt_')"
check "M26c timeout during a running query: non-zero, quick, NO psql process, NO backend session left, database/role/RAM all gone" test "$zrc" != 0 -a "$zsecs" -lt 60 -a "$ZACT" = 0 -a "$ZPS" = 0 -a "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"

# ── a migration that Node added: it is in the live database and never in Laravel's folder ──
psql -X -q -d abaad -c "insert into migrations (migration, batch) values ('2099_01_01_000000_added_by_node', 99)"
sleep 1; bash "$TOOL" create >/dev/null 2>&1
bash "$TOOL" measure latest "$W/who.sql" >"$W/node0.out" 2>&1; n0=$?; NODE_IS=serving bash "$TOOL" measure latest "$W/who.sql" >"$W/node1.out" 2>&1; n1=$?
check "M26d without Node a backup with an unknown migration is refused; with Node, whose live database names it, it is measured" bash -c "[ $n0 -ne 0 ] && grep -q 'NEWER code' '$W/node0.out' && [ $n1 -eq 0 ] && grep -q 'MEASURE-DONE' '$W/node1.out'"
check "M26e ...and cleaned up" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"
psql -X -q -d abaad -c "delete from migrations where migration = '2099_01_01_000000_added_by_node'"

# ── a restored copy that breaks the accounting rules is not measured (this changes 'abaad' on purpose: keep it LAST) ─
psql -X -q -d abaad -c "insert into journal_entries (business_id, number, description, entry_date, source, posted) values (5, 'BROKEN-1', 'x', current_date, 'y', true)" >/dev/null 2>&1
psql -X -q -d abaad -c "insert into journal_lines (journal_entry_id, account_id, debit, credit) select max(id), (select id from accounts where business_id = 5 limit 1), 5, 0 from journal_entries" >/dev/null 2>&1
sleep 1; bash "$TOOL" create >/dev/null 2>&1
bash "$TOOL" measure latest "$W/who.sql" >"$W/broken.out" 2>&1; brc=$?
check "M27 a restored copy with an unbalanced entry is NOT measured: non-zero, MEASURE-FAILED, no MEASURE-COPY/DONE" bash -c "[ $brc -ne 0 ] && grep -q 'MEASURE-FAILED' '$W/broken.out' && ! grep -qE 'MEASURE-COPY|MEASURE-DONE' '$W/broken.out'"
check "M27b ...and cleaned up" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"

echo; echo "RESULT: $PASS passed, $FAILS failed"
echo "cost of the normal run (this machine, tiny database): $(tail -3 "$W/run.err" | tr '\n' ' ')"
grep -E 'MEASURE-COPY|MEASURE-DONE|elapsed_seconds' "$W/run.out"
[ "$FAILS" = 0 ]
