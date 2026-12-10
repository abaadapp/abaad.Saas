# ABAAD — the second half of tests/ops-backup/run.sh (sourced by it: same cluster, same helpers).
# Crashes (kill -9, a PostgreSQL restart = a reboot), faults in the swap and after it, the deploy/restore lock,
# rollback, recover, the two-recipient encryption, guarded removal, and the restore-test watchdog/timer.

for f in "$W"/out/abaad-*.dump.cms; do grep -q placeholder "$f" 2>/dev/null && rmb "$f"; done
stale() { psql -X -At -d postgres -c "select count(*) from pg_database where datname like '$1%'"; }
orders() { Q abaadtest 'select count(*) from orders'; }
GOOD_FROM="RESTORE abaadtest FROM $good"

# ── the deploy and a restore never run together ─────────────────────────────
echo "deploy from abc · pid 1 · step: migrations" > "$W/deploy/DEPLOY-RUNNING"
out="$(CONFIRM="$GOOD_FROM" T restore "$good" 2>&1)"; rc=$?
check "T42 a restore refuses while a deploy runs (DEPLOY-RUNNING), nothing touched" bash -c "[ $rc -ne 0 ] && grep -q 'deploy is running' <<< '$out' && [ ! -e '$W/state/restore.state' ]"
rm -f "$W/deploy/DEPLOY-RUNNING"
mkdir -p "$W/state/lock"; sleep 30 & SLEEPER=$!; echo "$SLEEPER" > "$W/state/lock/pid"; echo "restore $(date)" > "$W/state/lock/what"
out="$(T pre-deploy 2>&1)"; rc=$?
check "T43 pre-deploy refuses while a production restore holds the lock" bash -c "[ $rc -ne 0 ] && grep -q 'restore is running' <<< '$out'"
kill "$SLEEPER" 2>/dev/null; wait "$SLEEPER" 2>/dev/null
out="$(T pre-deploy 2>&1)"; rc=$?
check "T44 a lock left by a dead process does not block (pre-deploy goes on)" test $rc -eq 0
rm -rf "$W/state/lock"

# ── faults inside the restore ───────────────────────────────────────────────
live_before="$(orders)"
rm -f "$W/log/events"
out="$(FAIL_AT=swap2 CONFIRM="$GOOD_FROM" T restore "$good" 2>&1)"; rc=$?
check "T45 the second rename fails: the live database is renamed back, untouched, site and queue back on" \
    bash -c "[ $rc -ne 0 ] && grep -q 'renamed back' <<< '$out' && [ '$(orders)' = '$live_before' ] && [ '$(events)' = 'down queue-stop queue-start up ' ] && [ ! -e '$W/state/restore.state' ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaadtest_restore_%'\") = 0 ]"
Q abaadtest "insert into orders (business_id, total) values (1, 1)" >/dev/null; live_before="$(orders)"
rm -f "$W/log/events"
out="$(FAIL_AT=postcheck CONFIRM="$GOOD_FROM" T restore "$good" 2>&1)"; rc=$?
check "T46 the checks after the swap fail: swapped back automatically, live as before, the restored copy kept aside, site back" \
    bash -c "[ $rc -ne 0 ] && grep -q 'previous database is back' <<< '$out' && [ '$(orders)' = '$live_before' ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaadtest_failed_restore_%'\") -ge 1 ] && [ \"\$(tail -2 '$W/log/events' | tr '\n' ' ')\" = 'queue-start up ' ] && [ ! -e '$W/state/restore.state' ]"
check "T46b the database put back belongs to the app again" test "$(Q postgres "select pg_get_userbyid(datdba) from pg_database where datname='abaadtest'")" = appuser
check "T46c the restored copy set aside is closed to the app" test "$(Q postgres "select bool_or(has_database_privilege('appuser', datname, 'CONNECT')) from pg_database where datname like 'abaadtest_failed_restore_%'")" = f

# ── crashes: kill -9 before the swap, then recover ──────────────────────────
rm -f "$W/log/events"
KILL_ON=queue-stop CONFIRM="$GOOD_FROM" T restore "$good" >/dev/null 2>&1
check "T47 a kill -9 right after the site went down leaves the state file (phase before the swap)" bash -c "grep -q '^phase=confirmed' '$W/state/restore.state'"
out="$(T pre-deploy 2>&1)"; rc=$?
check "T47b …and the deploy refuses until it is recovered" bash -c "[ $rc -ne 0 ] && grep -q 'restore is not finished' <<< '$out'"
out="$(T recover 2>&1)"; rc=$?
check "T48 recover: production never replaced → queue and site back on, state cleared, lock taken over" \
    bash -c "[ $rc -eq 0 ] && grep -q 'never replaced' <<< '$out' && [ \"\$(tail -2 '$W/log/events' | tr '\n' ' ')\" = 'queue-start up ' ] && [ ! -e '$W/state/restore.state' ] && [ '$(orders)' = '$live_before' ]"

