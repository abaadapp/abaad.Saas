#!/bin/bash
# ABAAD — one encrypted, checked PostgreSQL backup on the server.
#
# NOT AUTHORISED ON PRODUCTION until the owner approves it in writing (stage "create the backup").
# By hand:  sudo bash abaad-backup.sh            Scheduled: only after a separate approval (stage "scheduling").
#
# What one run does, in order — and it stops at the first failure, leaving nothing half-written:
#   1. takes a lock, so two runs never overlap;
#   2. checks the certificate is the owner's (sha256 fingerprint): the server holds the PUBLIC certificate only,
#      so it can write backups and can never read them back;
#   3. pg_dump -Fc: one consistent snapshot of the whole database, into a private temp folder (RAM if /dev/shm exists);
#   4. checks the archive itself: pg_restore can list it, it has at least MIN_TABLES tables with data, and every
#      REQUIRED table is in it; counts every table's rows FROM THE ARCHIVE into the manifest;
#   5. encrypts it (CMS, AES-256, RSA-OAEP key transport) to the certificate; the plaintext is deleted on every exit;
#   6. writes <name>.sha256 and <name>.manifest beside it, then renames the three into place (never a partial file);
#   7. logs one line OK or FAIL — never a key, a passphrase, a password or a row;
#   8. prunes old backups ONLY after 1–7 succeeded, never the newest, never below KEEP_MIN complete backups,
#      and never a file without its .sha256 and .manifest. Deploy dumps (abaad-YYYYMMDD-HHMMSS.dump) are not touched.
#
# Restore is never done here and never over the live database: see local/verify-restore.sh (isolated, off-server).
# Run from the owner's Mac as `ssh root@<server> 'bash -s' < abaad-backup.sh`, bash reads this script from stdin as it goes:
# no command here may read stdin, or it would swallow the rest of the script — hence </dev/null on the ones that could.
set -euo pipefail
umask 077

APP_DIR="${APP_DIR:-/var/www/abaad}"
OUT="${OUT:-/var/backups/abaad}"
CERT="${CERT:-/root/.abaad-backup/backup-cert.pem}"
EXPECT_FP="${EXPECT_FP:-A8:AB:CC:B0:28:98:A1:DB:8A:15:67:5E:05:68:85:60:80:58:FC:B7:B4:F3:47:36:47:CD:3C:AF:A4:AF:A0:A7}"
# a SECOND recipient, the server's own certificate: when it is installed every new backup opens with EITHER key —
# the server key (unattended restore-tests) or the owner's (recovery when the server is lost). Its fingerprint is pinned
# in server-cert.fp beside it; without the certificate the backup is made for the owner's alone, exactly as before.
CERT2="${CERT2:-/root/.abaad-backup/server-cert.pem}"
EXPECT_FP2="${EXPECT_FP2:-$(cat "${CERT2%.pem}.fp" 2>/dev/null || true)}"
LOG="${LOG:-/var/log/abaad-backup.log}"
KEEP_DAYS="${KEEP_DAYS:-14}"
KEEP_MIN="${KEEP_MIN:-7}"
MIN_TABLES="${MIN_TABLES:-100}"
REQUIRED="${REQUIRED:-businesses accounts journal_entries journal_lines orders order_items customer_payments customer_invoices supplier_invoices expenses transactions migrations}"
DUMP_AS="${DUMP_AS:-postgres}"          # tests: DUMP_AS=- runs pg_dump as the caller, with PGHOST/PGPORT from the environment
CMS_OAEP="${CMS_OAEP:-1}"
TMPBASE="${TMPBASE:-$([ -d /dev/shm ] && echo /dev/shm || echo "$OUT")}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
NAME="abaad-$STAMP.dump.cms"
STEP=start

sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
log() { mkdir -p "$(dirname "$LOG")"; printf '%s %s\n' "$(date -u '+%F %T')" "$*" >> "$LOG"; }
fail() { log "FAIL step=$STEP reason=$*"; printf 'FAIL (%s): %s\n' "$STEP" "$*" >&2; exit 1; }

STEP=database
CONF="${CONF:-/etc/abaad-backup.conf}"
if [ -z "${DB:-}" ] && [ "$(id -u)" = 0 ] && [ -f "$CONF" ] && [ ! -L "$CONF" ] && [ "$(stat -c %u "$CONF" 2>/dev/null)" = 0 ] \
    && [ $(( 0$(stat -c %a "$CONF" 2>/dev/null) & 022 )) = 0 ]; then
    DB="$(sed -n 's/^DB=\([A-Za-z0-9_]*\)$/\1/p' "$CONF" | head -1)"    # root's own setting: the app cannot change it
fi
if [ -z "${DB:-}" ] && [ "$(id -u)" = 0 ]; then
    fail "no database name: as root it comes only from the tool or $CONF (DB=…), never from the app's .env"
fi

