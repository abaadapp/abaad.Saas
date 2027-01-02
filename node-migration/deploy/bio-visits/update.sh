#!/bin/bash
# «صفحتي» من إصدارها الأوّل إلى الثاني، بيد المالك، على Node وحده (live.sh). لا يمسّ PHP ولا Laravel ولا nginx ولا إعدادًا، ولا يغيّر صفحةً منشورة.
#   bash update.sh install    يفحص الخادم، ثمّ نسخةٌ احتياطيّةٌ تُفكّ وتُطابَق، ثمّ الإصدارُ الوسيط (deploy/bio-bridge) ثمّ الجديد. وما لا يجيب يُرجَع وحدَه
#   bash update.sh back       إلى الوسيط: الصفحاتُ التي عُدّلت بالجديد تبقى مفتوحةً، ولا يضيع منها شيء
#   bash update.sh check      الفحصُ وحدَه، قراءة
# بجانبه: bridge.txz وmain.txz وSUMS
set -uo pipefail
ME="$(readlink -f "${BASH_SOURCE[0]}")"; HERE="${ME%/*}"; umask 077; cd /; unset HELD
H="${ABAAD_HOME:-/opt/abaad}"; L="${LIVE_TOOL:-/usr/local/lib/abaad-node/live.sh}"; W=/root/abaad-node-deploy; HOST=app.abaadapp.om; DOOR="${DOOR:-/usr/local/sbin/abaad-node-deploy}"
stop() { echo "STOP  $*"; exit 1; }
case "${1:-}" in install | back | check) ;; *) sed -n '3,6p' "$ME"; exit 1 ;; esac
[ "$(id -u)" = 0 ] || stop "root only"; [ -L "$H/current" ] && [ -f "$L" ] || stop "Node alone does not serve here (live.sh)"
# واحدٌ على الخادم في كلّ مرّة: قفلُ باب GitHub وخروجِ PHP. والعملُ في جلسةٍ وحدَه، فإغلاقُ النافذة لا يقطعه. والاسمُ BIO_HELD لا HELD: ذاك لقفل live.sh
if [ "$1" != check ] && [ -z "${BIO_HELD:-}" ]; then
  trap '' HUP INT; mkdir -p "$W"; V="$W/page-$1.$(date -u +%Y%m%d-%H%M%S)"; : > "$V"; BIO_HELD=1 setsid flock -n -o -E 99 "$W/lock" bash "$ME" "$@" > "$V" 2>&1 < /dev/null & w=$!
  tail -n +1 -f -s 0.3 --pid="$w" "$V" 2> /dev/null; wait "$w"; r=$?; [ $r != 99 ] || echo "STOP  another work is running on this server (an install, or the removal of PHP). Nothing was changed"; exit $r; fi
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
id_of() { head -c 12 "$1/SOURCE_COMMIT" 2> /dev/null; }
healthy() {
  local b=0 c p s; ck() { [ "$1" = 0 ] && echo "OK    $2" || { echo "STOP  $2"; b=1; }; }
  for p in /health:200 /login:200 /admin/orders:302 /admin/bio:302 /l/no-such-page-here:404; do c=$(site "${p%%:*}"); [ "$c" = "${p##*:}" ]; ck $? "${p%%:*} answers $c (${p##*:} expected)"; done
  s=$(bash "$L" show); [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$s")" = 2 ]; ck $? "Node serves everything, one owner for each"
  [ ! -s /var/lib/abaad-backup/restore.state ]; ck $? "no restore is waiting"; ! pgrep -x 'apt|apt-get|dpkg' > /dev/null; ck $? "no packages are being changed on this server"; ! pgrep -f 'php-exit\.sh' > /dev/null; ck $? "the removal of PHP is not running"
  s=$("$DOOR" readings 2>&1); [ $? = 0 ] && grep -qx READINGS-OK <<< "$s"; ck $? "the readings of the server"; grep -E '^(LOOK|REFUSED|OK    memory)' <<< "$s"; return $b; }
