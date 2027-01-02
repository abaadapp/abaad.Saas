#!/bin/bash
# نسخةٌ كاملةٌ مشفّرةٌ من خادم أبعاد إلى هذا الجهاز، بيد المالك من Terminal. قراءةٌ وحدها على الخادم: لا يُكتب عليه ملفّ، ولا تُوقف خدمة.
#   bash abaad-mac-backup.sh run              يفحص ويعرض الحجم، ويسأل، ثمّ ينسخ ويشفّر ويجرّب الاستعادة على هذا الجهاز
#   bash abaad-mac-backup.sh check            الفحصُ والحجمُ وحدهما
#   bash abaad-mac-backup.sh verify <مجلّد>   يعيد التحقّقَ وتجربةَ الاستعادة لنسخةٍ محفوظة. لا يتّصل بالخادم
#   bash abaad-mac-backup.sh open <مجلّد> <وجهة>   يفكّ التشفيرَ إلى مجلّدٍ جديد، يومَ الحاجة
# التشفير: AES-256 بكلمة مرورٍ تكتبها أنت ولا تُحفظ في مكان (PBKDF2، ‏600 ألف دورة). من نسيها فقد النسخة.
# متوافقٌ مع bash 3.2 في macOS
set -uo pipefail
umask 077
export LC_ALL=C
HOST="${ABAAD_SSH_HOST:-abaad-root}"; DEST="${ABAAD_BACKUP_DEST:-$HOME/abaadapp/abaad-mac-backups}"; SSL="${OPENSSL_BIN:-/usr/bin/openssl}"; ITER="${ABAAD_ITER:-600000}"
SSH="${SSH_BIN:-ssh}"; PGB="${PGBIN:-}"; T=""; MASTER=0; HOLD=""
say() { printf '%s\n' "$*"; }
die() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
clean() { local r=$?; release; [ "$MASTER" = 1 ] && "$SSH" -o ControlPath="$T/s" -O exit "$HOST" > /dev/null 2>&1; [ -n "$T" ] && { [ -f "$T/pg/postmaster.pid" ] && "$PGB/pg_ctl" -D "$T/pg" -m immediate stop > /dev/null 2>&1; chmod -R u+w "$T" 2> /dev/null; rm -rf "$T"; }; exit $r; }
# القفلُ الذي يأخذه بابُ GitHub وتركيبُ البايو وخروجُ PHP: لا يعمل أحدُها والنسخُ جارٍ. يُمسك ما دام هذا الأنبوبُ مفتوحًا، وينفكّ وحدَه إن انقطع الاتّصال
hold() {
  local a="" i; mkfifo "$T/hold" || die "no pipe"; "$SSH" -o ControlPath="$T/s" "$HOST" "f=${LOCKF:-/root/abaad-node-deploy/lock}; [ -e \$f ] || { echo NOLOCK; exec cat > /dev/null; }; flock -n -E 99 \$f sh -c 'echo HELD; exec cat > /dev/null' || echo BUSY" < "$T/hold" > "$T/held" 2> /dev/null & HOLD=$!
  exec 8> "$T/hold"; for i in $(seq 60); do a=$(head -1 "$T/held" 2> /dev/null); [ -n "$a" ] && break; sleep 0.5; done
  case "$a" in HELD) say "OK    القفلُ المشترك بيد النسخ: لا تركيبَ ولا حذفَ أثناءه" ;; BUSY) release; die "another work is running on the server (an install, or the removal of PHP). Nothing was copied: run it again when it ends" ;; *) release; die "the shared lock was not taken (${a:-no answer}). Nothing was copied" ;; esac; }
held_still() { [ -n "$HOLD" ] && kill -0 "$HOLD" 2> /dev/null; }
release() { [ -n "$HOLD" ] || return 0; exec 8>&-; wait "$HOLD" 2> /dev/null; HOLD=""; }
trap clean EXIT; trap 'exit 130' INT TERM HUP
T=$(mktemp -d /tmp/abk.XXXXXX) || die "no temporary folder"

