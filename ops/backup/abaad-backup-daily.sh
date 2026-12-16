#!/bin/bash
# ABAAD — the daily run: one backup (abaad-backup.sh), checked again afterwards, with a one-line status file.
#
# Scheduled by /etc/cron.d/abaad-backup (daily), and run by hand before a sensitive deploy:  sudo /usr/local/sbin/abaad-backup-daily.sh
# Runs ONLY on the server. Nothing is copied anywhere. The server holds the PUBLIC certificate only: it can write backups, never read them.
#
# After abaad-backup.sh reports OK, this script re-checks what was written:
#   - the .sha256 matches the encrypted file as it sits on disk now;
#   - the file parses as a CMS structure (openssl cms -cmsout);
#   - it does not hold suspiciously fewer rows than the previous backup (< SHRINK_PCT percent of rows_total in the
#     manifests), which would mean a half-empty dump. Rows, not bytes: the byte size moves with how pg_dump writes;
#   - no plaintext dump is left in the temp area.
# Then the OTHER half of the daily pair: `abaad-backup docs <that backup>` — the platform's documents (original invoices, signed
# agreements, signatures, attachments), encrypted the same way, paired with this database backup by name and checked against the
# references the database holds. Its own line is in $DOCS_STATUS. The database line stays OK when only the documents half fails,
# but the pair is then INCOMPLETE: `abaad-backup status` and `check` say so, the app's bell too, and this script exits 1.
# and writes ONE line to $STATUS:  "OK <file> <bytes> <utc>"  or  "FAIL <step> <reason> <utc>"  (read it with: cat /var/log/abaad-backup.status).
# Failures are also logged to $LOG ("DAILY FAIL ..."). There is no mail on this server, so the status file is how a failure is seen.
#
# Retention: KEEP_DAYS defaults to 3650 — i.e. NOTHING existing is deleted. The owner's 90-day deletion promise would mean KEEP_DAYS=90;
# that change is made only after the owner's separate approval (a backup is ~1.6 MB, so 90 days is ~150 MB: space is not the limit).
set -uo pipefail
umask 077

SCRIPT="${BACKUP_SCRIPT:-/usr/local/sbin/abaad-backup.sh}"
TOOL="${TOOL:-/usr/local/sbin/abaad-backup}"   # root only: prunes deploy-made backups (the deploy account cannot)
OUT="${OUT:-/var/backups/abaad}"
LOG="${LOG:-/var/log/abaad-backup.log}"
STATUS="${STATUS:-/var/log/abaad-backup.status}"
# a read-only copy of the ONE status line for the app's system-admin bell: group-readable (www-data), written by root; the app gets no extra right
PUBLIC_STATUS="${PUBLIC_STATUS:-/var/www/abaad/storage/app/backup-status.txt}"
APP_GROUP="${APP_GROUP:-www-data}"
APP_RUN_AS="${APP_RUN_AS:-www-data}"     # tests: APP_RUN_AS=- writes as the caller
DOCS_STATUS="${DOCS_STATUS:-/var/log/abaad-docs-backup.status}"   # written by `abaad-backup docs` (the same default there)
SHRINK_PCT="${SHRINK_PCT:-70}"
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"
export OUT LOG
export KEEP_DAYS="${KEEP_DAYS:-3650}" KEEP_MIN="${KEEP_MIN:-14}" PRUNE=1   # the only caller that may prune

now() { date -u '+%F %T'; }
mkdir -p "$(dirname "$LOG")" "$(dirname "$STATUS")"
# The app's directory belongs to www-data: root never reads, writes, chmods or renames anything in it (a planted symlink
# would make root overwrite a key or a backup). The app user itself reads the old line and writes the new one, into a
# fresh mktemp file (O_EXCL, never a symlink) renamed over the old name — so it can do nothing it could not do anyway.
as_app() { if [ "$APP_RUN_AS" = "-" ]; then "$@"; else runuser -u "$APP_RUN_AS" -- "$@"; fi; }
publish() {  # line 1 = the status line, line 2 = "LAST_OK <utc>" (kept across failures, so the app can tell "no success for 36 h")
    local last
    last="$(as_app awk '/^LAST_OK /{print substr($0,9)}' "$PUBLIC_STATUS" 2>/dev/null | head -1 | tr -cd '0-9: -')"
    head -1 "$STATUS" | grep -q '^OK ' && last="$(now)"
    # line 3 = "DOCS <the documents status line>": the app's bell says so when the database half succeeded and the documents half did not
    { cat "$STATUS"; [ -n "$last" ] && printf 'LAST_OK %s\n' "$last"; [ -s "$DOCS_STATUS" ] && printf 'DOCS %s\n' "$(head -1 "$DOCS_STATUS" | tr -cd 'A-Za-z0-9 _=.:,-' | cut -c1-200)"; } \
        | as_app sh -c 'd=$(dirname "$1"); [ -d "$d" ] || exit 0; t=$(mktemp "$1.XXXXXX") && cat > "$t" && chmod 640 "$t" && mv -f "$t" "$1"' _ "$PUBLIC_STATUS" 2>/dev/null || true
}
bad() { printf 'FAIL %s %s %s\n' "$1" "$2" "$(now)" > "$STATUS"; printf '%s DAILY FAIL step=%s reason=%s\n' "$(now)" "$1" "$2" >> "$LOG"; exit 1; }

