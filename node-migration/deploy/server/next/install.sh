#!/bin/bash
# حزمةٌ جديدةٌ لـNode وهو يخدم التجار. يحضّر النسخةَ بجانب الحاليّة وهم يعملون، ثمّ يخدمهم Laravel دقيقةً أو دقيقتين ريثما يُبدَّل المجلّد، ثمّ يعود الجميعُ إلى Node.
#   bash install.sh check     قراءةٌ وحدها: هل كلُّ شيءٍ جاهز؟
#   bash install.sh go        التركيب. إن فشلت أيُّ خطوةٍ أعاد الحزمةَ السابقةَ وشغّلها وحده
#   bash install.sh back      الرجوعُ إلى الحزمة السابقة، بالطريقة نفسها
#   bash install.sh show      أيُّ حزمةٍ تخدم الآن
#   bash install.sh room      يُفسح الذاكرةَ وحدَه (ويفعله go بنفسه قبل أن يسأل)
# وإن كان في الحزمة مجلّدُ db: قبل التبديل، والتجارُ يعملون، يوضع جسرُ الرجوع على Laravel ثمّ يُزاد على القاعدة (up.sql، معاملةٌ واحدة). وهما يبقيان إن رُجع: السابقةُ لا تراهما. والرجوعُ يُسأل عنه may_return.sql فيمتنع بنفسه إن كان سيخالف سعرًا أو صلاحيّةً كُتبت.
# القاعدةُ واحدةٌ للحزمتين ولـLaravel: ما سُجّل قبلُ أو أثناءَ أو بعدُ باقٍ. وإن انقطع الأمرُ في وسطه يُعاد هو نفسُه فيكمل.
set -uo pipefail
P="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="${ABAAD_OPT:-/opt}"; O="$R/abaad-node"; N="$R/abaad-node.next"; U="${ABAAD_USER:-www-data}"; A="${ABAAD_DIR:-/var/www/abaad}"; URL="http://127.0.0.1:${PORT:-3333}"; K="${BACKUP_DIR:-/root}"; LOG="${INSTALL_LOG:-/var/log/abaad-node-install.log}"
OFF="${UNIT_STOP:-systemctl stop abaad-node}"; ON="${UNIT_START:-systemctl start abaad-node}"; FROM=$(cat "$P/FROM" 2> /dev/null); TO=$(cat "$P/files/SOURCE_COMMIT" 2> /dev/null); OLD="$R/abaad-node.${FROM:0:4}"; NEW="$R/abaad-node.${TO:0:4}"
# شرطُ الذاكرة في full.sh (350) قيس قبل أوّل تحويل. والخادمُ يعمل بالحمل نفسِه منذئذٍ وفيه نحو 300: فالحدُّ هنا 250، ويُفحص قبل أن يُمسّ شيء
export NEED_MB="${NEED_MB:-250}"
# وما يأكله التبديلُ نفسُه (Laravel يخدم وتُسأل أوامرُه): قيس 74. يُطلب فوق الحدّ قبل أن يُمسّ شيء، فلا يبدأ ما لا يُكمَل
EATS_MB="${EATS_MB:-75}"
say() { echo "$*"; echo "$(date -u '+%F %T') $*" >> "$LOG" 2>/dev/null; }
ver() { cat "$1/SOURCE_COMMIT" 2>/dev/null || echo none; }
show() { bash "$O/full.sh" show; }
up() { for _ in $(seq 60); do [ "$(curl -s --noproxy '*' -o /dev/null -m 10 -w '%{http_code}' "$URL/login")" = 200 ] && return 0; sleep 1; done; return 1; }
# ── واحدٌ في كلّ مرّة ──
# قفلٌ واحدٌ من النواة: التركيبُ والرجوعُ وتحريرُ الذاكرة يأخذونه وحدَهم، وكلُّ نسخٍ واستعادةٍ (abaad-backup) يشتركون فيه. وهنا ما لا يراه القفل:
# استعادةٌ تمّت ولم يُستأنف بعدها، وأداةُ نسخٍ أقدمُ لا تعرف القفل. ومجلّدُ .lock بلا نسخٍ يجري بقيّةُ نسخةٍ قُتلت: لا يمنع
busy() {
  local s="${BACKUP_STATE:-/var/lib/abaad-backup}" b="${BACKUPS:-/var/backups/abaad}" p
  [ ! -s "$s/restore.state" ] || { echo "a restore of the database is not finished (abaad-backup resume, or recover)"; return 0; }
  p=$(cat "$s/lock/pid" 2> /dev/null); [ -z "$p" ] || ! kill -0 "$p" 2> /dev/null || { echo "abaad-backup is running ($(cat "$s/lock/what" 2> /dev/null))"; return 0; }
  for p in "$b/.lock" "$b/files/.lock" "$b/docs/.lock"; do [ ! -d "$p" ] || ! pgrep -f "${BACKUP_RUNS:-abaad-backup}" > /dev/null || { echo "a backup is running ($p)"; return 0; }; done; return 1; }
