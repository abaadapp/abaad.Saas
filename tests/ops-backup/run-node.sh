# shellcheck shell=bash disable=SC2015,SC2154
# Sourced by run.sh: the backup tool beside Node, which serves the shops since 2026-12-29.
#   one at a time — an install of Node (which holds the lock alone) and any backup or restore (which share it) never run together;
#   a restore     — takes everything away from Node BEFORE maintenance mode, which Node does not know, and stops if it cannot;
#   the shape     — what a package of Node added to the database has no file in Laravel's folder: its backups are still restorable,
#                   and a backup from before it says that Node must not come back over it.
L="$W/install.lock"; NF="$W/node-full.sh"; NS="$W/node-state"; export INSTALL_LOCK="$L"
cat > "$NF" <<'N'
#!/usr/bin/env bash
s="$(dirname "$0")"; echo "node-$1" >> "$s/log/events"
[ "$1" != back ] || [ -e "$s/node-stuck" ] || echo laravel > "$s/node-state"
if [ "$(cat "$s/node-state")" = node ]; then echo "screens:   node   (Node: serve)"; echo "queue:     Node   (1 worker, must be 1)"; echo "schedule:  30 of 36 tasks with Node, 6 with Laravel"
else echo "screens:   laravel   (Node: shadow)"; echo "queue:     Laravel   (1 worker, must be 1)"; echo "schedule:  0 of 36 tasks with Node, 36 with Laravel"; fi
N
hold() { flock -o -x "$L" sleep "$1" & HP=$!; sleep 0.5; }   # an install of Node, for so many seconds
ev() { : > "$W/log/events"; }
stamp() { basename "$1" .dump.cms | sed 's/^abaad-//'; }
rm -f "$W/state/restore.state"

sleep 1; n="$(count)"; hold 4; s=$SECONDS; out="$(T create 2>&1)"; rc=$?
check "N01 a backup waits for an install of Node to end, then is made" bash -c "[ $rc -eq 0 ] && [ $((SECONDS - s)) -ge 3 ] && [ $(count) -eq $((n + 1)) ] && grep -q 'waiting for it' <<< '$out'"
NB="$(newest)"; ns="$(stamp "$NB")"
sleep 1; n="$(count)"; hold 6; out="$(WAIT_LOCK_SECS=1 T create 2>&1)"; rc=$?
check "N02 an install that does not end: no backup is made, and it is said" bash -c "[ $rc -ne 0 ] && [ $(count) -eq $n ] && grep -q 'did not end' <<< '$out'"
ev; out="$(CONFIRM="RESTORE abaadtest FROM $ns" T restore "$ns" 2>&1)"; rc=$?
check "N03 a restore refuses at once while an install runs: no maintenance, no state left" bash -c "[ $rc -ne 0 ] && grep -q 'install of Node is running' <<< '$out' && ! grep -q down '$W/log/events' && [ ! -e '$W/state/restore.state' ]"
wait "$HP" 2>/dev/null
# the daily script by itself, as cron runs it
hold 6; out="$(WAIT_LOCK_SECS=1 bash "$ROOT/ops/backup/abaad-backup.sh" 2>&1)"; rc=$?; wait "$HP" 2>/dev/null
check "N04 the script that cron runs keeps the same rule" bash -c "[ $rc -ne 0 ] && grep -q 'an install of Node is still running' <<< \"\$1\"" _ "$out"