# the previous newest complete backup's row count (from its manifest), read BEFORE the new run
rows_of() { awk -F= '/^rows_total=/{print $2; exit}' "$1" 2>/dev/null | tr -cd '0-9'; }
prev=""; prev_rows=0
prev="$(cd "$OUT" 2>/dev/null && ls -1 abaad-*.dump.cms 2>/dev/null | sort | tail -1)"
[ -n "$prev" ] && prev_rows="$(rows_of "$OUT/$prev.manifest")"; prev_rows="${prev_rows:-0}"

PRE=(); command -v ionice >/dev/null 2>&1 && PRE=(nice -n 19 ionice -c3)
out="$(${PRE[@]+"${PRE[@]}"} bash "$SCRIPT" </dev/null 2>&1)"; rc=$?
[ "$rc" -eq 0 ] || bad run "abaad-backup.sh exited $rc: $(printf '%s' "$out" | tail -n 1 | head -c 160 | tr '\n' ' ')"

name="$(printf '%s\n' "$out" | awk '/^OK /{print $2}' | tail -1)"
[ -n "$name" ] && [ -s "$OUT/$name" ] || bad verify "no backup file reported"
[ -s "$OUT/$name.sha256" ] && [ -s "$OUT/$name.manifest" ] || bad verify "the .sha256 or .manifest is missing"

if command -v sha256sum >/dev/null; then now_sha="$(sha256sum "$OUT/$name" | cut -d' ' -f1)"; else now_sha="$(shasum -a 256 "$OUT/$name" | cut -d' ' -f1)"; fi
[ "$now_sha" = "$(head -1 "$OUT/$name.sha256" | cut -d' ' -f1)" ] || bad verify "the checksum on disk does not match the .sha256"

openssl cms -cmsout -inform DER -in "$OUT/$name" -noout </dev/null >/dev/null 2>&1 || bad verify "the file is not a valid CMS structure"

size="$(wc -c < "$OUT/$name" | tr -d ' ')"
rows="$(rows_of "$OUT/$name.manifest")"; rows="${rows:-0}"
if [ "$prev_rows" -gt 0 ] && [ "$((rows * 100))" -lt "$((prev_rows * SHRINK_PCT))" ]; then
    bad verify "the new backup holds $rows rows, under $SHRINK_PCT% of the previous one ($prev_rows) — a half-empty dump?"
fi

left="$(find "${TMPBASE:-/dev/shm}" -maxdepth 2 -path '*/abaad-bk.*/db.dump' -user "$(id -u)" 2>/dev/null | head -1)"
[ -z "$left" ] || bad verify "a plaintext dump was left behind"

printf 'OK %s %s %s\n' "$name" "$size" "$(now)" > "$STATUS"
printf '%s DAILY OK file=%s bytes=%s\n' "$(now)" "$name" "$size" >> "$LOG"

# the other half of the pair: the platform's documents, right after the database backup that names them, and paired with it by name.
# The database line above stays OK (that half IS good); the pair is complete only when the documents line is OK for this very backup.
pair=INCOMPLETE; drc=0
if [ -x "$TOOL" ]; then
    dout="$(${PRE[@]+"${PRE[@]}"} "$TOOL" docs "$name" </dev/null 2>&1)"; drc=$?
    dline="$(head -1 "$DOCS_STATUS" 2>/dev/null)"
    # a tool that could not even start (an older one, a refused run) left no line of its own: say so, never leave yesterday's OK standing
    case "$dline" in *" pair=$name "*) ;; *) [ "$drc" -eq 0 ] || printf 'FAIL run documents-backup-exited-%s %s\n' "$drc" "$(now)" > "$DOCS_STATUS";; esac
    dline="$(head -1 "$DOCS_STATUS" 2>/dev/null)"
    case "$dline" in "OK "*" pair=$name "*) pair=COMPLETE;; esac
else
    # no tool on this machine at all (never the case on the server, where both are installed together): said, not hidden
    printf 'FAIL run no-tool-at-%s %s\n' "$(basename "$TOOL")" "$(now)" > "$DOCS_STATUS" 2>/dev/null || true
fi
printf '%s DAILY PAIR %s db=%s docs=%s\n' "$(now)" "$pair" "$name" "$(head -1 "$DOCS_STATUS" 2>/dev/null | cut -c1-160)" >> "$LOG"
publish
# after a verified backup only: old deploy-made backups go (never daily, manual, pre-restore or historical ones)
[ ! -x "$TOOL" ] || "$TOOL" prune </dev/null >/dev/null 2>&1 || printf '%s DAILY prune of deploy backups failed (nothing else affected)\n' "$(now)" >> "$LOG"
printf '%s\n' "$out"
[ "$pair" = COMPLETE ] || [ ! -x "$TOOL" ] || { printf 'PAIR INCOMPLETE — the database backup is good, the documents backup is not: %s\n' "$(head -1 "$DOCS_STATUS" 2>/dev/null)"; exit 1; }