# never beside an install of Node (abaad-node-install.lock is the kernel's: the install holds it alone, every backup and restore shares it)
STEP=node-install
if [ "$(id -u)" = 0 ]; then INSTALL_LOCK=/run/abaad-node-install.lock; fi     # tests name their own
if [ -n "${INSTALL_LOCK:-}" ]; then
    { exec 8>>"$INSTALL_LOCK"; } 2>/dev/null || fail "cannot open $INSTALL_LOCK"
    chmod 644 "$INSTALL_LOCK" 2>/dev/null || true   # empty; Laravel's deploy account asks it too
    flock -s -w "${WAIT_LOCK_SECS:-900}" 8 || fail "an install of Node is still running after ${WAIT_LOCK_SECS:-900} s — no backup was made"
fi

mkdir -p "$OUT"
LOCK="$OUT/.lock"
STEP=lock
mkdir "$LOCK" 2>/dev/null || fail "another backup holds $LOCK (if no backup is running, remove it by hand after checking)"
TMP=""
cleanup() {
    local rc=$?
    [ -n "$TMP" ] && rm -rf "$TMP"
    rm -f "$OUT/.$NAME"*part 2>/dev/null || true
    rmdir "$LOCK" 2>/dev/null || true
    exit $rc
}
trap cleanup EXIT INT TERM
# never overwrite a backup: two runs in the same second would otherwise replace one with the other
[ ! -e "$OUT/$NAME" ] || fail "a backup named $NAME already exists — not overwriting it (run again in a second)"

STEP=certificate
[ -f "$CERT" ] || fail "no certificate at $CERT"
FP="$(openssl x509 -in "$CERT" -noout -fingerprint -sha256 | cut -d= -f2)"
[ "$FP" = "$EXPECT_FP" ] || fail "certificate fingerprint is not the owner's"
openssl x509 -in "$CERT" -noout -checkend 2592000 >/dev/null || fail "certificate expires within 30 days"
RECIPS="$FP"
if [ -e "$CERT2" ]; then
    [ -f "$CERT2" ] && [ ! -L "$CERT2" ] || fail "the second certificate is not a plain file"
    FP2="$(openssl x509 -in "$CERT2" -noout -fingerprint -sha256 | cut -d= -f2)"
    [ -n "$EXPECT_FP2" ] && [ "$FP2" = "$EXPECT_FP2" ] || fail "the second certificate does not match its pinned fingerprint (${CERT2%.pem}.fp)"
    [ "$FP2" != "$FP" ] || fail "the second certificate is the owner's again"
    openssl x509 -in "$CERT2" -noout -checkend 2592000 >/dev/null || fail "the second certificate expires within 30 days"
    RECIPS="$FP,$FP2"
fi

STEP=database
if [ -z "${DB:-}" ]; then
    grep -q '^DB_CONNECTION=pgsql' "$APP_DIR/.env" || fail "the app is not on PostgreSQL"
    DB="$(grep '^DB_DATABASE=' "$APP_DIR/.env" | cut -d= -f2 | tr -d '"'"'"' ')"
fi
[[ "$DB" =~ ^[A-Za-z0-9_]+$ ]] || fail "unexpected database name"

STEP=space
chmod 700 "$OUT" 2>/dev/null || true
avail_kb="$(df -Pk "$OUT" | awk 'NR==2 {print $4}')"
[ "$avail_kb" -gt 1048576 ] || fail "less than 1 GB free in $OUT"

STEP=dump
TMP="$(mktemp -d "$TMPBASE/abaad-bk.XXXXXX")"
# The SAME invocation in production and in the tests (only the sudo prefix differs). pg_dump writes into a pipe and root
# opens the file: the directory stays root-only, never handed to postgres. Measured on the server (2026-12-11): a seekable
# stdout made the archive 2.74 MB where -f and a pipe make 1.75 MB (same data) — so a pipe, not "> file".
PGD=(pg_dump -Fc --no-password "$DB"); [ "$DUMP_AS" = "-" ] || PGD=(sudo -u "$DUMP_AS" "${PGD[@]}")
"${PGD[@]}" </dev/null 2>"$TMP/dump.err" | cat > "$TMP/db.dump"
[ "${PIPESTATUS[0]}" = 0 ] || fail "pg_dump exited non-zero: $(head -c 200 "$TMP/dump.err" | tr '\n' ' ')"
[ -s "$TMP/db.dump" ] || fail "empty dump"

STEP=archive-check
pg_restore -l "$TMP/db.dump" > "$TMP/toc" 2>"$TMP/toc.err" || fail "pg_restore cannot read the archive"
TABLES="$(grep -c ' TABLE DATA ' "$TMP/toc" || true)"
[ "$TABLES" -ge "$MIN_TABLES" ] || fail "only $TABLES tables with data (minimum $MIN_TABLES)"
for t in $REQUIRED; do
    grep -q " TABLE DATA public $t " "$TMP/toc" || fail "required table $t missing from the archive"
