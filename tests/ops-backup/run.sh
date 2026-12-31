#!/usr/bin/env bash
# ABAAD — tests for ops/backup/abaad-backup, end to end, with a SYNTHETIC database, a SYNTHETIC key and a private PostgreSQL
# on a unix socket (no TCP). No production, no real key, nothing leaves this machine.
#   bash tests/ops-backup/run.sh      → PASS/FAIL per case; exit 0 only if every case passed
set -uo pipefail
umask 077
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TOOL="${TOOL:-$ROOT/ops/backup/abaad-backup}"   # CI mutation runs point it at a broken copy
W="$(mktemp -d "${TMPDIR:-/tmp}/abaad-ops-test.XXXXXX")"
[ -n "$W" ] && [ -d "$W" ] || { echo "no work directory"; exit 1; }
SOCK="$(mktemp -d /tmp/abo.XXXXXX)"
PORT=55470
PASS=0; FAILS=0
cleanup() { pg_ctl -D "$W/pg" -m immediate stop >/dev/null 2>&1; rm -rf "$W" "$SOCK"; }
trap cleanup EXIT
ok()   { PASS=$((PASS + 1)); printf 'PASS  %s\n' "$1"; }
bad()  { FAILS=$((FAILS + 1)); printf 'FAIL  %s — %s\n' "$1" "$2"; }
check() { local name="$1"; shift; if "$@"; then ok "$name"; else bad "$name" "condition false: $*"; fi; }
# flips every bit of one byte: it is always another byte (a fixed \x00 was no damage at all whenever the byte was already 0)
damage() { local b; b="$(od -An -tu1 -j"$2" -N1 "$1" | tr -d ' ')"; printf "\\$(printf '%03o' $((b ^ 255)))" | dd of="$1" bs=1 seek="$2" conv=notrunc 2>/dev/null; }
# removes ONE synthetic backup and its two side files — refuses anything outside the test's own out/ directory
rmb() { local f="${1:-}"; case "$f" in "$W"/out/abaad-*.dump.cms) rm -f -- "$f" "$f.sha256" "$f.manifest";; *) echo "rmb: refused '$f'" >&2; return 1;; esac; }

