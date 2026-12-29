#!/bin/bash
# حزمةٌ جديدةٌ لـNode وهو يخدم التجار. يحضّر النسخةَ بجانب الحاليّة وهم يعملون، ثمّ يخدمهم Laravel دقيقةً أو دقيقتين ريثما يُبدَّل المجلّد، ثمّ يعود الجميعُ إلى Node.
#   bash install.sh check     قراءةٌ وحدها: هل كلُّ شيءٍ جاهز؟
#   bash install.sh go        التركيب. إن فشلت أيُّ خطوةٍ أعاد الحزمةَ السابقةَ وشغّلها وحده
#   bash install.sh back      الرجوعُ إلى الحزمة السابقة، بالطريقة نفسها
#   bash install.sh show      أيُّ حزمةٍ تخدم الآن
# القاعدةُ واحدةٌ للحزمتين ولـLaravel، ولا يتغيّر شكلُها: ما سُجّل قبلُ أو أثناءَ أو بعدُ باقٍ. وإن انقطع الأمرُ في وسطه يُعاد هو نفسُه فيكمل.
set -uo pipefail
P="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="${ABAAD_OPT:-/opt}"; O="$R/abaad-node"; N="$R/abaad-node.next"; U="${ABAAD_USER:-www-data}"; A="${ABAAD_DIR:-/var/www/abaad}"; URL="http://127.0.0.1:${PORT:-3333}"; LOG="${INSTALL_LOG:-/var/log/abaad-node-install.log}"
OFF="${UNIT_STOP:-systemctl stop abaad-node}"; ON="${UNIT_START:-systemctl start abaad-node}"; FROM=$(cat "$P/FROM"); TO=$(cat "$P/files/SOURCE_COMMIT"); OLD="$R/abaad-node.${FROM:0:4}"; NEW="$R/abaad-node.${TO:0:4}"
# شرطُ الذاكرة في full.sh (350) قيس قبل أوّل تحويل. والخادمُ يعمل بالحمل نفسِه منذئذٍ وفيه نحو 300: فالحدُّ هنا 250، ويُفحص قبل أن يُمسّ شيء
export NEED_MB="${NEED_MB:-250}"
say() { echo "$*"; echo "$(date -u '+%F %T') $*" >> "$LOG" 2>/dev/null; }
ver() { cat "$1/SOURCE_COMMIT" 2>/dev/null || echo none; }
show() { bash "$O/full.sh" show; }
up() { for _ in $(seq 60); do [ "$(curl -s --noproxy '*' -o /dev/null -m 10 -w '%{http_code}' "$URL/login")" = 200 ] && return 0; sleep 1; done; return 1; }
bad=0; ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }
check() { # check <الحزمةُ المطلوبة> <الحزمةُ التي يجب أن تكون قائمة>
  local s M n j; s=$(show 2>/dev/null)
  [ "$(ver "$O")" = "$2" ] || [ "$(ver "$O")" = "$1" ]; ck $? "installed now: $(ver "$O")"
  (cd "$P/files" && awk '{print $1"  "$2}' ../new.sums | sha256sum -c --quiet >/dev/null 2>&1); ck $? "the package's files are whole ($(wc -l < "$P/new.sums"))"
  [ "$(echo "$s" | grep -c 'ONE OWNER FOR EACH: yes')" = 1 ]; ck $? "one owner for each: $(echo "$s" | sed -n 's/^screens: *//p')"
  [ ! -e "$A/.deploy-hold" ]; ck $? "no deploy is running"
  n=$(df -m --output=avail "$R" | tail -1 | tr -d ' '); [ "$n" -ge 2500 ]; ck $? "free disk: $n MB (2500 needed)"
  M=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); [ "$M" -ge "$NEED_MB" ]; ck $? "memory available: $M MB ($NEED_MB needed)"
  n=$(find "${BACKUPS:-/var/backups/abaad}" -name 'abaad-*.dump.cms' -mmin -90 2>/dev/null | grep -c .); [ "$n" -gt 0 ]; ck $? "a backup of the last hour and a half (abaad-backup create)"
  j=$(if [ "$(id -u)" = 0 ]; then runuser -u "$U" -- "${PHP_BIN:-/usr/bin/php}" "$O/tools/laravel.php" "$A" jobs; else "${PHP_BIN:-/usr/bin/php}" "$O/tools/laravel.php" "$A" jobs; fi 2>/dev/null); [ "${j%% *}" = 0 ]; ck $? "no long job is in the middle of its work (${j:-?})"
  return $bad
}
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
serve() { bash "$O/full.sh" go; }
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
[ "${1:-}" = show ] || [ "${1:-}" = check ] || [ "${1:-}" = go ] || [ "${1:-}" = back ] || { sed -n '3,6p' "$0"; exit 1; }
# نافذةٌ واحدة، وإغلاقُها لا يقطع ما بدأ ولا يُفشله: العملُ في جلسةٍ وحده ويكتب في ملفّ، والنافذةُ تعرضه. والقفلُ لا يرثه ما يُشغَّل (flock -o)
if [ "$1" = go ] || [ "$1" = back ]; then
  if [ -z "${HELD:-}" ]; then
    trap '' HUP INT; V="$LOG.$(date +%Y%m%d-%H%M%S)-$$"; : > "$V"; HELD=1 setsid flock -n -o -E 99 "${LOCK:-/run/abaad-node-install.lock}" bash "$P/$(basename "$0")" "$1" > "$V" 2>&1 < /dev/null & w=$!
    tail -n +1 -f --pid="$w" "$V" 2>/dev/null; wait "$w"; r=$?; [ $r = 99 ] && echo "STOP  it is running already in another window"; exit $r; fi
  mend; fi
