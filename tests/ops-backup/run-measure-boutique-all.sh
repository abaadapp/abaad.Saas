#!/usr/bin/env bash
# ABAAD — end-to-end test of ops/readonly-measure/measure-boutique-dues-all.sh through `abaad-backup measure` (UNCHANGED), with SYNTHETIC data only:
# a private PostgreSQL on a unix socket, a database built by the app's REAL migrations and seeded through the app's own code
# (tests/ops-backup/measure-seed.php), a synthetic key, a backup made by abaad-backup itself. No production, no real key.
#
#   APP_ROOT=<checkout with vendor/ and the migrations (and, for the parity check, boutique:backfill-invoice-dues)> \
#   bash tests/ops-backup/run-measure-boutique-all.sh        → PASS/FAIL per case; exit 0 only if every case passed
set -uo pipefail
umask 077
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TOOL="${TOOL:-$ROOT/ops/backup/abaad-backup}"   # a mutation run points it at a broken copy
SCRIPT="${SCRIPT:-$ROOT/ops/readonly-measure/measure-boutique-dues-all.sh}"
SCAN="${SCAN:-$ROOT/ops/readonly-measure}"
APP_ROOT="${APP_ROOT:?set APP_ROOT to a checkout that has vendor/ and the migrations}"
W="$(mktemp -d "${TMPDIR:-/tmp}/abaad-measure-test.XXXXXX")"; [ -n "$W" ] && [ -d "$W" ] || exit 1
SOCK="$(mktemp -d /tmp/abm.XXXXXX)"
PORT="${PORT:-55473}"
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
( cd "$APP_ROOT" && env "${APPENV[@]}" APP_ROOT="$APP_ROOT" php "$ROOT/tests/ops-backup/measure-boutique-all-seed.php" ) >"$W/seed2.log" 2>&1 ; grep -q 'seeded 7 and 8' "$W/seed2.log" || { echo "seed 2 failed"; tail -8 "$W/seed2.log"; exit 1; }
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

# ── a normal run, as the owner runs it ──────────────────────────────────────
FP0="$(fingerprint)"; DBS0="$(Q postgres "select count(*) from pg_database")"; ROLES0="$(Q postgres "select count(*) from pg_roles")"
/usr/bin/time -p bash "$SCRIPT" >"$W/run.out" 2>"$W/run.err"; rc=$?
check "N01 the script exits 0 (so the unchanged tool's deny list accepted the new SQL)" test $rc -eq 0
check "N02 it ran on a new restore-test copy and every section 1..7 and END printed" bash -c "grep -q 'MEASURE-COPY .*copy=abaad_restoretest_[0-9]\{14\}' '$W/run.out' && for n in 1 2 3 4 5 6 7; do grep -q \"===== \$n\\. \" '$W/run.out' || exit 1; done; grep -q '===== END' '$W/run.out'"
check "N03 the database, the role and the decrypted files are gone afterwards" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0"
check "N04 the 'abaad' database is byte-for-byte unchanged and no database or role was added" test "$FP0" = "$(fingerprint)" -a "$DBS0" = "$(Q postgres 'select count(*) from pg_database')" -a "$ROLES0" = "$(Q postgres 'select count(*) from pg_roles')"
check "N05 no psql error or warning (stderr and output have no ERROR / unterminated / invalid)" bash -c "! grep -qiE 'ERROR|unterminated|invalid' '$W/run.err' '$W/run.out'"

# discovery: merchants with boutiques appear, the one without never does
check "N06 shops 5, 6 and 7 appear as S<id> + business name; shop 8 (no boutiques) appears nowhere" bash -c "grep -q 'S5 synthetic shop five' '$W/run.out' && grep -q 'S6 synthetic shop six' '$W/run.out' && grep -q 'S7 synthetic shop seven' '$W/run.out' && ! grep -qE 'S8|shop eight' '$W/run.out'"
check "N07 boutiques appear as B<id> + name" bash -c "grep -qE 'B[0-9]+ Nora' '$W/run.out' && grep -qE 'B[0-9]+ Omar' '$W/run.out' && grep -qE 'B[0-9]+ Lama' '$W/run.out'"

# privacy: no customer data, no free text, no invoice number
EXPN="$(python3 -c "import json;print('|'.join(json.load(open('$W/expected.json'))['invoices']['numbers'].values()))")"
check "N08 no customer name/phone, no ledger or expense free text, no invoice number in the output" bash -c "! grep -qiE 'PIIPERSON|99887766|paid Nora in cash|office rent|sheet text|manual dues|unrelated adjustment|$EXPN' '$W/run.out' '$W/run.err'"

# the numbers (each computed by hand from the synthetic rows; see the seeds)
sed -n '/===== 3\./,/===== 4\./p' "$W/run.out" > "$W/sec3"; sed -n '/===== 4\./,/===== 5\./p' "$W/run.out" | tr -d ' ' > "$W/sec4"
grep 'S7 synthetic shop seven' "$W/sec3" | tr -d ' ' > "$W/s7.row"; grep 'S5 synthetic shop five' "$W/sec3" | tr -d ' ' > "$W/s5.row"
check "N09 shop 7 (boutiques, no invoices): a1=0 a2=0, a3=2 lines 129.000, b=2 sheets 50.000 and 2160 credit 50.000, c=1 sheet 30.000 and 2160 debit 30.000, net 20.000, d=1 flagged 12.345" \
    grep -qF 'S7syntheticshopseven|0|0.000|0|0.000|2|129.000|2|50.000|50.000|1|30.000|30.000|20.000|1|12.345' "$W/s7.row"
