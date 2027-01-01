# shellcheck shell=bash disable=SC2015,SC2154
# Sourced by run.sh. One at a time: an install of Node (which holds the lock alone) and any backup or restore (which share it) never run
# together. (What a restore does when Node serves, and the migrations Node added: run-more.sh.)
L="$W/install.lock"; export INSTALL_LOCK="$L"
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
cat > "$W/hook2" <<HOOK
#!/usr/bin/env bash
[ "\$1" != down ] || { echo asked >> "$W/log/lock"; flock -n -x "$L" true && echo INSTALL-COULD-START >> "$W/log/lock"; }
exec "$W/hook" "\$@"
HOOK
chmod 700 "$W/hook2"; : > "$W/log/lock"
out="$(HOOK="$W/hook2" CONFIRM="RESTORE abaadtest FROM $ns" T restore "$ns" 2>&1)"; rc=$?
check "N05 a restore runs as before, and no install can start beside it" bash -c "[ $rc -eq 0 ] && grep -qx asked '$W/log/lock' && ! grep -q INSTALL-COULD-START '$W/log/lock'"
CONFIRM="RESUME abaadtest" T resume >/dev/null 2>&1; flock -n -x "$L" true
check "N06 and when it ends the lock is free" test $? -eq 0
for d in $(Q postgres "select datname from pg_database where datname ~ '^abaadtest_(pre|failed)_restore'"); do dropdb "$d"; done
unset INSTALL_LOCK

# after `full.sh back` Node stays up, but as a read-only shadow: then, and only then, a restore is not refused for it
SH="$W/shadow"; mkdir -p "$SH/bin" "$SH/o/config" "$SH/proc/4242"
printf '#!/bin/bash\ncase "$1" in is-active) [ "$BG" = up ] ;; show) echo "${PID_IS-4242}" ;; esac\n' > "$SH/bin/systemctl"; chmod 755 "$SH/bin/systemctl"
sed -n '/^shadow() {/,/^}/p' "$ROOT/ops/backup/abaad-backup" > "$SH/f"
sh_() { env PATH="$SH/bin:$PATH" "$@" bash -c ". '$SH/f'; shadow '$SH/o' '$SH/proc'"; }
echo ABAAD_NODE_READ_ONLY=1 > "$SH/o/config/node.env"; printf 'A=1\0ABAAD_NODE_READ_ONLY=1\0' > "$SH/proc/4242/environ"
sh_ BG=down; check "N07 Node as a read-only shadow does not stand in a restore's way" test $? -eq 0
r=""; sh_ BG=up && r+="background "; sh_ BG=down PID_IS=0 && r+="nopid "; sh_ BG=down PID_IS=77 && r+="unreadable "
touch "$SH/o/config/background.env"; sh_ BG=down && r+="owns-the-queue "; rm "$SH/o/config/background.env"
printf 'A=1\0' > "$SH/proc/4242/environ"; sh_ BG=down && r+="the-process-writes "
printf 'ABAAD_NODE_READ_ONLY=1\0' > "$SH/proc/4242/environ"; echo ABAAD_DB_POOL=5 > "$SH/o/config/node.env"; sh_ BG=down && r+="set-to-serve "
check "N08 …and in every other state, or when it cannot be read, Node counts as serving (${r:-none slipped})" test -z "$r"
rm -f "$L"; (umask 077; INSTALL_LOCK="$L" T create >/dev/null 2>&1); check "N09 the lock can be asked by the account that deploys Laravel" test "$(stat -c %a "$L" 2>/dev/null)" = 644