# يُقرأ كلُّه ثمّ يُسأل: «grep -q» يترك الأنبوبَ في وسطه، ومع pipefail يُقرأ ذلك فشلًا (كشفه التمرين)
on() { local s; s=$(show); [ "$(ver "$O")" = "$1" ] && [ "$(echo "$s" | grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes')" = 2 ]; }
case "$1" in
  show) echo "package:   $(ver "$O")"; show ;;
  check) check "$TO" "$FROM"; [ $bad = 0 ] && echo "READY" || { echo "NOT READY, nothing was changed"; exit 1; } ;;
  go)
    on "$TO" && { echo "INSTALLED already: $TO"; show; exit 0; }
    check "$TO" "$FROM"; [ $bad = 0 ] || { echo "NOT READY, nothing was changed"; exit 1; }
    if [ "$(ver "$O")" = "$TO" ]; then bash "$O/full.sh" back > /dev/null 2>&1; serve || { say "EVERYONE IS ON LARAVEL, nothing is lost. Send this screen"; exit 1; }
    else
      if [ -d "$NEW" ] && [ "$(ver "$NEW")" = "$TO" ] && (cd "$NEW" && nice -n 19 sha256sum -c --quiet SHA256SUMS); then I="$NEW"; else say "copying beside the live one; everyone keeps working"; build || { rm -rf "$N"; say "STOP  the files do not match. Nothing was changed"; exit 1; }; I="$N"; fi
      say "FILES-OK"; change "$I" "$OLD" || exit 1
    fi; say "INSTALLED-OK $TO. The way back: bash $P/install.sh back" ;;
  back)
    on "$FROM" && { echo "BACK already: $FROM"; show; exit 0; }
    if [ "$(ver "$O")" = "$FROM" ]; then bash "$O/full.sh" back > /dev/null 2>&1; serve || exit 1; else
    [ "$(ver "$O")" = "$TO" ] && [ "$(ver "$OLD")" = "$FROM" ] || { echo "STOP  the package before is not at $OLD"; exit 1; }
    # الرجوعُ لا ينتظر ذاكرةً ولا نسخةً: السابقةُ كاملةٌ في مكانها. والجميعُ على Laravel إن امتنع شرط
    change "$OLD" "$NEW" || exit 1; fi; say "BACK-OK $FROM" ;;
esac