# ── fixtures ────────────────────────────────────────────────────────────────
mkdir -p "$W"/{keys,out,ram,app/database/migrations,scan,log,state,deploy}
cd "$W" || exit 1
PASSPHRASE="synthetic-$(openssl rand -hex 6)"
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$W/keys/plain-key.pem" -out "$W/keys/cert.pem" -days 3650 -subj /CN=abaad-synthetic 2>/dev/null
openssl pkcs8 -topk8 -v2 aes-256-cbc -in "$W/keys/plain-key.pem" -out "$W/keys/key.enc.pem" -passout "pass:$PASSPHRASE" 2>/dev/null
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$W/keys/other-key.pem" -out "$W/keys/other-cert.pem" -days 3650 -subj /CN=other 2>/dev/null
FP="$(openssl x509 -in "$W/keys/cert.pem" -noout -fingerprint -sha256 | cut -d= -f2)"
# the server's own pair, installed later in the run (T56): until then backups are for the owner's certificate alone
openssl req -x509 -newkey rsa:2048 -nodes -keyout "$W/keys/srv-key.pem" -out "$W/keys/srv-cert.pem" -days 3650 -subj /CN=abaad-synthetic-server 2>/dev/null
LOC=en_US.UTF-8; locale -a 2>/dev/null | grep -qi '^en_US.utf-\?8$' || LOC=C.UTF-8
initdb -D "$W/pg" -U test -A trust -E UTF8 --locale="$LOC" >/dev/null || { echo "initdb failed"; exit 1; }
pg_ctl -D "$W/pg" -l "$W/pg.log" -w -o "-c listen_addresses='' -c unix_socket_directories='$SOCK' -p $PORT" start >/dev/null || { echo "postgres did not start"; exit 1; }
export PGHOST="$SOCK" PGPORT="$PORT" PGUSER=test
psql -X -q -d postgres -c "create role appuser login"
schema() {
    createdb -O appuser "$1"
    psql -X -q -d "$1" <<'SQL'
set role appuser;
create table businesses (id serial primary key, name text);
create table accounts (id serial primary key, business_id int references businesses, code text, system_key text);
create table journal_entries (id serial primary key, business_id int, source text, sourceable_type text, sourceable_id int,
  posted bool default true, reverses_id int, reversed_at timestamp, entry_date date default current_date);
create table journal_lines (id serial primary key, journal_entry_id int references journal_entries, account_id int references accounts,
  debit numeric(14,3) default 0, credit numeric(14,3) default 0);
create table orders (id serial primary key, business_id int, total numeric(14,3));
create table order_items (id serial primary key, business_id int, order_id int, quantity int);
create table products (id serial primary key, business_id int, name text);
create table branch_stocks (id serial primary key, business_id int, product_id int, quantity int);
create table customer_payments (id serial primary key, business_id int, amount numeric(14,3));
create table customer_invoices (id serial primary key, business_id int, total numeric(14,3));
create table supplier_invoices (id serial primary key, business_id int, tax numeric(14,3));
create table expenses (id serial primary key, business_id int, amount numeric(14,3));
create table transactions (id serial primary key, business_id int, amount numeric(14,3));
create table users (id serial primary key, business_id int, email text);
create table roles (id serial primary key, name text);
create table model_has_roles (role_id int, model_id int);
create table migrations (id serial primary key, migration text, batch int);
insert into businesses (name) values ('synthetic A'), ('synthetic B');
insert into accounts (business_id, code, system_key) values (1,'1100','cash'),(1,'4100','sales'),(2,'1100','cash'),(2,'4100','sales');
insert into migrations (migration, batch) select '2026_01_01_00000' || g || '_synthetic', 1 from generate_series(1, 5) g;
insert into orders (business_id, total) select 1 + (g % 2), g from generate_series(1, 60) g;
insert into order_items (business_id, order_id, quantity) select 1 + (g % 2), g, 1 from generate_series(1, 60) g;
insert into products (business_id, name) values (1, 'p1'), (2, 'p2');
insert into branch_stocks (business_id, product_id, quantity) values (1, 1, 5), (2, 2, 7);
insert into journal_entries (business_id, source, sourceable_type, sourceable_id) select 1 + (g % 2), 'sale', 'Order', g from generate_series(1, 60) g;
insert into journal_lines (journal_entry_id, account_id, debit, credit)
  select g, case when g % 2 = 0 then 1 else 3 end, g, 0 from generate_series(1, 60) g
  union all select g, case when g % 2 = 0 then 2 else 4 end, 0, g from generate_series(1, 60) g;
insert into customer_payments (business_id, amount) values (1, 5), (2, 7);
insert into customer_invoices (business_id, total) values (1, 5), (2, 7);
insert into supplier_invoices (business_id, tax) values (1, 0.5);
insert into expenses (business_id, amount) values (1, 3);
insert into transactions (business_id, amount) values (1, 3);
insert into users (business_id, email) values (1, 'a@x'), (2, 'b@x');
insert into roles (name) values ('owner'); insert into model_has_roles values (1, 1), (1, 2);
SQL
}
schema abaadtest
for g in 1 2 3 4 5; do : > "$W/app/database/migrations/2026_01_01_00000${g}_synthetic.php"; done
printf 'DB_CONNECTION=pgsql\nDB_DATABASE=abaadtest\nDB_USERNAME=appuser\n' > "$W/app/.env"

# every run: synthetic paths, the real scripts unchanged
# the app, the queue and the scheduler: a hook that records what was asked (and can die like a crashed server: KILL_ON)
cat > "$W/hook" <<HOOK
#!/usr/bin/env bash
echo "\$1" >> "$W/log/events"
[ "\$1" = "\${KILL_ON:-}" ] && kill -9 \$PPID
case "\$1" in
  migrations) echo "  2026_01_01_000005_synthetic ........ [1] Ran"; [ -f "$W/log/pending" ] && echo "  2027_01_01_000000_new ........ Pending"; true;;