# ── a crash AFTER the swap + a PostgreSQL restart (a reboot), then rollback-restore ──
rm -f "$W/log/events"
KILL_ON=migrations CONFIRM="$GOOD_FROM" T restore "$good" >/dev/null 2>&1
pg_ctl -D "$W/pg" -m immediate -w restart -o "-c listen_addresses='' -c unix_socket_directories='$SOCK' -p $PORT" -l "$W/pg.log" >/dev/null 2>&1
check "T49 killed after the swap (and PostgreSQL restarted): state says swapped, live holds the backup (61)" bash -c "grep -q '^phase=swapped' '$W/state/restore.state' && [ '$(orders)' = 61 ]"
out="$(T recover 2>&1)"; rc=$?
check "T50 recover after the swap does NOT start the site or the queue; it offers resume / rollback-restore" \
    bash -c "[ $rc -eq 0 ] && grep -q 'WAS replaced' <<< '$out' && ! grep -q 'queue-start' '$W/log/events'"
out="$(CONFIRM="ROLL BACK abaadtest" T rollback-restore 2>&1)"; rc=$?
check "T51 rollback-restore puts the previous database back ($live_before orders), owned by the app; site and queue stay off" \
    bash -c "[ $rc -eq 0 ] && [ '$(orders)' = '$live_before' ] && [ \$(psql -X -At -d postgres -c \"select pg_get_userbyid(datdba) from pg_database where datname='abaadtest'\") = appuser ] && ! grep -q 'queue-start' '$W/log/events'"
out="$(CONFIRM="RESUME abaadtest" T resume 2>&1)"; rc=$?
check "T52 …then resume turns them on" bash -c "[ $rc -eq 0 ] && [ \"\$(tail -2 '$W/log/events' | tr '\n' ' ')\" = 'up health ' ]"

# ── migrations: a backup made by NEWER code is refused; pending migrations block resume ──
NEWB="$(newest)"; cp "$NEWB" "$W/out/abaad-29991231-000000.dump.cms"; cp "$NEWB.sha256" "$W/out/abaad-29991231-000000.dump.cms.sha256"
sed 's/^last_migration=.*/last_migration=2099_01_01_000000_from_the_future/' "$NEWB.manifest" > "$W/out/abaad-29991231-000000.dump.cms.manifest"
out="$(CONFIRM="RESTORE abaadtest FROM 29991231-000000" T restore 29991231 2>&1)"; rc=$?
check "T53 a backup whose last migration is not in this code is refused before anything" bash -c "[ $rc -ne 0 ] && grep -q 'NEWER code' <<< '$out' && [ ! -e '$W/state/restore.state' ]"
rmb "$W/out/abaad-29991231-000000.dump.cms"

# ── the encryption: failure stops pre-deploy; two recipients ────────────────
n3="$(count)"; out="$(CERT="$W/keys/other-cert.pem" T pre-deploy 2>&1)"; rc=$?
check "T54 a certificate that is not the owner's: pre-deploy fails (the deploy stops), no file written" bash -c "[ $rc -ne 0 ] && [ '$(count)' = '$n3' ] && [ -z \"\$(ls -A '$W/out' | grep part)\" ]"
OWNER_ONLY="$(newest)"
cp "$W/keys/srv-cert.pem" "$W/keys/server-cert.pem"; cp "$W/keys/srv-key.pem" "$W/keys/server-key.pem"
echo "not-the-fingerprint" > "$W/keys/server-cert.fp"
out="$(T create 2>&1)"; rc=$?
check "T55 a second certificate that does not match its pinned fingerprint: the backup fails" bash -c "[ $rc -ne 0 ] && grep -q 'pinned fingerprint' <<< '$out'"
openssl x509 -in "$W/keys/server-cert.pem" -noout -fingerprint -sha256 | cut -d= -f2 > "$W/keys/server-cert.fp"
sleep 1; T create >/dev/null 2>&1; DUAL="$(newest)"
out="$(KEY_PASSIN= T restore-test latest </dev/null 2>&1)"; rc=$?
check "T56 a new backup opens with the server key alone, unattended (no passphrase)" bash -c "[ $rc -eq 0 ] && grep -q 'key=server' <<< '$out'"
out="$(SERVER_KEY="$W/nowhere" T verify latest --decrypt 2>&1)"; rc=$?
check "T57 …and with the owner's key alone (recovery when the server is lost)" bash -c "[ $rc -eq 0 ] && grep -q 'owner key' <<< '$out'"
check "T57b the manifest names both recipients" bash -c "grep -q '^recipients_sha256=.*,' '$DUAL.manifest'"
out="$(KEY_PASSIN= T restore-test "$(basename "$OWNER_ONLY" .dump.cms | sed 's/^abaad-//')" </dev/null 2>&1)"; rc=$?
check "T58 an older owner-only backup, unattended: refused — it needs the passphrase typed at a terminal" bash -c "[ $rc -ne 0 ] && grep -q 'only the owner'  <<< '$out'"