# ── ما يجري على الخادم ──
# يصل وسيطًا لا على stdin، فلا يبتلعه أمرٌ فيه. وكلُّ مجرىً ينتهي ببصمته ثمّ END، فما انقطع يُعرف
read -r -d '' REMOTE <<'SERVER'
set -uo pipefail; export LC_ALL=C; cd "${ROOT:=/}" || exit 9
W="${WWW:-var/www}"; O="${OPT:-opt/abaad-node}"; H="${LIVE:-opt/abaad}"; X=root/abaad-php-exit; [ -L "$H/current" ] && O="$H/current"; low="nice -n 19"; command -v ionice > /dev/null && low="$low ionice -c3"
pq() { if [ -n "${PG_AS-postgres}" ]; then runuser -u "${PG_AS-postgres}" -- "$@"; else "$@"; fi; }
through() { python3 -c 'import sys,hashlib
h=hashlib.sha256();n=0
while True:
  b=sys.stdin.buffer.read(1<<18)
  if not b: break
  h.update(b);n+=len(b);sys.stdout.buffer.write(b)
sys.stdout.buffer.flush();sys.stderr.write("SHA %s %d\n"%(h.hexdigest(),n))'; }
have() { local p; for p in "$@"; do [ -e "$p" ] || [ -L "$p" ] && printf '%s\n' "$p"; done; }
# كلُّ /etc وفيه إعدادُ nginx وPHP وPostgreSQL والخدماتُ والمواعيدُ والشهادات. ومن /root مفاتيحُ النسخ وما حُفظ قبل كلّ تبديل، لا النسخُ القديمة
# و/opt كلُّه: ما يعمل منه أبعادُ الآن، وما كان قبله، وغيرُهما. ومن /root ما أخذه php-exit.sh: كودُ Laravel وحزمُ PHP كما كانت
paths() { have etc usr/local "$W" "${OPTS:-opt}" var/spool/cron root/.abaad-backup srv "$X" root/abaad-tools; ls -d root/abaad-bridge-* root/abaad-nginx-* root/abaad-env-before-node-* root/abaad-php-pool.before 2> /dev/null; true; }
skip=(--exclude="$W/abaad/node_modules" --exclude="$W/abaad/.git" --exclude="$W/abaad/storage/framework/cache/data" --exclude="$W/abaad/storage/framework/testing" --exclude="$X/code/$W/abaad/node_modules" --exclude="$X/code/$W/abaad/.git" --exclude='opt/abaad-node.*' --exclude='*.sql.gz' --exclude='root/*.dump')
dbs() { pq psql -X -AtqU "${PG_USER:-postgres}" -d postgres -c "select datname from pg_database where not datistemplate and datname <> 'postgres' order by 1" < /dev/null; }
case "$1" in
  size)
    echo "FREE $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo 2> /dev/null)"
    for p in $(paths); do echo "PATH $(du -smx "$p" "${skip[@]/#--exclude=/--exclude=}" 2> /dev/null | tail -1 | cut -f1) $p"; done
    for d in $(dbs); do echo "DB $(( $(pq psql -X -AtqU "${PG_USER:-postgres}" -d "$d" -c 'select pg_database_size(current_database())' < /dev/null) / 1048576 )) $d"; done
    for d in $W/*; do [ -d "$d" ] && echo "SITE $d $([ -f "$d/artisan" ] && echo laravel) $(ls "$d" 2> /dev/null | wc -l | tr -d ' ')"; done
    echo "END 0" ;;
  facts)   # أسماءٌ وأحوالٌ وإصدارات. لا قيمةَ سرّ
    { echo "== $(date -u '+%F %T') UTC"; . /etc/os-release 2> /dev/null; echo "${PRETTY_NAME:-}"; uname -r; echo "== node package: $(cat "$O/SOURCE_COMMIT" 2> /dev/null)"; echo "== laravel commit: $(git -c safe.directory='*' -C "$([ -d "$W/abaad/.git" ] && echo "$W/abaad" || echo "$X/code/$W/abaad")" rev-parse HEAD 2> /dev/null)"
      echo "== who serves"; if [ -L "$H/current" ]; then bash usr/local/lib/abaad-node/live.sh show; else bash "$O/full.sh" show; fi 2> /dev/null < /dev/null
      echo "== fastcgi and roots in nginx"; grep -rnE 'fastcgi_pass|^[^#]*\b(root|server_name|proxy_pass)\b' etc/nginx 2> /dev/null | sed -E 's/[[:space:]]+/ /g; s#try-[0-9a-f]{32}#try-…#g'
      echo "== php pools"; grep -rnE '^\[|^(user|listen|pm|pm.max_children) *=' etc/php/*/fpm/pool.d 2> /dev/null
      echo "== units that name php or artisan"; grep -rlE 'php|artisan' etc/systemd/system 2> /dev/null; echo "== scheduled lines that name php or artisan"; grep -rnE 'php|artisan' etc/cron* var/spool/cron 2> /dev/null | grep -v ':[[:space:]]*#' | cut -c1-200
      echo "== sudoers that name php"; grep -rlE 'php|artisan' etc/sudoers.d 2> /dev/null; echo "== tools that name php or artisan"; grep -rlE '\bphp\b|artisan' usr/local/sbin usr/local/bin usr/local/lib 2> /dev/null | head -40
      echo "== links into laravel"; find "$O" etc/nginx etc/systemd -maxdepth 4 -type l -printf '%p -> %l\n' 2> /dev/null | grep "$W" 
      echo "== services"; systemctl list-units --type=service --state=running --no-legend --plain 2> /dev/null | awk '{print $1}'; echo "== timers"; systemctl list-timers --all --no-legend 2> /dev/null | awk '{print $(NF-1)}'
      echo "== enabled"; systemctl list-unit-files --state=enabled --type=service --no-legend 2> /dev/null | awk '{print $1}'; echo "== php processes"; ps -eo user,rss,args 2> /dev/null | grep -E '[p]hp' | grep -v 'bash -c' | cut -c1-140
      echo "== packages of php"; dpkg-query -W -f='${Package} ${Version}\n' 'php*' 'libapache2-mod-php*' composer 2> /dev/null | awk 'NF==2'; echo "== all packages"; dpkg-query -W -f='${Package} ${Version}\n' 2> /dev/null; } | $low gzip -1 | through; s=("${PIPESTATUS[@]}"); echo "END $(( s[1] | s[2] ))" >&2 ;;
  roles) pq pg_dumpall -U "${PG_USER:-postgres}" --roles-only < /dev/null | $low gzip -1 | through; s=("${PIPESTATUS[@]}"); echo "END $(( s[0] | s[1] | s[2] ))" >&2 ;;
  dbs) dbs; echo "END $?" ;;
  db)      # العدُّ والنسخةُ من لقطةٍ واحدة، فيتطابقان ولو باع التجارُ أثناءها
    coproc S { pq psql -X -AtqU "${PG_USER:-postgres}" -d "$2"; }; echo "begin isolation level repeatable read read only; select 'SNAP '||pg_export_snapshot();" >&"${S[1]}"
    read -r -t 60 k snap <&"${S[0]}"; [ "$k" = SNAP ] || { echo "END 8" >&2; exit 8; }
    echo "select 'COUNT '||n.nspname||'.'||c.relname||' '||(xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname not in ('pg_catalog','information_schema') order by 1; select 'DONE';" >&"${S[1]}"
    ok=0; while read -r -t 300 l <&"${S[0]}"; do [ "$l" = DONE ] && { ok=1; break; }; echo "$l" >&2; done; [ $ok = 1 ] || { echo "END 8" >&2; exit 8; }
    exec 5<&"${S[0]}"; pq $low pg_dump -U "${PG_USER:-postgres}" -Fc --snapshot="$snap" -d "$2" < /dev/null | through; s=("${PIPESTATUS[@]}"); echo "commit; \\q" >&"${S[1]}"; echo "END $(( s[0] | s[1] ))" >&2 ;;
  files)   # 1 من tar: ملفٌّ تبدّل أثناء قراءته (سجلٌّ يُكتب). وما فوقه عطب
    { paths | $low tar --numeric-owner --one-file-system "${skip[@]}" -cf - -T - 2> >(grep -vE 'socket ignored|file changed as we read|Removing leading' | head -20 | sed 's/^/TAR /' >&2); r=$?; [ $r -le 1 ]; } | $low gzip -1 | through; s=("${PIPESTATUS[@]}"); echo "END $(( s[0] | s[1] | s[2] ))" >&2 ;;
