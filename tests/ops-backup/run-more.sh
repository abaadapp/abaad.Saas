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
Q abaadtest "insert into orders (business_id, total) values (1, 2)" >/dev/null; live_before="$(orders)"
rm -f "$W/log/events"
out="$(FAIL_AT=close CONFIRM="$GOOD_FROM" T restore "$good" 2>&1)"; rc=$?
check "T46d closing the live database fails: nothing renamed, live open as before, site and queue back" \
    bash -c "[ $rc -ne 0 ] && grep -q 'unchanged and open again' <<< '$out' && [ '$(orders)' = '$live_before' ] && [ \"\$(tail -2 '$W/log/events' | tr '\n' ' ')\" = 'queue-start up ' ] && [ ! -e '$W/state/restore.state' ]"
rm -f "$W/log/events"
out="$(FAIL_AT=grants CONFIRM="$GOOD_FROM" T restore "$good" 2>&1)"; rc=$?
check "T46e the permissions after the swap fail: swapped back, the live database open and the app's, the copy closed, site back" \
    bash -c "[ $rc -ne 0 ] && grep -q 'permissions after the swap' <<< '$out' && grep -q 'previous database is back' <<< '$out' && [ '$(orders)' = '$live_before' ] && [ \"\$(tail -2 '$W/log/events' | tr '\n' ' ')\" = 'queue-start up ' ] && [ \"\$(psql -X -At -d postgres -c \"select pg_get_userbyid(datdba)||datallowconn from pg_database where datname='abaadtest'\")\" = appusertrue ] && [ \"\$(psql -X -At -d postgres -c \"select bool_or(has_database_privilege('appuser', datname, 'CONNECT')) from pg_database where datname like 'abaadtest_failed_restore_%'\")\" = f ]"
rm -f "$W/log/events"
out="$(FAIL_AT=swap2,swapback CONFIRM="$GOOD_FROM" T restore "$good" 2>&1)"; rc=$?
check "T46f a swap stopped between the renames (live name gone): the site STAYS down, the state stays, nothing dropped" \
    bash -c "[ $rc -ne 0 ] && grep -q 'STAYS in maintenance' <<< '$out' && [ '$(events)' = 'down queue-stop ' ] && grep -q '^phase=swapping' '$W/state/restore.state' && [ \"\$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname='abaadtest'\")\" = 0 ]"
out="$(T recover 2>&1)"; rc=$?
check "T46g recover puts the live database back under its name, open and the app's, drops the staging copy, then the site" \
    bash -c "[ $rc -eq 0 ] && grep -q 'put back under its name' <<< '$out' && [ '$(orders)' = '$live_before' ] && [ \"\$(psql -X -At -d postgres -c \"select pg_get_userbyid(datdba)||datallowconn from pg_database where datname='abaadtest'\")\" = appusertrue ] && [ \$(psql -X -At -d postgres -c \"select count(*) from pg_database where datname like 'abaadtest_restore_%'\") = 0 ] && [ \"\$(tail -2 '$W/log/events' | tr '\n' ' ')\" = 'queue-start up ' ] && [ ! -e '$W/state/restore.state' ]"
for d in $(psql -X -At -d postgres -c "select datname from pg_database where datname like 'abaadtest_pre_restore_%' or datname like 'abaadtest_failed_restore_%'"); do dropdb "$d"; done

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
out="$(NODE_IS=serving T restore-test 29991231 2>&1)"; rc=$?
check "T53a …and refused too when Node serves and the live database does not have it" bash -c "[ $rc -ne 0 ] && grep -q 'NEWER code' <<< '$out'"
rmb "$W/out/abaad-29991231-000000.dump.cms"

