#!/usr/bin/env bash
# ABAAD — the daily run: one backup (abaad-backup.sh), checked again afterwards, with a one-line status file.
#
# Scheduled by /etc/cron.d/abaad-backup (daily), and run by hand before a sensitive deploy:  sudo /usr/local/sbin/abaad-backup-daily.sh
# Runs ONLY on the server. Nothing is copied anywhere. The server holds the PUBLIC certificate only: it can write backups, never read them.
#
# After abaad-backup.sh reports OK, this script re-checks what was written:
#   - the .sha256 matches the encrypted file as it sits on disk now;
#   - the file parses as a CMS structure (openssl cms -cmsout);
#   - it is not suspiciously smaller than the previous backup (< SHRINK_PCT percent), which would mean a half-empty dump;
#   - no plaintext dump is left in the temp area.
# and writes ONE line to $STATUS:  "OK <file> <bytes> <utc>"  or  "FAIL <step> <reason> <utc>"  (read it with: cat /var/log/abaad-backup.status).
# Failures are also logged to $LOG ("DAILY FAIL ..."). There is no mail on this server, so the status file is how a failure is seen.
#
# Retention: KEEP_DAYS defaults to 3650 — i.e. NOTHING existing is deleted. The owner's 90-day deletion promise would mean KEEP_DAYS=90;
# that change is made only after the owner's separate approval (a backup is ~1.6 MB, so 90 days is ~150 MB: space is not the limit).
set -uo pipefail
umask 077

SCRIPT="${BACKUP_SCRIPT:-/usr/local/sbin/abaad-backup.sh}"
OUT="${OUT:-/var/backups/abaad}"
LOG="${LOG:-/var/log/abaad-backup.log}"
STATUS="${STATUS:-/var/log/abaad-backup.status}"
# a read-only copy of the ONE status line for the app's system-admin bell: group-readable (www-data), written by root; the app gets no extra right
PUBLIC_STATUS="${PUBLIC_STATUS:-/var/www/abaad/storage/app/backup-status.txt}"
APP_GROUP="${APP_GROUP:-www-data}"
SHRINK_PCT="${SHRINK_PCT:-70}"
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"
export OUT LOG
export KEEP_DAYS="${KEEP_DAYS:-3650}" KEEP_MIN="${KEEP_MIN:-14}"

now() { date -u '+%F %T'; }
mkdir -p "$(dirname "$LOG")" "$(dirname "$STATUS")"
publish() {  # line 1 = the status line, line 2 = "LAST_OK <utc>" (kept across failures, so the app can tell "no success for 36 h")
    [ -d "$(dirname "$PUBLIC_STATUS")" ] || return 0
    local last; last="$(awk '/^LAST_OK /{print substr($0,9)}' "$PUBLIC_STATUS" 2>/dev/null)"
    head -1 "$STATUS" | grep -q '^OK ' && last="$(now)"
    { cat "$STATUS"; [ -n "$last" ] && printf 'LAST_OK %s\n' "$last"; } > "$PUBLIC_STATUS.tmp" 2>/dev/null \
        && { chgrp "$APP_GROUP" "$PUBLIC_STATUS.tmp" 2>/dev/null; chmod 640 "$PUBLIC_STATUS.tmp"; mv -f "$PUBLIC_STATUS.tmp" "$PUBLIC_STATUS"; } || true
}
bad() { printf 'FAIL %s %s %s\n' "$1" "$2" "$(now)" > "$STATUS"; printf '%s DAILY FAIL step=%s reason=%s\n' "$(now)" "$1" "$2" >> "$LOG"; exit 1; }

# the previous newest complete backup's size, read BEFORE the new run
prev=""; prev_size=0
prev="$(cd "$OUT" 2>/dev/null && ls -1 abaad-*.dump.cms 2>/dev/null | sort | tail -1)"
[ -n "$prev" ] && prev_size="$(wc -c < "$OUT/$prev" | tr -d ' ')"

PRE=(); command -v ionice >/dev/null 2>&1 && PRE=(nice -n 19 ionice -c3)
out="$(${PRE[@]+"${PRE[@]}"} bash "$SCRIPT" </dev/null 2>&1)"; rc=$?
[ "$rc" -eq 0 ] || bad run "abaad-backup.sh exited $rc: $(printf '%s' "$out" | tail -n 1 | head -c 160 | tr '\n' ' ')"

name="$(printf '%s\n' "$out" | awk '/^OK /{print $2}' | tail -1)"
[ -n "$name" ] && [ -s "$OUT/$name" ] || bad verify "no backup file reported"
[ -s "$OUT/$name.sha256" ] && [ -s "$OUT/$name.manifest" ] || bad verify "the .sha256 or .manifest is missing"

if command -v sha256sum >/dev/null; then now_sha="$(sha256sum "$OUT/$name" | cut -d' ' -f1)"; else now_sha="$(shasum -a 256 "$OUT/$name" | cut -d' ' -f1)"; fi
[ "$now_sha" = "$(cut -d' ' -f1 < "$OUT/$name.sha256")" ] || bad verify "the checksum on disk does not match the .sha256"

openssl cms -cmsout -inform DER -in "$OUT/$name" -noout </dev/null >/dev/null 2>&1 || bad verify "the file is not a valid CMS structure"

size="$(wc -c < "$OUT/$name" | tr -d ' ')"
if [ "$prev_size" -gt 0 ] && [ "$((size * 100))" -lt "$((prev_size * SHRINK_PCT))" ]; then
    bad verify "the new backup ($size bytes) is under $SHRINK_PCT% of the previous one ($prev_size) — a half-empty dump?"
fi

left="$(find "${TMPBASE:-/dev/shm}" -maxdepth 2 -name 'db.dump' 2>/dev/null | head -1)"
[ -z "$left" ] || bad verify "a plaintext dump was left behind"

printf 'OK %s %s %s\n' "$name" "$size" "$(now)" > "$STATUS"
publish
printf '%s DAILY OK file=%s bytes=%s\n' "$(now)" "$name" "$size" >> "$LOG"
printf '%s\n' "$out"