esac
SERVER
B64=$(printf '%s' "$REMOTE" | base64 | tr -d '\n')
remote() { "$SSH" -n -o ControlPath="$T/s" "$HOST" "bash -c \"\$(echo $B64 | base64 -d)\" abaad $*"; }
connect() { [ "$MASTER" = 1 ] && return; say "الاتّصال بالخادم. تُطلب كلمةُ مرور مفتاح SSH مرّةً واحدة."; "$SSH" -o ControlMaster=yes -o ControlPath="$T/s" -o ControlPersist=yes -o ServerAliveInterval=15 -o ServerAliveCountMax=8 -o ConnectTimeout=20 -fN "$HOST" || die "the server was not reached"; MASTER=1; }

enc() { "$SSL" enc -aes-256-cbc -salt -pbkdf2 -iter "$ITER" -md sha256 -pass fd:9 9<<< "$P"; }
dec() { "$SSL" enc -d -aes-256-cbc -pbkdf2 -iter "$ITER" -md sha256 -pass fd:9 -in "$1" 9<<< "$P"; }
sha() { shasum -a 256 | cut -c1-64; }
ask_new() { local a b; say ""; say "اكتب كلمةَ مرورٍ للنسخة (14 حرفًا على الأقلّ). احفظها على ورقةٍ أو في مدير كلمات المرور: بدونها لا تُفتح النسخةُ أبدًا."
  while :; do read -r -s -p "كلمة المرور: " a; echo; [ ${#a} -ge 14 ] || { say "أقصر من 14 حرفًا."; continue; }; read -r -s -p "مرّةً ثانية: " b; echo; [ "$a" = "$b" ] && break; say "لم تتطابقا."; done; P="$a"; }
ask_old() { read -r -s -p "كلمة مرور النسخة: " P; echo; }

check() {
  local f=0 mb=0 n
  "$SSL" version > /dev/null 2>&1 || die "openssl is missing"; command -v shasum > /dev/null || die "shasum is missing"
  [ -n "$PGB" ] || for d in /opt/homebrew/opt/postgresql@16/bin /usr/local/opt/postgresql@16/bin /opt/homebrew/bin /usr/lib/postgresql/16/bin; do [ -x "$d/initdb" ] && [ -x "$d/pg_restore" ] && { PGB="$d"; break; }; done
  [ -n "$PGB" ] || die "PostgreSQL 16 is not on this machine: the restore could not be tried"
  if command -v fdesetup > /dev/null; then fdesetup status | grep -q 'FileVault is On' && say "OK    FileVault يعمل على هذا الجهاز" || say "LOOK  FileVault مطفأ: تجربةُ الاستعادة تكتب بياناتٍ مفتوحةً دقائق ثمّ تمحوها"; fi
  [ "${1:-}" = local ] && return 0
  connect; remote size > "$T/size" || die "the server did not answer"; [ "$(tail -1 "$T/size")" = "END 0" ] || die "the reading was cut"
  say ""; say "ما يدخل النسخةَ (ميغابايت، قبل الضغط):"; awk '/^(PATH|DB) /{printf "  %6d  %s%s\n",$2,($1=="DB"?"قاعدة بيانات: ":"/"),$3; s+=$2} END{printf "  %6d  المجموع\n",s}' "$T/size"
  mb=$(awk '/^(PATH|DB) /{s+=$2} END{print s+0}' "$T/size"); n=$(awk '/^FREE /{print $2}' "$T/size")
  say "الحجمُ المتوقّع بعد الضغط: بين $((mb * 35 / 100)) و$((mb * 65 / 100)) ميغابايت"
  mkdir -p "$DEST" && chmod 700 "$DEST" || die "no folder $DEST"; f=$(df -m "$DEST" | tail -1 | awk '{print $4}')
  say "المكان: ${DEST}   (المتاح على الجهاز: $f ميغابايت)"; [ -z "$n" ] || say "ذاكرةُ الخادم المتاحة: $n ميغابايت"
  [ "$f" -ge $((mb * 2 + 2000)) ] || die "not enough room here: $((mb * 2 + 2000)) MB are needed for the copy and its trial"
  case "$DEST" in *"/Library/Mobile Documents/"*|"$HOME/Documents"*|"$HOME/Desktop"*) die "this folder may be synced to iCloud: choose another" ;; esac
  [ -z "$n" ] || [ "$n" -ge "${ABAAD_MIN_MB:-180}" ] || die "the server has only $n MB available: try at a quieter hour"
}
# pull <اسم الملفّ> <ما يُطلب…>: يصل ويُشفَّر في اللحظة نفسها، ثمّ يُقرأ من القرص ويُفكّ وتُطابَق بصمتُه ببصمة الخادم
pull() {
  local f="$1"; shift; local e="$T/err" s n got
  remote "$@" 2> "$e" | enc > "$D/$f.enc"; local p=("${PIPESTATUS[@]}")
  [ "${p[0]}" = 0 ] && [ "${p[1]}" = 0 ] && [ "$(grep -c '^END ' "$e")" = 1 ] && grep -qx 'END 0' "$e" || { grep -vE '^COUNT ' "$e" | tail -5 >&2; die "$f did not arrive whole"; }
  s=$(awk '/^SHA /{print $2}' "$e"); n=$(awk '/^SHA /{print $3}' "$e"); got=$(dec "$D/$f.enc" | sha); [ -n "$s" ] && [ "$got" = "$s" ] || die "$f differs from what the server sent"
  grep '^TAR ' "$e" >&2; printf '%s  %s  %s  %s\n' "$s" "$n" "$(sha < "$D/$f.enc")" "$f" >> "$T/manifest"
  say "OK    $f  $((n / 1048576)) MB، وبصمتُه بعد التشفير تطابق الخادم"; }

backup() {
  local d a; check; say ""; say "على الخادم: قراءةٌ وحدها، وتبقى المتاجرُ تعمل. وتُجرَّب الاستعادةُ هنا في قاعدةٍ مؤقّتةٍ تُمحى."
  read -r -p "اكتب yes للبدء: " a; [ "$a" = yes ] || die "nothing was copied"; ask_new; hold
  D="$DEST/abaad-$(date +%Y%m%d-%H%M%S).partial"; mkdir -p "$D" || die "no folder"; : > "$T/manifest"
  pull facts.txt.gz facts; pull roles.sql.gz roles
  remote dbs > "$T/dbs" && [ "$(tail -1 "$T/dbs")" = "END 0" ] || die "the databases were not listed"
  for d in $(sed '$d' "$T/dbs"); do case "$d" in *[!A-Za-z0-9_-]*) die "a database with an unusual name: $d" ;; esac; pull "db-$d.dump" db "$d"; grep '^COUNT ' "$T/err" | cut -c7- > "$T/counts-$d"; { echo "COUNTS $d"; cat "$T/counts-$d"; } >> "$T/manifest.counts"; done
  pull files.tar.gz files
  held_still || die "the shared lock was lost in the middle: run it again"; release; say "OK    انتهى العملُ على الخادم، وانفكّ القفل"
  { cat "$T/manifest"; cat "$T/manifest.counts" 2> /dev/null; echo "MANIFEST-END"; } | enc > "$D/manifest.enc" || die "the manifest"
  cp "$0" "$D/abaad-mac-backup.sh"; (cd "$D" && shasum -a 256 *.enc > SHA256SUMS)
  say ""; say "تجربةُ الاستعادة من الملفّات المشفّرة نفسها:"; prove "$D" || die "the copy did not pass its trial; it is left in $D and is not to be trusted"
  date -u '+%F %T UTC' > "$D/VERIFIED"; mv "$D" "${D%.partial}" || die "the folder could not be named"; D="${D%.partial}"; dec "$D/facts.txt.gz.enc" | gzip -dc | sed '/^== all packages/,$d' > "$D/facts.txt"
  say ""; say "BACKUP-OK"; say "المكان: $D"; say "الحجم: $(du -sm "$D" | cut -f1) ميغابايت"; say "الاعتماديّاتُ على PHP في الخادم (بلا أسرار): $D/facts.txt"; }

# prove <مجلّد>: من المشفَّر وحده
prove() {
  local F="$1" m d f s n c x bad=0 miss total
  (cd "$F" && shasum -a 256 -c SHA256SUMS > /dev/null 2>&1) || { say "BAD   ملفٌّ تبدّل على القرص"; return 1; }
  dec "$F/manifest.enc" > "$T/m" 2> /dev/null && [ "$(tail -1 "$T/m")" = MANIFEST-END ] || { say "BAD   كلمةُ المرور خطأ، أو القائمةُ تالفة"; return 1; }; say "OK    كلمةُ المرور تفتح النسخة"
  while read -r s n c f; do [ "$(sha < "$F/$f.enc")" = "$c" ] && [ "$(dec "$F/$f.enc" | sha)" = "$s" ] || { say "BAD   $f"; bad=1; }; done < <(sed '/^COUNTS /,$d; /^MANIFEST-END/d' "$T/m"); [ $bad = 0 ] || return 1; say "OK    كلُّ ملفٍّ كما أرسله الخادم"
  dec "$F/roles.sql.gz.enc" | gzip -dc | grep -q '^CREATE ROLE' || { say "BAD   أدوارُ القاعدة"; return 1; }
  # القواعدُ في عنقودٍ مؤقّتٍ بلا شبكة: مقبسٌ في مجلّدٍ لا يفتحه غيرك
  "$PGB/initdb" -D "$T/pg" -U postgres -A trust -E UTF8 --locale=C --no-sync > /dev/null 2>&1 && "$PGB/pg_ctl" -D "$T/pg" -w -l "$T/pg.log" -o "-c listen_addresses='' -c unix_socket_directories='$T' -c fsync=off -p 5999" start > /dev/null 2>&1 || { say "BAD   لم تقم القاعدةُ المؤقّتة"; tail -3 "$T/pg.log"; return 1; }
  q() { "$PGB/psql" -X -h "$T" -p 5999 -U postgres "$@"; }
  for f in "$F"/db-*.dump.enc; do d=$(basename "$f" .dump.enc); d=${d#db-}
    q -qd postgres -c "create database \"$d\" template template0" && dec "$f" | "$PGB/pg_restore" -h "$T" -p 5999 -U postgres --no-owner --no-privileges --exit-on-error -d "$d" 2> "$T/restore.err" || { say "BAD   لم تُستعد القاعدة $d"; head -3 "$T/restore.err"; return 1; }
    q -Atqd "$d" -c "select n.nspname||'.'||c.relname||' '||(xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname not in ('pg_catalog','information_schema')" | sort > "$T/now"
    awk -v d="$d" '$1=="COUNTS"{on=($2==d);next} /^MANIFEST-END/{on=0} on' "$T/m" | sort > "$T/then"
    cmp -s "$T/now" "$T/then" || { say "BAD   $d: عددُ الصفوف يختلف"; diff "$T/then" "$T/now" | head -5; return 1; }; say "OK    القاعدة $d استُعيدت: $(wc -l < "$T/now" | tr -d ' ') جدولًا، $(awk '{s+=$2} END{print s+0}' "$T/now") صفًّا، مطابقةً للخادم لحظةَ النسخ"; done
  mkdir "$T/f"; dec "$F/files.tar.gz.enc" | tar -xzf - -C "$T/f" 2> "$T/tar.err" || { say "BAD   أرشيفُ الملفّات"; tail -3 "$T/tar.err"; return 1; }
  local W="$T/f/${WWW:-var/www}/abaad" O="$T/f/${OPT:-opt/abaad-node}" H="$T/f/${LIVE:-opt/abaad}" X="$T/f/root/abaad-php-exit" C cf; C="$W"; [ -e "$W/artisan" ] || C="$X/code/${WWW:-var/www}/abaad"; cf="$O/config/node.env"
  if [ -L "$H/current" ]; then O="$H/current"; cf="$H/config/node.env"; for x in "$H/config/worker.env" "$H/web/assets" "$H/slots" "$H/keep" "$T/f/usr/local/lib/abaad-node/live.sh" "$T/f/etc/systemd/system/abaad-worker.service"; do [ -e "$x" ] || { say "BAD   ناقص: ${x#$T/f}"; bad=1; }; done; fi
  # بعد الحذف النهائيّ (php-final.sh) لا كودَ لـLaravel على الخادم ولا مجلّدَ محفوظ: لا يُطلبان. وإن بقي أحدُهما طُلبا كما كانا
  local lar=1 what='Laravel وإعدادُه ومكتباتُه، و'; [ -e "$W/artisan" ] || [ -e "$X" ] || { lar=0; what='إعدادُ التطبيق، و'; say "      لا Laravel ولا PHP على الخادم: حُذفا. ما بقي منهما في النسخ التي أُخذت قبل الحذف"; }
  if [ $lar = 1 ]; then for x in "$C/artisan" "$C/vendor/autoload.php"; do [ -e "$x" ] || { say "BAD   ناقص: ${x#$T/f}"; bad=1; }; done; fi
  for x in "$W/.env" "$W/storage/app" "$O/SOURCE_COMMIT" "$cf" "$O/runtime/node" "$T/f/etc/nginx" "$T/f/etc/systemd/system"; do [ -e "$x" ] || { say "BAD   ناقص: ${x#$T/f}"; bad=1; }; done; [ $bad = 0 ] || return 1; say "OK    الأساسيّاتُ حاضرة: ${what}ملفّاتُ المتاجر، وNode، وnginx، والخدمات"
  (cd "$O" && shasum -a 256 -c SHA256SUMS > /dev/null 2> "$T/sums.err") || { say "BAD   ملفٌّ في حزمة Node لا يطابق بصمتَه"; return 1; }; say "OK    حزمةُ Node كاملة: $(wc -l < "$O/SHA256SUMS" | tr -d ' ') ملفًّا ببصماتها"
  say "      Node من: ${O#$T/f} ($(cut -c1-12 "$O/SOURCE_COMMIT"))$([ $lar = 0 ] || echo "، وكودُ Laravel من: ${C#$T/f}")"
  if [ -s "$X/SUMS" ]; then (cd "$X" && shasum -a 256 -c SUMS > /dev/null 2>&1) || { say "BAD   حزمُ PHP المحفوظة لا تطابق بصماتِها"; return 1; }; say "OK    حزمُ PHP المحفوظة للرجوع: $(wc -l < "$X/list" | tr -d ' ') حزمة، ببصماتها"; elif [ $lar = 1 ]; then say "LOOK  لا حزمَ PHP محفوظةً على الخادم بعد (php-exit.sh keep)"; fi
  d=$(grep '^DB_DATABASE=' "$W/.env" | tail -1 | cut -d= -f2 | tr -d '"'); if [ -f "$F/db-$d.dump.enc" ]; then
    q -Atqd "$d" -c "select image from products where image is not null and image <> '' and image not like 'http%'" 2> /dev/null > "$T/img"; total=$(wc -l < "$T/img" | tr -d ' '); miss=0; while IFS= read -r x; do [ -e "$W/storage/app/public/$x" ] || miss=$((miss + 1)); done < "$T/img"; say "$([ "$miss" = 0 ] && echo 'OK  ' || echo LOOK)  صورُ المنتجات: $total في القاعدة، غائبٌ ملفُّه: $miss"
    # مفتاحُ التطبيق في .env هو الذي عُمّيت به مفاتيحُ الدفع: يُفحص الختمُ وحده ولا يُفكّ سرّ
    if command -v node > /dev/null; then x=$(q -Atqd "$d" -c "select secret_key from payment_gateways where secret_key like 'eyJ%' limit 1" 2> /dev/null); if [ -n "$x" ]; then ENVF="$W/.env" node -e 'const c=require("crypto"),k=/^APP_KEY="?base64:([^"\n]+)/m.exec(require("fs").readFileSync(process.env.ENVF,"utf8")),v=JSON.parse(Buffer.from(require("fs").readFileSync(0,"utf8").trim(),"base64"));process.exit(k&&c.createHmac("sha256",Buffer.from(k[1],"base64")).update(v.iv+v.value).digest("hex")===v.mac?0:1)' <<< "$x" 2> /dev/null && say "OK    مفتاحُ التطبيق يفتح الأسرارَ المشفّرةَ في القاعدة" || { say "BAD   مفتاحُ التطبيق لا يطابق ما في القاعدة"; return 1; }; else say "LOOK  لا سرَّ مشفّرٌ يُجرَّب به المفتاح"; fi; fi
  else say "BAD   قاعدةُ التطبيق ليست في النسخة"; return 1; fi
  "$PGB/pg_ctl" -D "$T/pg" -m immediate stop > /dev/null 2>&1; chmod -R u+w "$T/f"; rm -rf "$T/f" "$T/pg"; return 0; }

case "${1:-}" in
  check) check ;;
  run) backup ;;
  verify) D="${2:-}"; [ -f "$D/manifest.enc" ] || die "not a copy: $D"; check local; ask_old; prove "$D" && say "VERIFIED" || die "this copy is not sound" ;;
  open) D="${2:-}"; [ -f "$D/manifest.enc" ] && [ -n "${3:-}" ] && [ ! -e "$3" ] || die "open <copy> <a new folder>"; ask_old; mkdir -p "$3" || die "no folder"; for f in "$D"/*.enc; do x=$(basename "$f" .enc); dec "$f" > "$3/$x" || { rm -rf "$3"; die "wrong password, or $x is damaged"; }; done; say "OPENED في ${3}. فيه بياناتُ التجار وأسرارُ الخادم بلا تشفير: امحُه حين تنتهي" ;;
  *) sed -n '3,6p' "$0"; exit 1 ;;
esac