# الصفحاتُ المنشورةُ قبلُ تُفتح بعدُ: خمسٌ منها على الأكثر، بلا أن يُطبع اسمُ أحد
q() { runuser -u postgres -- psql -X -q -At -d "${DB_NAME:-abaad}" -v ON_ERROR_STOP=1 "$@"; }
pages() { local h n=0 o=0; while read -r h; do [ -n "$h" ] || continue; n=$((n + 1)); [ "$(site "/l/$h")" = 200 ] && o=$((o + 1)); done <<< "$(q -c "select p.handle from bio_pages p join businesses b on b.id = p.business_id where p.published_version_id is not null and not p.paused and b.ends_at > current_date and b.status = 'نشط' order by p.updated_at desc limit 5")"; echo "$o/$n"; }
# unpack <حزمة>: يفكّها ويعطي مجلّدها
unpack() { local x; x=$(mktemp -d "$W/page.XXXXXX") && tar --no-same-owner -xJf "$HERE/$1.txz" -C "$x" && chmod -R u=rwX,go=rX "$x" && [ -f "$x/abaad-node-update/db/done.sql" ] && echo "$x/abaad-node-update" || { rm -rf "$x"; return 1; }; }
of_main() { tar -xJOf "$HERE/main.txz" "abaad-node-update/$1" 2> /dev/null | head -c 12; }
# ما يعمل الآن حقًّا، لا ما يُظنّ
serving() { local n; n=$(id_of "$H/current"); echo "what serves now: $n$([ "$n" = "${1:-}" ] && echo ' (the new one, NOT the one before)'), worker: $(systemctl is-active abaad-worker)"; }
# الرجوع: العاملُ في وسط عملٍ طويلٍ يردّه، فيُسأل ثلاثًا
return_() { local i; for i in 1 2 3; do bash "$L" back && return 0; [ $i = 3 ] || { echo "the way back was refused: asked again in a minute"; sleep 60; }; done; return 1; }
# put <اسم> <مجلّد>
put() {
  local r i to now; to=$(id_of "$2/files"); [ "$(id_of "$H/current")" != "$to" ] || { echo "INSTALLED already: $1 $to"; return 0; }
  # رُدّ للذاكرة وحدها: يُسأل من جديد بعد نصف دقيقة، ثلاثًا. والحدُّ حدُّ live.sh
  for i in 1 2 3; do bash "$L" check "$2" > "$W/page.check"; r=$?; [ $r != 0 ] && [ "$(grep -c '^STOP' "$W/page.check")" = 1 ] && grep -q '^STOP  memory available' "$W/page.check" && [ $i -lt 3 ] || break; grep '^STOP' "$W/page.check"; echo "asked again in 30 s"; sleep 30; done
  [ $r = 0 ] || { grep '^STOP' "$W/page.check"; echo "$1: not ready, and nothing of it was changed"; return 1; }
  bash "$L" go "$2" || { echo "$1: not installed"; serving "$to"; return 1; }
  sleep "${SETTLE:-45}"; now=$(pages); echo "published pages that open: $now"; if healthy && [ "${now%/*}" = "${now#*/}" ]; then echo "$1 IS IN: $to"; return 0; fi
  echo "$1: a check fails that passed before, or a published page does not open: the release before comes back"; return_ || echo "STOP  THE RELEASE BEFORE DID NOT COME BACK. Run now: bash $L back"; serving "$to"; return 1; }
case "$1" in
  check) healthy; r=$?; echo "published pages that open: $(pages)"; exit $r ;;
  install)
    (cd "$HERE" && sha256sum -c --quiet SUMS) || stop "the files are not the ones that were tested. Nothing was changed"
    echo "── the server, before anything"; healthy || stop "not every check passed. Nothing was changed"; OPEN=$(pages); echo "published pages that open: $OPEN"; [ "${OPEN%/*}" = "${OPEN#*/}" ] || stop "a published page does not open before we begin. Nothing was changed"
    trap 'rm -rf "${A:+${A%/*}}" "${B:+${B%/*}}"' EXIT; A=$(unpack bridge) && B=$(unpack main) || stop "the packages are not readable. Nothing was changed"; NOW=$(id_of "$H/current"); FROM=$(head -c 12 "$A/FROM"); MID=$(id_of "$A/files")
    [ "$(head -c 12 "$B/FROM")" = "$MID" ] || stop "the two packages do not follow each other. Nothing was changed"; [ "$NOW" = "$FROM" ] || [ "$NOW" = "$MID" ] || [ "$NOW" = "$(id_of "$B/files")" ] || stop "the server has $NOW, and this is for $FROM. Nothing was changed"
    echo "── a backup, opened again and compared"; abaad-backup create | grep -E '^OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] && abaad-backup verify latest --decrypt | grep -E 'OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] || stop "the backup. Nothing was changed"
    if [ "$NOW" = "$FROM" ]; then echo "── one of two: the release to go back to"; put "the first" "$A" || stop "it did not go in. Send this screen"; fi
    echo "── two of two: the new page"; put "the new page" "$B" || stop "the new page did not go in. Send this screen"
    echo "PAGE-UPDATED $(id_of "$H/current"). Published pages stay as they are until their shops change them. The way back: bash $ME back" ;;
  back)
    # الراجعُ إليه هو الوسيطُ لا غيرُه: بعد إصدارٍ آخر فوق هذا، السابقُ سواه
    NEW=$(of_main files/SOURCE_COMMIT); MID=$(of_main FROM); [ -n "$NEW" ] && [ "$(id_of "$H/current")" = "$NEW" ] || stop "the new page as it was installed is not what serves: this way back is not for now. Nothing was changed"
    [ "$(id_of "$H/previous")" = "$MID" ] || stop "the release before is not the one that goes with this page. Nothing was changed"
    return_ || { serving "$NEW"; stop "it did not go back. Send this screen"; }
    # السابقُ للوسيط الآن هو الجديد، ويعرف ما كُتب به: لا يُمنع الرجوعُ إليه
    for f in "$H"/db/*-"$MID"/may_return.sql; do [ ! -f "$f" ] || echo "select '';" > "$f"; done
    healthy || stop "look at the lines above"; echo "published pages that open: $(pages)"; echo "PAGE-BACK $(id_of "$H/current"). What the shops wrote is kept" ;;
esac