esac
HOOK
chmod 700 "$W/hook"
export ABAAD_BACKUP_TEST=1 OUT="$W/out" APP_DIR="$W/app" LOG="$W/log/backup.log" DAILY_STATUS="$W/log/daily.status" \
       TEST_STATUS="$W/log/test.status" BACKUP_SCRIPT="$ROOT/ops/backup/abaad-backup.sh" STATE_DIR="$W/state" \
       OWNER_KEY="$W/keys/key.enc.pem" SERVER_KEY="$W/keys/server-key.pem" KEYDIR="$W/keys" \
       CERT="$W/keys/cert.pem" EXPECT_FP="$FP" CERT2="$W/keys/server-cert.pem" \
       DB_AS=- DUMP_AS=- WORKBASE="$W/ram" TMPBASE="$W/ram" DEPLOY_RUN_FILE="$W/deploy/DEPLOY-RUNNING" \
       MIN_TABLES=12 MIN_FREE_MB=1 MIN_MEM_MB=1 SCAN_DIRS="$W/scan" HOOK="$W/hook" \
       OWNER_CERT="$W/keys/cert.pem" SERVER_CERT="$W/keys/server-cert.pem" DRAIN_SECS=0
export KEY_PASSIN="pass:$PASSPHRASE"
# the server has ionice: so must every test run, or the nice/ionice path (which once broke the restore) goes untested
if ! command -v ionice >/dev/null 2>&1; then
    mkdir -p "$W/bin"; printf '#!/bin/sh\n[ "$1" = -c3 ] && shift\nexec "$@"\n' > "$W/bin/ionice"; chmod 755 "$W/bin/ionice"; export PATH="$W/bin:$PATH"
fi
unset KEEP_DAYS KEEP_MIN
# the tool's words go into bash -c '…' below: an apostrophe would end the quote, so it is shown as "
T() { bash "$TOOL" "$@" 2>&1 | tr "'" '"'; return "${PIPESTATUS[0]}"; }
Q() { psql -X -At -d "$1" -c "$2"; }
newest() { ls -1 "$W/out"/abaad-*.dump.cms 2>/dev/null | sort | tail -1; }
count() { ls -1 "$W/out"/abaad-*.dump.cms 2>/dev/null | wc -l | tr -d ' '; }
no_plain() { [ -z "$(ls -A "$W/ram" 2>/dev/null)" ] && [ -z "$(find "$W/out" -name '*.dump' 2>/dev/null)" ]; }
events() { tr '\n' ' ' < "$W/log/events" 2>/dev/null; }
dbs() { Q postgres "select count(*) from pg_database where datname like '$1%'"; }

# an OLD complete backup: the fixed retention must keep it (the 14-day default would delete it)
old="$W/out/abaad-20200101-000000.dump.cms"; printf 'old' > "$old"; printf '%s  %s\n' "$(shasum -a 256 "$old" | cut -d' ' -f1)" "$(basename "$old")" > "$old.sha256"; : > "$old.manifest"

# ── create / list / verify ──────────────────────────────────────────────────
out="$(T create 2>&1)"; rc=$?
B1="$(newest)"
check "T01 create makes an encrypted backup with its .sha256 and .manifest" test $rc -eq 0 -a -s "$B1" -a -s "$B1.sha256" -a -s "$B1.manifest"
check "T02 create keeps retention explicit: a 2020 backup is not pruned (no 14-day default)" test -f "$old"
check "T03 create leaves no plaintext dump" no_plain
check "T04 list shows the new backup" bash -c "bash '$TOOL' list | grep -q '$(basename "$B1" .dump.cms | sed 's/^abaad-//')'"
check "T05 verify latest: checksum and CMS structure" bash -c "bash '$TOOL' verify latest >/dev/null"
check "T06 verify --decrypt with the passphrase-protected key, matches the manifest" bash -c "bash '$TOOL' verify latest --decrypt >/dev/null"
check "T07 verify leaves nothing decrypted behind" no_plain