check "N10 shop 5 (boutiques + manual invoices): a1 = 4 invoices 75.900 (collected), a2 = 1 invoice 6.300 (not collected), a3 = 4 lines 119.500" \
    grep -qF 'S5syntheticshopfive|4|75.900|1|6.300|4|119.500|' "$W/s5.row"
check "N11 per boutique and month: Nora November 75.000 open, December sheet 30.000 issued and paid; Omar December sheet 20.000 issued, 0 paid" bash -c "grep -qF 'B5Nora|2026-11|0|0.000|0|0.000|1|75.000|0|0.000|0|0.000' '$W/sec4' && grep -qF 'B5Nora|2026-12|0|0.000|0|0.000|0|0.000|1|30.000|1|30.000' '$W/sec4' && grep -qF 'B6Omar|2026-12|0|0.000|0|0.000|0|0.000|1|20.000|0|0.000' '$W/sec4'"
check "N12 (d) the entry naming a boutique is listed with its number and amount only (S7, 12.345, B5); the unrelated 333.000 entry is not" bash -c "grep -E '^ *S7 +\| JV-' '$W/run.out' | tr -d ' ' | grep -qF '|12.345|f|B5|-|-' && ! grep -qE '333\.000' '$W/run.out'"
check "N13 Q-13: shop 7 share before 159.000, after 153.600, difference 5.400; shop 6 difference 45.000" bash -c "grep 'S7 synthetic shop seven' '$W/run.out' | tr -d ' ' | grep -qF '3|1|200.000|159.000|6.000|153.600|5.400' && grep 'S6 synthetic shop six' '$W/run.out' | tr -d ' ' | grep -qF '1|1|100.000|90.000|50.000|45.000|45.000'"
check "N14 invoice item discounts of the gap: shop 5 collected 3.000 discounts, share 75.900 -> 73.300" bash -c "grep 'S5 synthetic shop five' '$W/run.out' | tr -d ' ' | grep -qF 'GAP-COLLECTED|4|2|3.000|75.900|73.300|2.600'"
check "N15 rates, card edit date and class: Nora 25% unclassified BLOCKS, Omar 10% principal 5110, Zayn card edited after one invoice" bash -c "grep -E 'B[0-9]+ Nora' '$W/run.out' | tr -d ' ' | grep -qF '25.00' && grep -E 'B[0-9]+ Nora' '$W/run.out' | grep -q BLOCKS && grep -E 'B[0-9]+ Omar' '$W/run.out' | grep -q 5110 && grep -E 'B[0-9]+ Zayn' '$W/run.out' | tr -d ' ' | grep -qE '2026-12-1009:00:00\|.*\|1\$'"
check "N16 settings: shop 7 policy row and books_closed_through shown; shops 5 and 6 listed as having no policy row" bash -c "grep -q 'accounting_policy.boutique_invoice_dues' '$W/run.out' && grep -q 'books_closed_through' '$W/run.out' && sed -n '/NO policy row/,/===== 3/p' '$W/run.out' | grep -q 'S5 synthetic shop five' && ! sed -n '/NO policy row/,/===== 3/p' '$W/run.out' | grep -q 'S7'"

# T-9: a single quote inside an echo breaks psql (unterminated quoted string): no echo line of any measurement script may contain one
check "N17 T-9: no echo line in any script of ops/readonly-measure contains a single quote (and the new script is among those scanned)" bash -c "[ -z \"\$(grep -nE \"^[[:space:]]*\\\\\\\\(echo|qecho).*'\" '$SCAN'/*.sh)\" ] && ls '$SCAN'/*.sh | grep -q boutique-dues-all"

# the deny list of the unchanged tool still applies to this SQL: a write appended to it is refused before anything is restored
python3 - "$SCRIPT" "$W/withwrite.sql" <<'PY'
import sys
t = open(sys.argv[1]).read()
sql = t.split("cat > \"$SQLF\" <<'SQL'\n", 1)[1].split("\nSQL\n", 1)[0]
open(sys.argv[2], 'w').write(sql + "\ninsert into businesses(name) values (1);\n")
PY
bash "$TOOL" measure latest "$W/withwrite.sql" >"$W/ref.out" 2>&1; wrc=$?
check "N18 the same SQL plus an INSERT is refused by the deny list (non-zero, 'not allowed', nothing restored)" bash -c "[ $wrc -ne 0 ] && grep -q 'not allowed' '$W/ref.out'"
check "N18b ...and nothing was left behind and 'abaad' is unchanged" test "$(leftovers)" = "dbs=0 roles=0 ram=0 work=0" -a "$FP0" = "$(fingerprint)"

echo; echo "RESULT: $PASS passed, $FAILS failed"
grep -E 'MEASURE-COPY|MEASURE-DONE|elapsed_seconds' "$W/run.out"
[ "$FAILS" = 0 ]