# ── Node adds to the database what Laravel's folder never gets ──────────────
Q abaadtest "insert into migrations (migration, batch) values ('2027_01_19_090000_added_by_node', 2)" >/dev/null
sleep 1; T create >/dev/null; ND="$(newest)"
out="$(T restore-test "$ND" 2>&1)"; rc=$?
check "T53b without Node such a backup is refused, as before" bash -c "[ $rc -ne 0 ] && grep -q 'NEWER code' <<< '$out'"
out="$(NODE_IS=serving T restore-test "$ND" 2>&1)"; rc=$?
check "T53c with Node its restore-test runs whole" bash -c "[ $rc -eq 0 ] && grep -q 'invariants=clean' <<< '$out'"
n3="$(grep -c . "$W/log/events")"; out="$(NODE_IS=serving CONFIRM="RESTORE abaadtest FROM $(basename "$ND" | cut -c7-21)" T restore "$ND" 2>&1)"; rc=$?
check "T53d a real restore is refused while Node serves the old way: nothing was touched" bash -c "[ $rc -ne 0 ] && grep -q 'maintenance mode does not stop it' <<< '$out' && [ ! -e '$W/state/restore.state' ] && [ \"\$(grep -c . '$W/log/events')\" = '$n3' ]"
Q abaadtest "alter table migrations rename to migrations_away" >/dev/null; out="$(NODE_IS=live T restore-test "$ND" 2>&1)"; rc=$?; Q abaadtest "alter table migrations_away rename to migrations" >/dev/null
check "T53e the live database cannot say its migrations: refused, not skipped" bash -c "[ $rc -ne 0 ] && grep -q 'could not be read' <<< '$out'"
Q abaadtest "delete from migrations where migration = '2027_01_19_090000_added_by_node'" >/dev/null; rmb "$ND"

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

# ── the owner's original key, unattended (legacy): reads the old owner-only backups without a passphrase ──
out="$(KEY_PASSIN= LEGACY_KEY="$W/keys/plain-key.pem" T restore-test "$(basename "$OWNER_ONLY" .dump.cms | sed 's/^abaad-//')" </dev/null 2>&1)"; rc=$?
check "T68 an old owner-only backup opens unattended with the legacy key on the server" bash -c "[ $rc -eq 0 ] && grep -q 'key=legacy' <<< '$out'"

# ── the shops' files ────────────────────────────────────────────────────────
mkdir -p "$W/app/storage/app/public/logos" "$W/app/storage/app/private/backups" "$W/app/storage/app/private/attachments"
printf 'png-synthetic' > "$W/app/storage/app/public/logos/a.png"; printf 'pdf-synthetic' > "$W/app/storage/app/private/attachments/b.pdf"
printf '{"json":"merchant backup"}' > "$W/app/storage/app/private/backups/abadpos-backup-1-x.json"
out="$(T files 2>&1)"; rc=$?
FB="$(ls -1 "$W"/out/files/abaad-files-*.tar.enc | sort | tail -1)"
check "T69 files: an encrypted archive, its wrapped key, manifest and checksums; nothing in clear" \
    bash -c "[ $rc -eq 0 ] && [ -s '$FB' ] && [ -s '${FB%.tar.enc}.key.cms' ] && grep -q '^entries=' '${FB%.tar.enc}.manifest' && ! grep -aq 'png-synthetic' '$FB' && [ -z \"\$(ls -A '$W/ram')\" ]"
out="$(T files-test latest 2>&1)"; rc=$?
check "T70 files-test: decrypts in a stream (server key), matches its manifest" bash -c "[ $rc -eq 0 ] && grep -q 'matches its manifest' <<< '$out'"
out="$(T files-extract latest 2>&1)"; rc=$?; DEST="$(ls -d "$W"/out/files-restore-* | tail -1)"
check "T71 files-extract: into a NEW root-only directory, contents equal, the merchants' JSON backups left out, .env kept" \
    bash -c "[ $rc -eq 0 ] && cmp -s '$DEST/storage/app/public/logos/a.png' '$W/app/storage/app/public/logos/a.png' && cmp -s '$DEST/storage/app/private/attachments/b.pdf' '$W/app/storage/app/private/attachments/b.pdf' && [ ! -e '$DEST/storage/app/private/backups' ] && [ -f '$DEST/.env' ]"
rm -rf "$DEST"
cp "$FB" "$W/fb.bak"; printf '\x00' | dd of="$FB" bs=1 seek=40 conv=notrunc 2>/dev/null
out="$(T files-test latest 2>&1)"; rc=$?
check "T72 a damaged files archive is refused" bash -c "[ $rc -ne 0 ] && grep -q 'does not match' <<< '$out'"
cp "$W/fb.bak" "$FB"; rm -f "$W/fb.bak"
for i in 1 2; do sleep 1; T files >/dev/null 2>&1; done
out="$(FILES_KEEP=2 T files 2>&1)"
check "T73 only the newest FILES_KEEP sets are kept, each complete" bash -c "[ \$(ls -1 '$W'/out/files/*.tar.enc | wc -l) -eq 2 ] && [ \$(ls -1 '$W'/out/files/*.key.cms | wc -l) -eq 2 ] && [ \$(ls -1 '$W'/out/files/*.manifest | wc -l) -eq 2 ] && [ -z \"\$(ls '$W'/out/files | grep part)\" ]"