# ── restore-test: latest and historical ─────────────────────────────────────
sleep 1; Q abaadtest "insert into orders (business_id, total) values (1, 999)" >/dev/null
T create >/dev/null 2>&1; B2="$(newest)"
out="$(T restore-test latest 2>&1)"; rc=$?
check "T08 restore-test latest succeeds with clean invariants" bash -c "[ $rc -eq 0 ] && grep -q 'invariants=clean' <<< '$out'"
check "T09 restore-test reports stock, orders, users and roles" bash -c "grep -q 'branch_stocks=2' <<< '$out' && grep -q 'orders=61' <<< '$out' && grep -q 'model_has_roles=2' <<< '$out' && grep -q 'order_items_on_another_shops_order=0' <<< '$out'"
check "T10 the isolated database is dropped afterwards" test "$(dbs abaad_restoretest_)" = 0
check "T11 production is untouched by restore-test (61 orders)" test "$(Q abaadtest 'select count(*) from orders')" = 61
check "T12 restore-test leaves nothing decrypted behind" no_plain
stamp1="$(basename "$B1" .dump.cms | sed 's/^abaad-//')"
out="$(T restore-test "$stamp1" 2>&1)"; rc=$?
check "T13 restore-test of a historical backup restores ITS content (60 orders)" bash -c "[ $rc -eq 0 ] && grep -q 'orders=60' <<< '$out'"

# ── failures ────────────────────────────────────────────────────────────────
out="$(OWNER_KEY="$W/keys/other-key.pem" KEY_PASSIN= T restore-test latest 2>&1)"; rc=$?
check "T14 the wrong key: refused at decrypt, nothing created" bash -c "[ $rc -ne 0 ] && grep -q 'no key on this server opens' <<< '$out' && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"
out="$(KEY_PASSIN="pass:wrong" T restore-test latest 2>&1)"; rc=$?
check "T15 the wrong passphrase: refused" bash -c "[ $rc -ne 0 ] && grep -q 'passphrase does not open' <<< '$out'"
check "T16 a failed decrypt leaves nothing decrypted" no_plain
cp "$B2" "$W/out/abaad-29990101-000000.dump.cms"; cp "$B2.sha256" "$W/out/abaad-29990101-000000.dump.cms.sha256"; cp "$B2.manifest" "$W/out/abaad-29990101-000000.dump.cms.manifest"
damage "$W/out/abaad-29990101-000000.dump.cms" 300
out="$(T verify 29990101 2>&1)"; rc=$?
check "T17 a damaged backup fails its checksum" bash -c "[ $rc -ne 0 ] && grep -q 'does not match its .sha256' <<< '$out'"
printf '%s  x\n' "$(shasum -a 256 "$W/out/abaad-29990101-000000.dump.cms" | cut -d' ' -f1)" > "$W/out/abaad-29990101-000000.dump.cms.sha256"
out="$(T restore-test 29990101 2>&1)"; rc=$?
check "T18 a damaged backup with a forged checksum still fails at decrypt or archive" bash -c "[ $rc -ne 0 ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"
rmb "$W/out/abaad-29990101-000000.dump.cms"
out="$(MIN_FREE_MB=999999999 T restore-test latest 2>&1)"; rc=$?
check "T19 not enough disk: refused before creating anything" bash -c "[ $rc -ne 0 ] && grep -q 'not enough free disk' <<< '$out'"
check "T20 …and nothing is left decrypted" no_plain
if [ -r /proc/loadavg ]; then
    # a limit below zero: with 0 a machine at rest (load 0.00) is not "busy", the tool rightly starts, and the test failed for nothing
    out="$(START_LOAD_PCT=-1 T restore-test latest 2>&1)"; rc=$?
    check "T21 a busy server: restore-test does not start (protects production)" bash -c "[ $rc -ne 0 ] && grep -q 'server is busy' <<< '$out'"
else ok "T21 (load guard runs on Linux only — skipped here)"; fi
# a dropped SSH session in the middle: SIGHUP must clean everything
# hit it while decrypt/restore runs, three times
hup_ok=1
for i in 1 2 3; do
    bash "$TOOL" restore-test latest >/dev/null 2>&1 & p=$!
    for _ in $(seq 1 200); do [ -n "$(ls -A "$W/ram" 2>/dev/null)" ] && break; sleep 0.01; done
    kill -HUP "$p" 2>/dev/null; wait "$p" 2>/dev/null
done
wait 2>/dev/null
sleep 1
check "T22 a dropped session (SIGHUP) leaves no decrypted file and no temporary database" bash -c "[ -z \"\$(ls -A '$W/ram')\" ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"

