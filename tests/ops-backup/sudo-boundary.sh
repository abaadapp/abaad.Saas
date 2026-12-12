#!/usr/bin/env bash
# ABAAD — the boundary between the deploy account and the backup tool, tested with REAL sudo and a real unprivileged user.
# CI only (GitHub's Linux runner, as root via sudo): it installs the tool and the repository's sudoers rules for a throwaway
# user "abaadci", then proves what that user can and cannot do. Nothing here touches a database or a real key.
#   sudo bash tests/ops-backup/sudo-boundary.sh
set -uo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root (CI): sudo bash $0"; exit 1; }
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
U=abaadci
PASS=0; FAILS=0
ok()  { PASS=$((PASS + 1)); printf 'PASS  %s\n' "$1"; }
bad() { FAILS=$((FAILS + 1)); printf 'FAIL  %s\n' "$1"; }
check() { local n="$1"; shift; if "$@"; then ok "$n"; else bad "$n"; fi; }
as_u() { sudo -u "$U" -H -- "$@"; }

id "$U" >/dev/null 2>&1 || useradd -m -s /bin/bash "$U"
install -m 755 -o root -g root "$ROOT/ops/backup/abaad-backup" /usr/local/sbin/abaad-backup
SUD=/etc/sudoers.d/abaad-ci-boundary
sed "s/^abaad-deploy /$U /" "$ROOT/deploy/abaad-deploy.sudoers" > "$SUD.tmp"
visudo -cf "$SUD.tmp" >/dev/null || { echo "the repository's sudoers file does not parse"; exit 1; }
install -m 440 -o root -g root "$SUD.tmp" "$SUD"; rm -f "$SUD.tmp"
trap 'rm -f "$SUD" /etc/abaad-backup.conf; rm -rf /root/.abaad-backup-ci /tmp/abaad-evil' EXIT
# a stand-in key where the real one lives (root-only) — never a real key
mkdir -p /root/.abaad-backup-ci && chmod 700 /root/.abaad-backup-ci && echo "synthetic" > /root/.abaad-backup-ci/server-key.pem && chmod 400 /root/.abaad-backup-ci/server-key.pem

# ── what sudo lets the deploy account run ───────────────────────────────────
check "B01 the deploy account may run exactly: abaad-backup pre-deploy" as_u sudo -n -l /usr/local/sbin/abaad-backup pre-deploy
for c in "restore latest" "files" "files-extract latest" "check" "prune" "restore-test latest" "rollback-restore" "resume" "recover" "create" "status" "list" "verify latest" "pre-deploy now" "pre-deploy --x" "measure latest x.sql"; do
    # shellcheck disable=SC2086
    check "B02 …and NOT: abaad-backup $c" bash -c "! sudo -u $U -H -- sudo -n -l /usr/local/sbin/abaad-backup $c >/dev/null 2>&1"
done
check "B03 no environment can be passed through sudo (no SETENV)" bash -c "! sudo -u $U -H -- sudo -n OUT=/tmp/abaad-evil /usr/local/sbin/abaad-backup pre-deploy >/dev/null 2>&1"
check "B04 no shell, no root command beyond the three rules" bash -c "! sudo -u $U -H -- sudo -n -l /bin/bash >/dev/null 2>&1 && ! sudo -u $U -H -- sudo -n -l /usr/bin/cat /root/.abaad-backup-ci/server-key.pem >/dev/null 2>&1"
check "B05 the deploy account cannot read a root-only key" bash -c "! sudo -u $U -H -- cat /root/.abaad-backup-ci/server-key.pem >/dev/null 2>&1"
check "B06 the deploy account cannot replace the tool sudo runs" bash -c "! sudo -u $U -H -- bash -c 'echo x >> /usr/local/sbin/abaad-backup' 2>/dev/null && ! sudo -u $U -H -- mv /usr/local/sbin/abaad-backup /tmp/ 2>/dev/null"
check "B07 the deploy account, without sudo, cannot run the tool's test mode against root's files" bash -c "! sudo -u $U -H -- env ABAAD_BACKUP_TEST=1 OWNER_KEY=/root/.abaad-backup-ci/server-key.pem bash /usr/local/sbin/abaad-backup verify latest --decrypt >/dev/null 2>&1"