done
# rows per table, read from the archive itself — the restore check compares against these
pg_restore -a -f - "$TMP/db.dump" | awk '/^COPY /{t=$2; n=0; inb=1; next} inb && /^\\\.$/ {print t "\t" n; inb=0; next} inb {n++}' > "$TMP/counts"
[ "$(wc -l < "$TMP/counts" | tr -d ' ')" -ge "$MIN_TABLES" ] || fail "row counts could not be read for every table"
ROWS="$(awk -F'\t' '{s+=$2} END {print s+0}' "$TMP/counts")"
RAW_SHA="$(sha256 "$TMP/db.dump")"
LAST_MIGRATION="$(pg_restore -a -t migrations -f - "$TMP/db.dump" | awk -F'\t' 'NF>=2 {print $2}' | sort | tail -1)"

STEP=encrypt
# -keyopt belongs to the -recip just before it: one per recipient
ENC_ARGS=(-encrypt -binary -aes256 -outform DER -in "$TMP/db.dump" -out "$OUT/.$NAME.part" -recip "$CERT")
[ "$CMS_OAEP" = "1" ] && ENC_ARGS+=(-keyopt rsa_padding_mode:oaep)
if [ "$RECIPS" != "$FP" ]; then ENC_ARGS+=(-recip "$CERT2"); [ "$CMS_OAEP" = "1" ] && ENC_ARGS+=(-keyopt rsa_padding_mode:oaep); fi
openssl cms "${ENC_ARGS[@]}" </dev/null 2>"$TMP/enc.err" || fail "encryption failed: $(head -c 200 "$TMP/enc.err" | tr '\n' ' ')"
rm -f "$TMP/db.dump"
[ -s "$OUT/.$NAME.part" ] || fail "empty encrypted file"
ENC_SHA="$(sha256 "$OUT/.$NAME.part")"
ENC_SIZE="$(wc -c < "$OUT/.$NAME.part" | tr -d ' ')"

STEP=manifest
{
    printf 'file=%s\nstamp_utc=%s\ndatabase=%s\npg_dump=%s\nencryption=CMS AES-256 RSA-%s\ncertificate_sha256=%s\n' \
        "$NAME" "$STAMP" "$DB" "$(pg_dump --version | awk '{print $NF}')" "$([ "$CMS_OAEP" = 1 ] && echo OAEP || echo PKCS1v15)" "$FP"
    printf 'plain_sha256=%s\nencrypted_sha256=%s\nencrypted_bytes=%s\ntables_with_data=%s\nrows_total=%s\nlast_migration=%s\n' \
        "$RAW_SHA" "$ENC_SHA" "$ENC_SIZE" "$TABLES" "$ROWS" "$LAST_MIGRATION"
    printf 'recipients_sha256=%s\nmade_by=%s\n' "$RECIPS" "${MADE_BY:-daily}"
    sed 's/^/rows\t/' "$TMP/counts"
} > "$OUT/.$NAME.manifest.part"
printf '%s  %s\n' "$ENC_SHA" "$NAME" > "$OUT/.$NAME.sha256.part"
mv "$OUT/.$NAME.part" "$OUT/$NAME"
mv "$OUT/.$NAME.manifest.part" "$OUT/$NAME.manifest"
mv "$OUT/.$NAME.sha256.part" "$OUT/$NAME.sha256"
log "OK file=$NAME bytes=$ENC_SIZE sha256=$ENC_SHA tables=$TABLES rows=$ROWS last_migration=$LAST_MIGRATION"
printf 'OK %s\nSHA256 %s\n' "$NAME" "$ENC_SHA"

STEP=prune
# deleting is the daily run's job alone (PRUNE=1, root's cron). The tool — and so the deploy account's pre-deploy — always
# passes PRUNE=0: making a backup can never remove one.
[ "${PRUNE:-0}" = 1 ] || exit 0
# complete = the encrypted file AND its .sha256 AND its .manifest; newest first by the stamp in the name (bash 3 compatible)
cutoff="$(date -u -d "-$KEEP_DAYS days" +%Y%m%d 2>/dev/null || date -u -v-"$KEEP_DAYS"d +%Y%m%d)"
kept=0
for f in $(cd "$OUT" && { ls -1 abaad-*.dump.cms 2>/dev/null || true; } | sort -r); do
    [ -f "$OUT/$f.sha256" ] && [ -f "$OUT/$f.manifest" ] || continue
    kept=$((kept + 1))
    day="${f#abaad-}"; day="${day%%-*}"
    if [ "$kept" -gt "$KEEP_MIN" ] && [ "$day" -lt "$cutoff" ] && [ "$f" != "$NAME" ]; then
        rm -f "$OUT/$f" "$OUT/$f.sha256" "$OUT/$f.manifest"
        log "PRUNED file=$f (older than $KEEP_DAYS days; $KEEP_MIN newer complete backups kept)"
        kept=$((kept - 1))
    fi
done