# ── guarded removal and the sweep after a kill -9 ───────────────────────────
mkdir -p "$W/victim"; echo keep > "$W/victim/precious"
ln -s "$W/victim" "$W/ram/abaad-restore.evil"
bash "$TOOL" restore-test latest >/dev/null 2>&1 & p=$!
for _ in $(seq 1 300); do [ -n "$(ls -d "$W"/ram/abaad-restore.?????? 2>/dev/null)" ] && break; sleep 0.01; done
kill -9 "$p" 2>/dev/null; wait "$p" 2>/dev/null
out="$(T restore-test latest 2>&1)"; rc=$?
check "T59 after a kill -9 the next restore-test sweeps the stale RAM directory and test database, then passes" \
    bash -c "[ $rc -eq 0 ] && [ -z \"\$(ls -d '$W'/ram/abaad-restore.?????? 2>/dev/null)\" ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"
check "T60 a symlink named like a work directory is never followed or removed" bash -c "[ -L '$W/ram/abaad-restore.evil' ] && [ -f '$W/victim/precious' ]"
rm -f "$W/ram/abaad-restore.evil"
out="$(RESTORE_TEST_MAX_SECS=0 T restore-test latest 2>&1)"; rc=$?
check "T61 the restore-test time limit stops it and cleans everything" bash -c "[ $rc -ne 0 ] && [ -z \"\$(ls -A '$W/ram')\" ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"
if [ -r /proc/loadavg ]; then
    out="$(FAIL_AT=slow WATCH_SECS=1 ABORT_LOAD_PCT=-1 T restore-test latest 2>&1)"; rc=$?
    check "T62 the watchdog stops a restore-test when the server is busy, nothing kept" bash -c "[ $rc -ne 0 ] && grep -q 'watchdog' <<< '$out' && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaad_restoretest_%'\") = 0 ]"
else ok "T62 (the watchdog reads /proc: Linux only — skipped here)"; fi
check "T63 nothing decrypted is left anywhere after all of it" no_plain
check "T64 as a non-root user without ABAAD_BACKUP_TEST the tool refuses to run" bash -c "! env -u ABAAD_BACKUP_TEST bash '$TOOL' status >/dev/null 2>&1"
out="$(SERVER_KEY="$W/nowhere" T verify all --decrypt 2>&1)"; rc=$?
check "T65 verify all --decrypt: every real backup opens with the owner's key, the fake 2020 one fails, nothing decrypted left" \
    bash -c "[ $rc -ne 0 ] && grep -q 'FAIL abaad-20200101-000000' <<< '$out' && [ \$(grep -c '^OK .*key=owner' <<< '$out') -ge 5 ] && grep -q ' 1 failed' <<< '$out' && [ -z \"\$(ls -A '$W/ram')\" ]"
check "T66 the manifest names who made each backup (pre-deploy / manual)" bash -c "grep -l '^made_by=pre-deploy' '$W'/out/*.manifest >/dev/null && grep -l '^made_by=manual' '$W'/out/*.manifest >/dev/null"
# a real terminal, no KEY_PASSIN: the passphrase is read from the tty even while the backup list is being read
if command -v script >/dev/null 2>&1; then
    if [ "$(uname)" != Darwin ]; then
        out="$( (sleep 2; printf '%s\n' "$PASSPHRASE") | env -u KEY_PASSIN SERVER_KEY="$W/nowhere" script -qec "bash '$TOOL' verify all --decrypt" /dev/null 2>&1 | tr "'" '"')"
    else
        out="$( (sleep 2; printf '%s\n' "$PASSPHRASE") | env -u KEY_PASSIN SERVER_KEY="$W/nowhere" script -q /dev/null bash "$TOOL" verify all --decrypt 2>&1 | tr "'" '"')"
    fi
    check "T67 verify all at a real terminal asks the passphrase once and opens every real backup" bash -c "! grep -q 'run it from a terminal' <<< '$out' && [ \$(grep -c 'key=owner' <<< '$out') -ge 5 ] && [ \$(grep -c 'Passphrase of the owner' <<< '$out') = 1 ]"
else ok "T67 (no script(1) here — skipped)"; fi