# ── الذاكرةُ قبل التركيب ──
# ما خمل من ذاكرة Node ينتقل إلى swap بأمر النواة نفسِها (memory.reclaim)، ويعود منه ما يُستعمل ساعةَ يُستعمل. لا تُوقَف خدمةٌ ولا يُخفض حدّ:
# check يسأل بعدها عن NEED_MB كما كان. وعمليّةُ المهامّ أوّلًا، فلا أحدَ ينتظرها؛ ثمّ الشاشاتُ إن لم تكفِ (أوّلُ طلبٍ بعدها أبطأ).
avail() { awk '/^MemAvailable/{print int($2/1024)}' "${MEMINFO:-/proc/meminfo}"; }
# والهدفُ فوق الحدّ بما يأكله التبديلُ وبـ20: على معالجٍ واحدٍ تحبس النواةُ في قوائمه نحو 44 م.ب. محرَّرةً لا تعدّها متاحة. تُفرَّغ هنا، وقد تمتلئ قبل أن يُسأل.
room() ( # [كم عُشرًا من ذاكرة الشاشات على الأكثر: 6] في قوسين: ما بُدّل لهذه اللحظة يعود بالخروج، مهما كان سببُه. يخرج 3 إن نقل شيئًا
  want=$((NEED_MB + EATS_MB + 20)); was=$(avail); [ "$was" -lt "$want" ] || exit 0
  b=$(busy) && { say "memory available: $was MB, and nothing is moved: $b"; exit 0; }
  lists="${LISTS:-/proc/sys/vm/percpu_pagelist_high_fraction}"; cap=""; g=""; had=$(cat "$lists" 2> /dev/null)
  trap '[ -z "$had" ] || echo "$had" > "$lists"; [ -z "$cap" ] || echo "$cap" > "$g/memory.swap.max"' EXIT
  s=$(awk '/^SwapFree/{print int($2/1024)}' "${MEMINFO:-/proc/meminfo}"); [ "$s" -ge 400 ] || { say "memory available: $was MB, and only $s MB of swap are free: nothing is moved"; exit 0; }
  [ -z "$had" ] || echo 100000 > "$lists"
  settle() { for i in $(seq "$1"); do sleep "${ROOM_WAIT:-1}"; [ "$(avail)" -lt "$want" ] || return 0; done; return 1; }
  anon() { awk '/^anon /{print int($2/1048576)}' "$1/memory.stat" 2> /dev/null || echo 0; }
  # ما لم تجد النواةُ منه المطلوبَ كلَّه تردّ عليه بخطأ، وقد نقلت ما وجدت
  move() { { echo "$2M" > "$1/memory.reclaim"; } 2> /dev/null; }
  settle 4
  g="${CGROUP:-/sys/fs/cgroup/system.slice}/abaad-node-background.service"
  if [ "$(avail)" -lt "$want" ] && [ -w "$g/memory.reclaim" ]; then n=$(($(anon "$g") * 9 / 10)); [ "$n" -lt 10 ] || { move "$g" "$n"; settle 8; }; fi
  # والشاشاتُ بعشرين عشرين حتى يُبلغ المطلوب، وثلاثةُ أخماسها على الأكثر. سقفُها في swap يُرفع لهذه اللحظة ثمّ يعود
  g="${CGROUP:-/sys/fs/cgroup/system.slice}/abaad-node.service"
  if [ "$(avail)" -lt "$want" ] && [ -w "$g/memory.reclaim" ]; then
    cap=$(cat "$g/memory.swap.max"); echo 240M > "$g/memory.swap.max"; n=$(($(anon "$g") * ${1:-6} / 10)); k=0
    while [ $((k + 20)) -le "$n" ]; do move "$g" 20; k=$((k + 20)); settle 4 && break; done; fi
  say "memory available: $was MB -> $(avail) MB. The idle part of Node moved to swap; nothing was stopped"; exit 3; )