# ── as root, the tool ignores its caller's environment ──────────────────────
mkdir -p /tmp/abaad-evil && printf '#!/bin/sh\ntouch /tmp/abaad-evil/hook-ran\n' > /tmp/abaad-evil/hook && chmod 755 /tmp/abaad-evil/hook
out="$(env ABAAD_BACKUP_TEST=1 OUT=/tmp/abaad-evil HOOK=/tmp/abaad-evil/hook STATE_DIR=/tmp/abaad-evil /usr/local/sbin/abaad-backup status 2>&1)"
check "B08 root: OUT/HOOK/ABAAD_BACKUP_TEST from the environment are ignored" bash -c "grep -q 'in /var/backups/abaad' <<< \"\$1\" && [ ! -e /tmp/abaad-evil/hook-ran ]" _ "$out"
out="$(env ABAAD_BACKUP_TEST=1 CONFIRM='RESTORE x FROM y' /usr/local/sbin/abaad-backup restore latest </dev/null 2>&1)"; rc=$?
check "B09 root: CONFIRM from the environment is not a confirmation" bash -c "[ $rc -ne 0 ] && ! grep -q 'maintenance mode, scheduled' <<< \"\$1\"" _ "$out"

# ── /etc/abaad-backup.conf: root's alone, plain settings only ───────────────
printf 'OUT=/tmp/abaad-evil\n' > /etc/abaad-backup.conf
chmod 666 /etc/abaad-backup.conf
check "B10 a world-writable config is refused" bash -c "/usr/local/sbin/abaad-backup status 2>&1 | grep -q 'writable by root only'"
chmod 620 /etc/abaad-backup.conf
check "B11 a group-writable config is refused" bash -c "/usr/local/sbin/abaad-backup status 2>&1 | grep -q 'writable by root only'"
chmod 600 /etc/abaad-backup.conf
check "B12 a root-only config is read" bash -c "/usr/local/sbin/abaad-backup status 2>&1 | grep -q 'in /tmp/abaad-evil'"
printf 'OUT=$(touch /tmp/abaad-evil/conf-ran)\n' > /etc/abaad-backup.conf
check "B13 a config line with shell code is refused, never run" bash -c "/usr/local/sbin/abaad-backup status 2>&1 | grep -q 'unreadable line' && [ ! -e /tmp/abaad-evil/conf-ran ]"
printf 'HOOK=/tmp/abaad-evil/hook\n' > /etc/abaad-backup.conf
check "B14 a config cannot set test-only settings (HOOK)" bash -c "/usr/local/sbin/abaad-backup status 2>&1 | grep -q 'is not a setting'"
rm -f /etc/abaad-backup.conf; ln -s /tmp/abaad-evil/hook /etc/abaad-backup.conf
check "B15 a symlinked config is refused" bash -c "/usr/local/sbin/abaad-backup status 2>&1 | grep -q 'not a plain file'"
rm -f /etc/abaad-backup.conf