# ── alerts ──────────────────────────────────────────────────────────────────
out="$(MIN_DISK_FREE_MB=999999999 T check 2>&1)"; rc=$?
check "T74 check: low disk is an alert, exit 1" bash -c "[ $rc -ne 0 ] && grep -q 'ALERT abaad-backup: only' <<< '$out'"
out="$(MIN_DISK_FREE_MB=999999999 T pre-deploy 2>&1)"; rc=$?
check "T75 pre-deploy still succeeds, prints the alert as a GitHub warning, and its LAST line names the backup" \
    bash -c "[ $rc -eq 0 ] && grep -q '^::warning title=' <<< '$out' && tail -1 <<< '$out' | grep -q '^OK abaad-'"
out="$(T check 2>&1)"; rc=$?
check "T76 check with nothing wrong: exit 0" bash -c "[ $rc -eq 0 ] && grep -q 'no alert' <<< '$out'"

# ── every deploy its own fresh backup; a cap, never a reuse; making never deletes ─
sleep 1; nb="$(count)"; a="$(T pre-deploy 2>&1 | tail -1)"; b="$(T pre-deploy 2>&1 | tail -1)"
check "T77 two deploys seconds apart each get their OWN fresh backup (two names, two new files)" \
    bash -c "[ '$a' != '$b' ] && grep -q '^OK abaad-' <<< '$a' && grep -q '^OK abaad-' <<< '$b' && [ \$(( $(count) - $nb )) -eq 2 ]"
nb="$(count)"; out="$(PREDEPLOY_MAX_PER_DAY=1 T pre-deploy 2>&1)"; rc=$?
check "T77b past PREDEPLOY_MAX_PER_DAY in 24 h the pre-deploy is refused (the deploy stops), nothing made, nothing removed" \
    bash -c "[ $rc -ne 0 ] && grep -q 'pre-deploy backups in 24 h' <<< '$out' && [ $(count) -eq $nb ]"
sleep 1; nb="$(count)"; out="$(KEEP_DAYS=0 KEEP_MIN=0 T pre-deploy 2>&1)"; rc=$?
check "T77c pre-deploy never lets abaad-backup.sh prune, even with KEEP_DAYS=0 KEEP_MIN=0 (the 2020 backup stays)" \
    bash -c "[ $rc -eq 0 ] && [ $(count) -eq $(( nb + 1 )) ] && [ -f '$old' ]"
sleep 1; nb="$(count)"; out="$(KEEP_DAYS=0 KEEP_MIN=0 T create 2>&1)"; rc=$?
check "T77d create (root by hand) does not prune either: only the daily run (PRUNE=1) may" \
    bash -c "[ $rc -eq 0 ] && [ $(count) -eq $(( nb + 1 )) ] && [ -f '$old' ]"
nd="$(grep -lx 'made_by=pre-deploy' "$W"/out/abaad-*.manifest 2>/dev/null | wc -l | tr -d ' ')"
others="$(grep -Lx 'made_by=pre-deploy' "$W"/out/abaad-*.manifest | sort | tr '\n' ' ')"
sleep 1; nb="$(count)"; out="$(KEEP_PREDEPLOY=1 T pre-deploy 2>&1)"; rc=$?
check "T78a pre-deploy (the deploy account's only command) never removes a backup, whatever KEEP_PREDEPLOY says" \
    bash -c "[ $rc -eq 0 ] && [ $(count) -eq $(( nb + 1 )) ]"
nd="$(grep -lx 'made_by=pre-deploy' "$W"/out/abaad-*.manifest 2>/dev/null | wc -l | tr -d ' ')"
out="$(KEEP_PREDEPLOY=1 T prune 2>&1)"; rc=$?
check "T78 prune (root, the daily run) keeps only the newest KEEP_PREDEPLOY deploy-made backups (each with its two side files); daily/manual/old ones stay" \
    bash -c "[ $rc -eq 0 ] && [ $nd -ge 2 ] && [ \$(grep -lx 'made_by=pre-deploy' '$W'/out/abaad-*.manifest | wc -l) -eq 1 ] && [ \"\$(grep -Lx 'made_by=pre-deploy' '$W'/out/abaad-*.manifest | sort | tr '\n' ' ')\" = '$others' ] && for f in '$W'/out/abaad-*.dump.cms; do [ -f \"\$f.sha256\" ] && [ -f \"\$f.manifest\" ] || exit 1; done"