# هل يعمل كلُّ شيءٍ بعد التحرير؟ الشاشاتُ تجيب (والثالثةُ دون خمس ثوانٍ)، وعمليّةُ المهامّ هي نفسُها لم تسقط، وتسأل الطابورَ بعد التحرير
bgpid() { ${SYSTEMCTL:-systemctl} show -p MainPID -p NRestarts --value abaad-node-background 2> /dev/null | paste -sd' '; }
well() { # well <ما قالته bgpid قبل التحرير> <لحظتُه في القاعدة>
  local r i t; for i in 1 2 3; do r=$(curl -s --noproxy '*' -o /dev/null -m 30 -w '%{http_code} %{time_total}' "$URL/login"); [ "${r%% *}" = 200 ] || { say "STOP  Node did not answer after the memory was eased ($r)"; return 1; }; done
  t=${r#* }; awk -v t="$t" -v m="${WELL_SECS:-5}" 'BEGIN{exit !(t<m)}' || { say "STOP  Node answers slowly after the memory was eased: $t s"; return 1; }
  [ "${1%% *}" -gt 1 ] 2> /dev/null || { say "Node answers in $t s"; return 0; }
  for i in $(seq 30); do
    [ "$(bgpid)" = "$1" ] || { say "STOP  the background of Node is not the one it was (before: $1, now: $(bgpid))"; return 1; }
    [ "$(su_psql -AtX -c "select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and query ilike '%from jobs%' and state_change > '$2'" 2> /dev/null)" -gt 0 ] 2> /dev/null && { say "Node answers in $t s, and its background is the same one and asks the queue"; return 0; }
    sleep 1; done
  say "STOP  the background of Node did not ask the queue in 30 s"; return 1; }
# ease: يحرّر إن لزم ثمّ يتحقّق. ولا يُمسّ شيءٌ إن لم يسلم
ease() { local w t; w=$(bgpid); t=$(su_psql -AtX -c 'select clock_timestamp()' 2> /dev/null); room; [ $? != 3 ] || well "$w" "$t"; }
bad=0; ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }
check() { # check <الحزمةُ المطلوبة> <الحزمةُ التي يجب أن تكون قائمة>
  local s M n j; s=$(show 2>/dev/null)
  [ "$(ver "$O")" = "$2" ] || [ "$(ver "$O")" = "$1" ]; ck $? "installed now: $(ver "$O")"
  (cd "$P/files" && awk '{print $1"  "$2}' ../new.sums | sha256sum -c --quiet >/dev/null 2>&1); ck $? "the package's files are whole ($(wc -l < "$P/new.sums"))"
  [ "$(echo "$s" | grep -c 'ONE OWNER FOR EACH: yes')" = 1 ]; ck $? "one owner for each: $(echo "$s" | sed -n 's/^screens: *//p')"
  [ ! -e "$A/.deploy-hold" ]; ck $? "no deploy is running"
  n=$(df -m --output=avail "$R" | tail -1 | tr -d ' '); [ "$n" -ge 2500 ]; ck $? "free disk: $n MB (2500 needed)"
  M=$(busy); [ -z "$M" ]; ck $? "no backup and no restore is running${M:+: $M}"
  M=$(avail); [ "$M" -ge "$NEED_MB" ]; ck $? "memory available: $M MB ($NEED_MB needed)"
  n=$(find "${BACKUPS:-/var/backups/abaad}" -name 'abaad-*.dump.cms' -mmin -90 2>/dev/null | grep -c .); [ "$n" -gt 0 ]; ck $? "a backup of the last hour and a half (abaad-backup create)"
  j=$(if [ "$(id -u)" = 0 ]; then runuser -u "$U" -- "${PHP_BIN:-/usr/bin/php}" "$O/tools/laravel.php" "$A" jobs; else "${PHP_BIN:-/usr/bin/php}" "$O/tools/laravel.php" "$A" jobs; fi 2>/dev/null); [ "${j%% *}" = 0 ]; ck $? "no long job is in the middle of its work (${j:-?})"
  db_check; return $bad
}
# ── القاعدةُ والجسر (مجلّدُ db، إن كان) ──
# المالكُ «postgres» لا يُنشئ باسمه: ما يُزاد يملكه صاحبُ جدول plans، وهو من يتّصل به النظامان. ولا كلمةَ مرورٍ تُقرأ ولا تُطبع
DB="${DB_NAME:-abaad}"; su_psql() { if [ -n "${PSQL:-}" ]; then $PSQL "$@"; else (cd / && runuser -u postgres -- psql -X -d "$DB" "$@"); fi; }
as_owner() { local o; o=$(su_psql -AtX -c "select tableowner from pg_tables where schemaname = 'public' and tablename = 'plans'"); [ -n "$o" ] || return 1; { printf 'set role "%s";\n' "$o"; cat "$1"; } | su_psql -AtXq -v ON_ERROR_STOP=1 -f -; }
up_done() { [ "$(su_psql -AtX -c "select to_regclass('public.plan_price_locks') is not null")" = t ]; }
bridge() { (cd "$A" && patch -p1 -s "$@" < "$P/db/laravel-return.patch"); }
# yes: موضوع، no: يصلح أن يوضع، BAD: لا هذا ولا ذاك
bridged() { if bridge -f --dry-run -R > /dev/null 2>&1; then echo yes; elif bridge -f --dry-run > /dev/null 2>&1; then echo no; else echo BAD; fi; }
db_check() {
  [ -d "$P/db" ] || return 0; local b; b=$(bridged); [ "$b" != BAD ]; ck $? "the way back through Laravel: $([ "$b" = yes ] && echo "in place" || echo "8 files can be put ($b)")"
  if up_done; then ck 0 "the database has what this package needs"; else [ "$(su_psql -AtX -c "select (select count(*) from plans where code = 'basic') = 1 and has_schema_privilege(t.tableowner, 'public', 'CREATE') from pg_tables t where schemaname = 'public' and tablename = 'plans'")" = t ]; ck $? "the database can take what this package needs"; fi; }