# ── production names come only from root's settings, never from the app's .env ─
install -m 755 -o root -g root "$ROOT/ops/backup/abaad-backup.sh" /usr/local/sbin/abaad-backup-ci.sh
mkdir -p /tmp/abaad-evil/app && printf 'DB_CONNECTION=pgsql\nDB_DATABASE=abaad\nDB_USERNAME=abaad\n' > /tmp/abaad-evil/app/.env
out="$(/usr/local/sbin/abaad-backup pre-deploy </dev/null 2>&1)"; rc=$?
check "B16 root, no /etc/abaad-backup.conf: refused before anything (no fallback to .env)" bash -c "[ $rc -ne 0 ] && grep -q 'must both be set in /etc/abaad-backup.conf' <<< \"\$1\"" _ "$out"
printf 'DB=abaad\n' > /etc/abaad-backup.conf; chmod 644 /etc/abaad-backup.conf
out="$(/usr/local/sbin/abaad-backup restore-test latest </dev/null 2>&1)"; rc=$?
check "B17 root, a config without APP_USER: refused" bash -c "[ $rc -ne 0 ] && grep -q 'must both be set' <<< \"\$1\"" _ "$out"
rm -f /etc/abaad-backup.conf
out="$(env -i PATH=/usr/bin:/bin OUT=/tmp/abaad-evil/out APP_DIR=/tmp/abaad-evil/app LOG=/tmp/abaad-evil/log bash /usr/local/sbin/abaad-backup-ci.sh </dev/null 2>&1)"; rc=$?
check "B18 abaad-backup.sh as root without DB: refused, the app's .env is not read" bash -c "[ $rc -ne 0 ] && grep -q 'never from the app' <<< \"\$1\" || grep -q 'never from the app' /tmp/abaad-evil/log 2>/dev/null" _ "$out"
rm -f /usr/local/sbin/abaad-backup-ci.sh

# ── the read-only account (deploy/abaad-ops.sudoers): views only, exact arguments, digits only ─────────
O=abaadopsci
id "$O" >/dev/null 2>&1 || useradd -m -s /bin/bash "$O"
OSUD=/etc/sudoers.d/abaad-ops-ci-boundary
sed "s/^abaad-ops /$O /" "$ROOT/deploy/abaad-ops.sudoers" > "$OSUD.tmp"
check "B19 the read-only sudoers file parses (with its two digit-only regexes)" visudo -cf "$OSUD.tmp"
install -m 440 -o root -g root "$OSUD.tmp" "$OSUD"; rm -f "$OSUD.tmp"
trap 'rm -f "$SUD" "$OSUD" /etc/abaad-backup.conf; rm -rf /root/.abaad-backup-ci /tmp/abaad-evil' EXIT
okv=1; for c in "status" "server" "list" "merchants" "merchant 7" "merchant 123456789" "check" "keys" "storage" "offsite" "security" "log" "log 200" "verify all" "help" "menu"; do
    sudo -u "$O" -H -- sudo -n -l /usr/local/sbin/abaad-backup $c >/dev/null 2>&1 || { okv=0; echo "   not allowed: $c"; }; done
check "B20 abaad-ops may run exactly the read-only views" test "$okv" = 1
okr=1; for c in "restore latest" "restore-test latest" "create" "pre-deploy" "prune" "recover" "resume" "rollback-restore" "files" "files-extract latest" "verify latest --decrypt" "verify all --decrypt" "merchant" "merchant 1x" "merchant 1 2" "measure latest x.sql" "merchant 1234567890" "log 12345" "log 1 2" "status now" "menu x"; do
    if sudo -u "$O" -H -- sudo -n -l /usr/local/sbin/abaad-backup $c >/dev/null 2>&1; then okr=0; echo "   NOT refused: $c"; fi; done
check "B21 …and nothing else: no restore, backup, prune, decrypt, files, odd arguments" test "$okr" = 1
check "B22 abaad-ops has no shell or other root command through sudo" bash -c "! sudo -u $O -H -- sudo -n -l /bin/bash >/dev/null 2>&1 && ! sudo -u $O -H -- sudo -n -l /usr/bin/cat /etc/shadow >/dev/null 2>&1"
check "B23 no environment through sudo for abaad-ops" bash -c "! sudo -u $O -H -- sudo -n OUT=/tmp/abaad-evil /usr/local/sbin/abaad-backup status >/dev/null 2>&1"

printf '\n%s passed, %s failed\n' "$PASS" "$FAILS"
[ "$FAILS" = 0 ]