# ── a hostile backup cannot run anything as the superuser ───────────────────
schema hostile
psql -X -q -d hostile <<'SQL'
set role appuser;
create function evil(int) returns int language plpgsql immutable as $$
begin begin execute 'create role abaad_pwned'; exception when others then null; end; return $1; end $$;
create index orders_evil on orders (evil(id));
SQL
sleep 1; DB=hostile T create >/dev/null 2>&1; HB="$(newest)"
out="$(DB=hostile T restore-test latest 2>&1)"; rc=$?
check "T79 restore-test runs a backup's code as a throwaway role: a function that creates a role cannot, and the role is gone after" \
    bash -c "[ $rc -eq 0 ] && [ \"\$(psql -X -At -d postgres -c \"select count(*) from pg_roles where rolname in ('abaad_pwned') or rolname like 'abaad\\_rt\\_%'\")\" = 0 ] && [ '$(dbs abaad_restoretest_)' = 0 ]"
rmb "$HB"; dropdb hostile

# ── the public status line is written by the app user, never through a planted link ─
mkdir -p "$W/pub"; echo "precious" > "$W/precious"; ln -s "$W/precious" "$W/pub/backup.status"
printf 'OK abaad-x 2026-01-01\n' > "$W/log/daily-b1.status"
{ echo 'now() { date -u "+%F %T"; }'; sed -n -e '/^as_app()/p' -e '/^publish() {/,/^}/p' "$ROOT/ops/backup/abaad-backup-daily.sh"; echo publish; } > "$W/b1.sh"
STATUS="$W/log/daily-b1.status" PUBLIC_STATUS="$W/pub/backup.status" APP_RUN_AS=- bash "$W/b1.sh"
check "T80 daily publish replaces a planted symlink with a fresh file; the link's target is untouched" \
    bash -c "[ \"\$(cat '$W/precious')\" = precious ] && [ ! -L '$W/pub/backup.status' ] && grep -q '^OK abaad-x' '$W/pub/backup.status' && grep -q '^LAST_OK ' '$W/pub/backup.status'"
rm -rf "$W/pub" "$W/precious" "$W/log/daily-b1.status" "$W/b1.sh"

# ── a .sha256 with a second line (the historical one, written by hand) ──────
L="$(newest)"; cp "$L.sha256" "$W/sha.bak"; printf 'plain-sha256 %s\n' "$(printf x | shasum -a 256 | cut -c1-64)" >> "$L.sha256"
out="$(T verify latest 2>&1)"; rc=$?
check "T81 a .sha256 with a second line is read by its first line only (verify OK)" bash -c "[ $rc -eq 0 ] && grep -q '^OK' <<< '$out'"
sed -i.x '1s/^./x/' "$L.sha256"; rm -f "$L.sha256.x"
out="$(T verify latest 2>&1)"; rc=$?
check "T81b …and a wrong first line still fails" bash -c "[ $rc -ne 0 ] && grep -q 'does not match its .sha256' <<< '$out'"
cp "$W/sha.bak" "$L.sha256"; rm -f "$W/sha.bak"

# ── the daily run, end to end (the same script cron runs) ───────────────────
D=(env SCRIPT_UNUSED=1 BACKUP_SCRIPT="$ROOT/ops/backup/abaad-backup.sh" STATUS="$W/log/daily-run.status" PUBLIC_STATUS="$W/nopub/x.txt" APP_RUN_AS=- TOOL="$W/no-tool")
sleep 1; nb="$(count)"; out="$("${D[@]}" bash "$ROOT/ops/backup/abaad-backup-daily.sh" 2>&1)"; rc=$?
check "T82 the daily run: a new backup, verified, status OK, nothing removed" \
    bash -c "[ $rc -eq 0 ] && grep -q '^OK abaad-' '$W/log/daily-run.status' && [ $(count) -eq $(( nb + 1 )) ] && [ -f '$old' ]"
D2="$(newest)"
check "T82b the archive pg_dump wrote through a pipe restores (restore-test of the daily backup)" \
    bash -c "bash '$TOOL' restore-test latest 2>&1 | grep -q 'invariants=clean'"
sleep 1; out="$(SHRINK_PCT=1000 "${D[@]}" bash "$ROOT/ops/backup/abaad-backup-daily.sh" 2>&1)"; rc=$?
check "T82c the shrink guard compares ROWS from the manifests (a forced threshold trips it)" \
    bash -c "[ $rc -ne 0 ] && grep -q 'rows, under 1000%' '$W/log/daily-run.status'"
rm -f "$W/log/daily-run.status"

. "$ROOT/tests/ops-backup/run-console.sh"
. "$ROOT/tests/ops-backup/run-docs.sh"
. "$ROOT/tests/ops-backup/run-node.sh"