# ── invariants block a broken backup ────────────────────────────────────────
Q abaadtest "update journal_lines set debit = debit + 1 where id = 1" >/dev/null
sleep 1; T create >/dev/null 2>&1; BBAD="$(newest)"
Q abaadtest "update journal_lines set debit = debit - 1 where id = 1" >/dev/null
out="$(T restore-test latest 2>&1)"; rc=$?
check "T23 accounting: an unbalanced entry fails restore-test" bash -c "[ $rc -ne 0 ] && grep -q 'unbalanced' <<< '$out'"
# line 1 belongs to entry 1 (shop B, account 3): move it onto shop A's cash account
Q abaadtest "update journal_lines set account_id = 1 where id = 1" >/dev/null
sleep 1; T create >/dev/null 2>&1
Q abaadtest "update journal_lines set account_id = 3 where id = 1" >/dev/null
out="$(T restore-test latest 2>&1)"; rc=$?
check "T24 store isolation: a journal line on another shop's account fails restore-test" bash -c "[ $rc -ne 0 ] && grep -q 'another-shops-account' <<< '$out'"
rmb "$(newest)"; rmb "$BBAD"

# ── production restore ──────────────────────────────────────────────────────
good="$(basename "$B2" .dump.cms | sed 's/^abaad-//')"
Q abaadtest "insert into orders (business_id, total) values (2, 5), (2, 6)" >/dev/null   # live now 63, the backup has 61
n0="$(count)"
out="$(CONFIRM="wrong words" T restore "$good" 2>&1)"; rc=$?
check "T25 restore without the exact confirmation changes nothing (no backup, no staging, live 63)" \
    bash -c "[ $rc -ne 0 ] && [ '$(count)' = '$n0' ] && [ \$(psql -X -At -d abaadtest -c 'select count(*) from orders') = 63 ]"
# a backup that fails its checks: production stays, the staging copy goes, the site was never taken down
Q abaadtest "update journal_lines set debit = debit + 1 where id = 2" >/dev/null; sleep 1; cr="$(T create 2>&1)" || echo "  create for T26 failed: $cr"; BROKEN="$(newest)"
Q abaadtest "update journal_lines set debit = debit - 1 where id = 2" >/dev/null
rm -f "$W/log/events"
out="$(CONFIRM="RESTORE abaadtest FROM $(basename "$BROKEN" .dump.cms | sed 's/^abaad-//')" T restore latest 2>&1)"; rc=$?
check "T26 a restore whose copy fails the checks stops before the swap: live intact, staging dropped, site and queue back on" \
    bash -c "[ $rc -ne 0 ] && [ \$(psql -X -At -d abaadtest -c 'select count(*) from orders') = 63 ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaadtest_restore_%'\") = 0 ] && [ '$(events)' = 'down queue-stop queue-start up ' ] && [ ! -e '$W/state/restore.state' ]"
rmb "$BROKEN"
check "T27 …and the failed restore left nothing decrypted" no_plain
rm -f "$W/log/events"; n1="$(count)"
out="$(CONFIRM="RESTORE abaadtest FROM $good" T restore "$good" 2>&1)"; rc=$?
old_db="$(Q postgres "select datname from pg_database where datname like 'abaadtest_pre_restore_%' order by 1 desc limit 1")"
check "T28 restore succeeds" test $rc -eq 0
check "T29 a backup of the current state was taken first" test "$(count)" -gt "$n1"
check "T30 the live database now holds the backup (61 orders)" test "$(Q abaadtest 'select count(*) from orders')" = 61
check "T31 the previous database is kept, with its 63 orders" bash -c "[ -n '$old_db' ] && [ \$(psql -X -At -d '$old_db' -c 'select count(*) from orders') = 63 ]"
check "T32 the restored database belongs to the app's role, and the app can connect" \
    bash -c "[ \$(psql -X -At -d postgres -c \"select pg_get_userbyid(datdba) from pg_database where datname='abaadtest'\") = appuser ] && [ \$(psql -X -At -d postgres -c \"select has_database_privilege('appuser','abaadtest','CONNECT')\") = t ]"