# during a restore nobody can install: asked from inside, at the moment the site goes down
export NODE_FULL="$NF"; echo node > "$NS"; ev
cat > "$W/hook2" <<HOOK
#!/usr/bin/env bash
[ "\$1" != down ] || { flock -n -x "$L" true && echo INSTALL-COULD-START >> "$W/log/events"; }
exec "$W/hook" "\$@"
HOOK
chmod 700 "$W/hook2"
before="$(Q abaadtest "select count(*) from orders")"
out="$(HOOK="$W/hook2" CONFIRM="RESTORE abaadtest FROM $ns" T restore "$ns" 2>&1)"; rc=$?; e="$(grep -v '^node-show$' "$W/log/events" | tr '\n' ' ')"
check "N05 a restore gives everything back to Laravel first, and only then maintenance and the queue" bash -c "[ $rc -eq 0 ] && [[ '$e' == 'node-back down queue-stop '* ]] && [ \"\$(cat '$NS')\" = laravel ]"
check "N06 and no install can start beside it" bash -c "! grep -q INSTALL-COULD-START '$W/log/events'"
out="$(CONFIRM="RESUME abaadtest" T resume 2>&1)"; rc=$?
check "N07 resume says that Laravel serves, and how Node comes back" bash -c "[ $rc -eq 0 ] && grep -q 'NODE: Laravel serves. Node comes back by' <<< '$out' && [ '$before' = \"\$(psql -X -At -d abaadtest -c 'select count(*) from orders')\" ]"

echo node > "$NS"; touch "$W/node-stuck"; ev
out="$(CONFIRM="RESTORE abaadtest FROM $ns" T restore "$ns" 2>&1)"; rc=$?; rm -f "$W/node-stuck"
check "N08 Node that does not let go: the restore stops, the database and the site untouched" bash -c "[ $rc -ne 0 ] && grep -q 'not everything went to Laravel' <<< '$out' && ! grep -q '^down' '$W/log/events' && [ ! -e '$W/state/restore.state' ] && [ $(dbs abaadtest_restore) -eq 0 ]"
echo laravel > "$NS"

# what a package of Node adds: a row in migrations, and no file in Laravel's folder
Q abaadtest "insert into migrations (migration, batch) values ('2027_01_19_090000_added_by_node', 99)" >/dev/null
sleep 1; T create >/dev/null 2>&1; NB2="$(newest)"; ns2="$(stamp "$NB2")"
out="$(CONFIRM="RESTORE abaadtest FROM $ns2" T restore "$ns2" 2>&1)"; rc=$?
check "N09 a backup made after a package of Node added to the database is restorable" bash -c "[ $rc -eq 0 ] && grep -q 'added by a package of Node' <<< '$out'"
CONFIRM="RESUME abaadtest" T resume >/dev/null 2>&1
out="$(CONFIRM="RESTORE abaadtest FROM $ns" T restore "$ns" 2>&1)"; rc=$?; out2="$(CONFIRM="RESUME abaadtest" T resume 2>&1)"
check "N10 a backup from before it: restorable, and it says that Node must not come back over it" bash -c "[ $rc -eq 0 ] && grep -q 'WHICH THIS BACKUP DOES NOT HAVE' <<< '$out' && grep -q 'do NOT bring Node back' <<< '$out2' && ! grep -q 'comes back by' <<< '$out2'"
Q abaadtest "insert into migrations (migration, batch) values ('2027_01_19_090000_added_by_node', 99)" >/dev/null
CONFIRM="RESTORE abaadtest FROM $ns" T restore "$ns" >/dev/null 2>&1; echo node > "$NS"; ev
out="$(CONFIRM="ROLL BACK abaadtest" T rollback-restore 2>&1)"; rc=$?; e="$(grep -v '^node-show$' "$W/log/events" | tr '\n' ' ')"; out2="$(CONFIRM="RESUME abaadtest" T resume 2>&1)"
check "N11 the way back of a restore takes everything from Node too, and then Node may return" bash -c "[ $rc -eq 0 ] && [[ '$e' == 'node-back down queue-stop '* ]] && grep -q 'comes back by' <<< '$out2'"
for d in $(Q postgres "select datname from pg_database where datname ~ '^abaadtest_(pre|failed)_restore'"); do dropdb "$d"; done
Q abaadtest "delete from migrations where migration = '2027_01_19_090000_added_by_node'" >/dev/null
unset NODE_FULL INSTALL_LOCK