facts() { as_owner "$P/db/facts.sql"; }
db_go() {
  [ -d "$P/db" ] || return 0; local a b i r; mkdir -p "$K/abaad-bridge-$TO"
  if [ "$(bridged)" = no ]; then (cd "$A" && grep '^--- a/' "$P/db/laravel-return.patch" | cut -c7- | tar -cf "$K/abaad-bridge-$TO/before.tar" -T -) && bridge -f || { say "STOP  Laravel's files were not changed as meant: $K/abaad-bridge-$TO/before.tar has them"; return 1; }
    chown --reference="$A/app/Models/User.php" "$A/app/Support/Addons/PlatformReturn.php"; ${FPM_RELOAD:-systemctl reload php8.4-fpm}; sleep 2; [ "$(curl -s --noproxy '*' -o /dev/null -m 20 -w '%{http_code}' ${RESOLVE---resolve app.abaadapp.om:443:127.0.0.1} "${SITE:-https://app.abaadapp.om}/login")" = 200 ] || say "WARNING: the site did not answer 200 just now"
    say "BRIDGE-OK: Laravel can read what this package will write"; fi
  up_done && { say "DATABASE-OK (from before)"; return 0; }
  a=$(facts) || return 1
  # قفلٌ لثلاث ثوانٍ على الأكثر: لا ينتظره بيع. وإن انشغلت الجداولُ لم يتغيّر شيء، ويُعاد
  for i in 1 2 3 4 5 6; do r=$(as_owner "$P/db/up.sql" 2>&1) && break; echo "$r" | grep -q 'lock timeout' || { say "STOP  the database did not take it, and nothing of it stayed: $(echo "$r" | grep -m1 -E 'ERROR|STOP')"; return 1; }; sleep 5; done
  up_done || { say "STOP  the tables are busy. Nothing was changed; run it again"; return 1; }
  b=$(facts); [ -n "$a" ] && [ "$a" = "$b" ] || { say "STOP  a company, a price or an invoice reads differently: it is taken back"; as_owner "$P/db/back.sql"; return 1; }
  say "DATABASE-OK: added, and every company, subscription, invoice and price reads as before"; }
# أيُّ شيءٍ كُتب ولا تعرفه الحزمةُ السابقة؟ فراغٌ: لا شيء
kept() { [ -d "$P/db" ] && up_done || return 0; as_owner "$P/db/may_return.sql"; }
# نسخةٌ كاملةٌ بجانب الحاليّة، تُطابَق بصمةُ كلّ ملفٍّ فيها. ملفّاتُ الواجهة القديمةُ تبقى فيها: شاشةٌ مفتوحةٌ من قبلُ تكمل ملفّاتها
build() {
  local g; rm -rf "$N"; nice -n 19 ionice -c3 cp -a "$O" "$N" && cp -R "$P/files/." "$N/" || return 1
  while read -r g; do case "$g" in app/public/assets/*) ;; ?*) rm -f "$N/$g";; esac; done < "$P/gone"
  { awk -v g="$P/gone" -v n="$P/new.sums" 'BEGIN{while((getline l < g)>0) x[l]=1; while((getline l < n)>0){split(l,a,"  "); x[a[2]]=1}} !($2 in x)' "$O/SHA256SUMS"; cat "$P/new.sums"; } > "$N/SHA256SUMS"
  [ "$(LC_ALL=C sort "$N/SHA256SUMS" | sha256sum | cut -c1-64)" = "$(cat "$P/all.sum")" ] && (cd "$N" && nice -n 19 sha256sum -c --quiet SHA256SUMS) && [ "$(ver "$N")" = "$TO" ] || return 1
  chown -R root:"$U" "$N"; chown "$U:$U" "$N/app/tmp"; chmod -R go-w "$N"; (cd "$P/files" && find . -type f) | while read -r g; do chmod 644 "$N/$g"; done; }
# swap <المجلّدُ الداخل> <اسمُ الخارج>: والجميعُ على Laravel. الإعدادُ يُنقل كما هو الآن (ظلّ)، وملفّاتُ الواجهة لكلٍّ عند الآخر
swap() {
  rm -rf "$1/config"; cp -a "$O/config" "$1/config" && rm -f "$1/config/background.env"; cp -an "$O/app/public/assets/." "$1/app/public/assets/" 2>/dev/null
  $OFF; sleep 1; mv "$O" "$2" && mv "$1" "$O" && $ON && up; }
# وfull.sh يسأل عن الحدّ نفسِه وLaravel يخدم: يُفسَح له هنا أيضًا، وإلّا رُدّ الرجوعُ إلى السابقة في ذاكرةٍ ضيّقة (كشفه التمرين)
# وLaravel يأخذ حصّتَه بعد أن انتقل الناسُ إليه: 306 قبل التبديل صارت 232 في التمرين، فرُدّ Node وبقي الجميعُ على Laravel. فإن رُدّ للذاكرة وحدَها
# (ولم يُمسّ شيءٌ بعد) تُفسَح ويُسأل عن الحدّ نفسِه من جديد، ستَّ مرّاتٍ على الأكثر وLaravel يخدم. وNode الآن ظلٌّ لا ينتظره أحدٌ ويُعاد تشغيلُه: تُنقل تسعةُ أعشاره
serve() {
  local i r t; t=$(mktemp) || return 1
  for i in 1 2 3 4 5 6; do
    room 9; bash "$O/full.sh" go 2>&1 | tee "$t"; r=${PIPESTATUS[0]}
    [ "$r" != 0 ] && [ "$(grep -c '^STOP' "$t")" = 1 ] && [ "$(grep -c '^STOP  memory available' "$t")" = 1 ] && [ "$i" -lt 6 ] || break
    say "Laravel serves, and there is no room for Node yet: asked again in 10 s ($i of 5)"; sleep 10; done
  rm -f "$t"; return "$r"; }
# change <الداخل> <اسمُ الخارج>
change() {
  local was; was=$(ver "$O"); say "CHANGE $was -> $(ver "$1"). Laravel serves for a minute or two"
  bash "$O/full.sh" back || { say "STOP  Laravel did not take everything. The package was not changed. Send this screen"; show; return 1; }
  if swap "$1" "$2" && serve; then return 0; fi
  say "FAILED: the package before comes back"; bash "$O/full.sh" back > /dev/null 2>&1
  if [ "$(ver "$O")" != "$was" ] && [ -d "$2" ]; then rm -rf "$R/abaad-node.failed"; if [ -d "$O" ]; then swap "$2" "$R/abaad-node.failed"; else mv "$2" "$O" && $ON && up; fi; fi
  if serve; then say "NODE SERVES AGAIN with the package before: $(ver "$O")"; else say "EVERYONE IS ON LARAVEL, nothing is lost. Send this screen"; fi; return 1; }
# انقطاعٌ بين النقلتين: المجلّدُ الحيُّ غائب، فيُعاد السابق
mend() { [ -d "$O" ] && return; for d in "$OLD" "$NEW"; do [ -d "$d" ] && { mv "$d" "$O"; $ON; up; say "mended: $(ver "$O") is in its place"; return; }; done; }
[ "${1:-}" = show ] || [ "${1:-}" = check ] || [ "${1:-}" = go ] || [ "${1:-}" = back ] || [ "${1:-}" = room ] || { sed -n '3,7p' "$0"; exit 1; }
# نافذةٌ واحدة، وإغلاقُها لا يقطع ما بدأ ولا يُفشله: العملُ في جلسةٍ وحده ويكتب في ملفّ، والنافذةُ تعرضه. والقفلُ لا يرثه ما يُشغَّل (flock -o)
if [ "$1" = go ] || [ "$1" = back ] || [ "$1" = room ]; then
  if [ -z "${HELD:-}" ]; then
    trap '' HUP INT; V="$LOG.$(date +%Y%m%d-%H%M%S)-$$"; : > "$V"; X="${LOCK:-/run/abaad-node-install.lock}"; W=-n
    # القفلُ مشترَكٌ الآن: نسخةٌ تُصنع. يُنتظر آخرُها عشرَ دقائق (إلّا استعادةً: تُردّ حالًا)
    if [ "$1" != room ] && ! flock -n -o "$X" true && flock -s -n -o "$X" true; then b=$(busy); case "$b" in *"a restore of"*|*"(restore "*|*"(resume "*|*"(recover "*|*"(rollback"*) echo "STOP  $b. Nothing was changed"; exit 1 ;; esac; echo "a backup is running: waiting for it to end"; W="-w ${WAIT_BACKUP:-600}"; fi
    HELD=1 setsid flock $W -o -E 99 "$X" bash "$P/$(basename "$0")" "$1" > "$V" 2>&1 < /dev/null & w=$!
    tail -n +1 -f --pid="$w" "$V" 2>/dev/null; wait "$w"; r=$?; [ $r = 99 ] && echo "STOP  an install, or a backup or a restore, is running. Nothing was changed"; exit $r; fi
  [ "$1" = room ] || mend; fi
# يُقرأ كلُّه ثمّ يُسأل: «grep -q» يترك الأنبوبَ في وسطه، ومع pipefail يُقرأ ذلك فشلًا (كشفه التمرين)
on() { local s; s=$(show); [ "$(ver "$O")" = "$1" ] && [ "$(echo "$s" | grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes')" = 2 ]; }
case "$1" in
  room) ease; r=$?; echo "memory available: $(avail) MB ($NEED_MB needed)"; exit $r ;;
  show) echo "package:   $(ver "$O")"; show ;;
  check) check "$TO" "$FROM"; [ $bad = 0 ] && echo "READY" || { echo "NOT READY, nothing was changed"; exit 1; } ;;
  go)
    on "$TO" && { echo "INSTALLED already: $TO"; show; exit 0; }
    # ما لم ينتقل في مرّةٍ ينتقل في التالية (277 ثمّ 355 في التمرين): يُفسَح ثلاثًا قبل أن يُردّ للذاكرة وحدَها. والحدُّ هو هو، ولم يُمسّ شيءٌ بعد
    t=$(mktemp) || exit 1; for i in 1 2 3; do
      ease || { echo "NOT READY, nothing was changed"; exit 1; }
      bad=0; check "$TO" "$FROM" > "$t"; { [ $bad != 0 ] && [ "$i" -lt 3 ] && [ "$(grep -c '^STOP' "$t")" = 1 ] && grep -q '^STOP  memory available' "$t"; } || break
      say "not enough yet ($(sed -n 's/^STOP  memory available: //p' "$t")): room is made again"; sleep 10; done; cat "$t"; rm -f "$t"
    [ $bad = 0 ] || { echo "NOT READY, nothing was changed"; exit 1; }
    if [ "$(ver "$O")" = "$TO" ]; then bash "$O/full.sh" back > /dev/null 2>&1; serve || { say "EVERYONE IS ON LARAVEL, nothing is lost. Send this screen"; exit 1; }
    else
      if [ -d "$NEW" ] && [ "$(ver "$NEW")" = "$TO" ] && (cd "$NEW" && nice -n 19 sha256sum -c --quiet SHA256SUMS); then I="$NEW"; else say "copying beside the live one; everyone keeps working"; build || { rm -rf "$N"; say "STOP  the files do not match. Nothing was changed"; exit 1; }; I="$N"; fi
      say "FILES-OK"
      # والحدُّ يُسأل مرّةً أخرى عن المتاح فعلًا، والنسخُ قد تمّ ولم يُمسّ شيءٌ بعد
      for i in 1 2 3; do ease || { rm -rf "$N"; echo "NOT INSTALLED, nothing was changed"; exit 1; }; M=$(avail); [ "$M" -lt $((NEED_MB + EATS_MB)) ] && [ "$i" -lt 3 ] || break; sleep 10; done; [ "$M" -ge $((NEED_MB + EATS_MB)) ] || { rm -rf "$N"; say "STOP  memory available: $M MB of the $((NEED_MB + EATS_MB)) needed just before the change ($NEED_MB, and $EATS_MB that the change itself takes). Nothing was changed"; exit 1; }; say "memory available just before the change: $M MB ($NEED_MB and $EATS_MB needed)"
      db_go || { echo "NOT INSTALLED. Everyone is on Node with the package before"; exit 1; }; change "$I" "$OLD" || exit 1
    fi; say "INSTALLED-OK $TO. The way back: bash $P/install.sh back" ;;
  back)
    # بين الاستعادة وresume لا يخدم Node أحدًا ولا تجري مهامُّه: في النسخة أعمالٌ قد نُفّذت، ولا تُعاد بلا كلمة المالك
    b=$(busy); case "$b" in *"a restore of"*|*"(restore "*|*"(resume "*|*"(recover "*|*"(rollback"*) echo "STOP  $b. Nothing was changed"; exit 1 ;; esac
    on "$FROM" && { echo "BACK already: $FROM"; show; exit 0; }
    if [ "$(ver "$O")" = "$FROM" ]; then bash "$O/full.sh" back > /dev/null 2>&1; serve || exit 1; else
    [ "$(ver "$O")" = "$TO" ] && [ "$(ver "$OLD")" = "$FROM" ] || { echo "STOP  the package before is not at $OLD"; exit 1; }
    w=$(kept) || { echo "STOP  the database could not be asked. Nothing was changed"; exit 1; }
    [ -z "$w" ] || { say "STOP  the package before does not know what was written since: $w"; echo "It would charge or open the wrong thing. The safe way back is Laravel, which knows: bash $O/full.sh back"; exit 1; }
    # الرجوعُ يبدأ حالًا: السابقةُ كاملةٌ في مكانها. وتُفسَح الذاكرةُ والجميعُ على Laravel، ويبقون عليه إن امتنع شرط
    change "$OLD" "$NEW" || exit 1; fi; say "BACK-OK $FROM" ;;
esac