check "T33 the tables belong to the app's role (no superuser-owned objects)" test "$(Q abaadtest "select count(*) from pg_tables where schemaname='public' and tableowner <> 'appuser'")" = 0
check "T34 the kept database is closed to the app" test "$(Q postgres "select has_database_privilege('appuser','$old_db','CONNECT')")" = f
check "T35 the site and the queue stop BEFORE the safety backup and STAY off after the swap (only the app's read check ran)" test "$(events)" = "down queue-stop migrations "
check "T35b the restore output shows the backup's age and what is lost" bash -c "grep -q 'LOST:' <<< \"\$1\" && grep -q 'days' <<< \"\$1\"" _ "$out"
check "T36 the production restore left nothing decrypted" no_plain

# ── status, pre-deploy ──────────────────────────────────────────────────────
printf 'PGDMP-synthetic' > "$W/scan/leftover.dump"
out="$(T status 2>&1)"; rc=$?
check "T37 status flags an unencrypted database copy and exits non-zero" bash -c "[ $rc -ne 0 ] && grep -q 'unencrypted database copies' <<< '$out'"
rm -f "$W/scan/leftover.dump"
out="$(T status 2>&1)"; rc=$?
check "T38 status names the pending restore and the key mode" bash -c "[ $rc -ne 0 ] && grep -q 'restore is not finished' <<< '$out' && grep -q 'passphrase-protected' <<< '$out'"
n2="$(count)"; out="$(T pre-deploy 2>&1)"; rc=$?
check "T39 pre-deploy refuses while a restore is unfinished (the deploy stops)" bash -c "[ $rc -ne 0 ] && grep -q 'restore is not finished' <<< '$out' && [ '$(count)' = '$n2' ]"
out="$(CONFIRM="wrong" T resume 2>&1)"; rc=$?
check "T39b resume without the exact words changes nothing" bash -c "[ $rc -ne 0 ] && [ -e '$W/state/restore.state' ]"
rm -f "$W/log/events"; out="$(CONFIRM="RESUME abaadtest" T resume 2>&1)"; rc=$?
check "T39c resume shows waiting jobs' warning, then queue and site come back, state cleared" bash -c "[ $rc -eq 0 ] && grep -q 'run AGAIN' <<< '$out' && [ '$(events)' = 'migrations queue-start up health ' ] && [ ! -e '$W/state/restore.state' ]"
mkdir "$W/out/.lock"; ( sleep 3; rmdir "$W/out/.lock" ) & n2="$(count)"; sleep 1
out="$(WAIT_LOCK_SECS=20 T pre-deploy 2>&1)"; rc=$?
check "T39d pre-deploy waits for a running daily backup instead of failing" test $rc -eq 0 -a "$(count)" -gt "$n2"
out="$(T pre-deploy now 2>&1)"; rc=$?
check "T39e pre-deploy takes no arguments" bash -c "[ $rc -ne 0 ] && grep -q 'no arguments' <<< '$out'"
out="$(OWNER_KEY="$W/nowhere.pem" T restore-test latest 2>&1)"; rc=$?
check "T40 no key on the server: restore-test says so, creates nothing" bash -c "[ $rc -ne 0 ] && grep -q 'no key on this server opens' <<< '$out' && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"

# a second backup in the same second must not replace the first (it once replaced the backup chosen for a restore)
for d in 0 1 2; do
    s="$(date -u -r $(( $(date +%s) + d )) +%Y%m%d-%H%M%S 2>/dev/null || date -u -d "@$(( $(date +%s) + d ))" +%Y%m%d-%H%M%S)"
    printf 'placeholder' > "$W/out/abaad-$s.dump.cms"
done
out="$(KEEP_DAYS=3650 KEEP_MIN=14 bash "$BACKUP_SCRIPT" 2>&1)"; rc=$?
check "T41 the backup script never overwrites an existing backup with the same name" bash -c "[ $rc -ne 0 ] && grep -q 'already exists' <<< '$out' && [ \$(grep -l placeholder '$W'/out/*.dump.cms | wc -l) -eq 3 ]"
out="$(T create 2>&1)"; rc=$?
check "T41b the tool waits for a free second instead: a new backup, the three others intact" bash -c "[ $rc -eq 0 ] && [ \$(grep -l placeholder '$W'/out/*.dump.cms | wc -l) -eq 3 ]"

. "$ROOT/tests/ops-backup/run-more.sh"

printf '\n%s passed, %s failed\n' "$PASS" "$FAILS"
[ "$FAILS" = 0 ]
