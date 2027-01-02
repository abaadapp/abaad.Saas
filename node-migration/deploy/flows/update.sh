#!/bin/bash
# أتمتةُ أحداث واتساب: الكودُ وجداولُه الثلاثة، بيد المالك، على Node وحده (live.sh). المتاجرُ تعمل طوالَه.
# لا يفتح الميزةَ لأحد، ولا يمسّ رقمَ متجرٍ ولا أتمتتَه القائمة، ولا PHP ولا nginx ولا إعدادًا.
#   bash update.sh check      الفحصُ وحدَه، قراءة
#   bash update.sh install    الفحص، ثمّ نسخةٌ احتياطيّةٌ تُفكّ وتُطابَق، ثمّ الجداولُ والكود. وما لا يجيب بعده يُرجَع وحدَه
#   bash update.sh back       إلى الإصدار السابق. الجداولُ وما كُتب فيها يبقى
# بجانبه: flows.txz وSUMS (من pack.sh)
set -uo pipefail
ME="$(readlink -f "${BASH_SOURCE[0]}")"; HERE="${ME%/*}"; umask 077; cd /; unset HELD
H="${ABAAD_HOME:-/opt/abaad}"; L="${LIVE_TOOL:-/usr/local/lib/abaad-node/live.sh}"; W=/root/abaad-node-deploy; HOST=app.abaadapp.om; DOOR="${DOOR:-/usr/local/sbin/abaad-node-deploy}"; P="$HERE/flows.txz"
stop() { echo "STOP  $*"; exit 1; }
case "${1:-}" in install | back | check) ;; *) sed -n '4,6p' "$ME"; exit 1 ;; esac
[ "$(id -u)" = 0 ] || stop "root only"; [ -L "$H/current" ] && [ -f "$L" ] || stop "Node alone does not serve here (live.sh)"
# واحدٌ على الخادم في كلّ مرّة: قفلُ باب GitHub نفسُه. والعملُ في جلسةٍ وحدَه، فإغلاقُ النافذة لا يقطعه. والاسمُ FLOWS_HELD لا HELD: ذاك لقفل live.sh
if [ "$1" != check ] && [ -z "${FLOWS_HELD:-}" ]; then
  trap '' HUP INT; mkdir -p "$W"; V="$W/flows-$1.$(date -u +%Y%m%d-%H%M%S)"; : > "$V"; FLOWS_HELD=1 setsid flock -n -o -E 99 "$W/lock" bash "$ME" "$@" > "$V" 2>&1 < /dev/null & w=$!
  tail -n +1 -f -s 0.3 --pid="$w" "$V" 2> /dev/null; wait "$w"; r=$?; [ $r != 99 ] || echo "STOP  another work is running on this server. Nothing was changed"; exit $r; fi
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
id_of() { head -c 12 "$1/SOURCE_COMMIT" 2> /dev/null; }
of() { tar -xJOf "$P" "abaad-node-update/$1" 2> /dev/null | head -c 12; }
q() { runuser -u postgres -- psql -X -q -At -d "${DB_NAME:-abaad}" -v ON_ERROR_STOP=1 "$@"; }
b=0; ck() { [ "$1" = 0 ] && echo "OK    $2" || { echo "STOP  $2"; b=1; }; }
healthy() {
  local c p s; b=0
  # بابُ إشعارات Meta بلا توقيعٍ يُردّ 403: هو قائمٌ ويرفض ما ليس له
  for p in /health:200 /login:200 /admin/orders:302 /admin/integrations/whatsapp:302; do c=$(site "${p%%:*}"); [ "$c" = "${p##*:}" ]; ck $? "${p%%:*} answers $c (${p##*:} expected)"; done
  c=$(curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '{}' "https://$HOST/webhooks/whatsapp"); [ "$c" = 403 ]; ck $? "the door of Meta's notices refuses what is not signed ($c)"
  s=$(bash "$L" show); [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$s")" = 2 ]; ck $? "Node serves everything, one owner for each"
  [ ! -s /var/lib/abaad-backup/restore.state ]; ck $? "no restore is waiting"; ! pgrep -x 'apt|apt-get|dpkg' > /dev/null; ck $? "no packages are being changed on this server"
  s=$("$DOOR" readings 2>&1); [ $? = 0 ] && grep -qx READINGS-OK <<< "$s"; ck $? "the readings of the server"; grep -E '^(LOOK|REFUSED|OK    memory)' <<< "$s"; return $b; }
closed() { local n; n=$(q -c "select count(*) from settings where business_id is null and key = 'whatsapp_flows' and value in ('pilot', 'all')") && [ "$n" = 0 ]; }
serving() { local n; n=$(id_of "$H/current"); echo "what serves now: $n$([ "$n" = "$(of files/SOURCE_COMMIT)" ] && echo ' (the new one, NOT the one before)'), worker: $(systemctl is-active abaad-worker)"; }
# الرجوع. «back» في live.sh تبديلٌ بين الاثنتين: مرّتان تعيدان الجديدة. وحارسُ systemd قد يُرجع وحدَه في الأثناء. فلا يُقاس بجواب الأمر بل بما يخدم، ويُقرأ قبل كلّ محاولة
old_serves() { [ "$(id_of "$H/current")" = "$(of FROM)" ]; }
return_() {
  local i; for i in 1 2 3 4; do
    old_serves && return 0; [ "$(id_of "$H/current")" = "$(of files/SOURCE_COMMIT)" ] && [ "$(id_of "$H/previous")" = "$(of FROM)" ] || { echo "neither the new one nor the one before serves: left as it is"; return 1; }
    bash "$L" back; old_serves && return 0; [ $i = 4 ] || { echo "the way back was refused: asked again in a minute"; sleep "${AGAIN:-60}"; }; done; return 1; }
# الحزمةُ بُنيت فوق نسخةٍ بُنيت هناك: فيُطابَق كلُّ ملفٍّ بُني بما على هذا الخادم. ومنه بصمةُ النسخة الجديدة كاملةً، ويفحصها live.sh ملفًّا ملفًّا قبل أن تخدم
same_as_here() {
  local s="$H/current/SHA256SUMS" built='^(app/(?!node_modules/|public/robots\.txt$)|data/|SOURCE_COMMIT$)'
  [ -s "$s" ] && LC_ALL=C sort <(perl -ne 'print if substr($_,66) =~ m{'"$built"'}' "$s") | cmp -s - <(perl -ne 'print if substr($_,66) =~ m{'"$built"'}' "$1/was.sums" | LC_ALL=C sort) || return 1
  { awk 'NR==FNR{x[substr($0,67)]=1; next} !(substr($0,67) in x)' "$1/was.sums" "$s"; cat "$1/now.sums"; } | LC_ALL=C sort > "$1/all"; [ "$(cut -c67- "$1/all" | sort | uniq -d | wc -l)" = 0 ] && sha256sum < "$1/all" | cut -c1-64 > "$1/all.sum"; }
# ما يُسأل قبل أيّ تغيير: الحزمةُ فوق ما على الخادم حرفًا، وما يشترطه live.sh (الذاكرةُ والقرصُ وعملٌ طويل). قراءةٌ وحدها. ويضع U وTO
fits() {
  local i r; mkdir -p "$W"; X=$(mktemp -d "$W/flows.XXXXXX"); trap 'rm -rf "$X"' EXIT; tar --no-same-owner -xJf "$P" -C "$X" && chmod -R u=rwX,go=rX "$X" || { echo "STOP  the package is not readable"; return 1; }; U="$X/abaad-node-update"; TO=$(id_of "$U/files")
  same_as_here "$U" || { echo "STOP  the installed files are not the ones this was built over: ask for a new package"; return 1; }; echo "OK    the installed files are the ones this was built over"
  # رُدّ للذاكرة وحدها: يُسأل من جديد بعد نصف دقيقة، ثلاثًا. والحدُّ حدُّ live.sh
  for i in 1 2 3; do bash "$L" check "$U" > "$W/flows.check"; r=$?; [ $r != 0 ] && [ "$(grep -c '^STOP' "$W/flows.check")" = 1 ] && grep -q '^STOP  memory available' "$W/flows.check" && [ $i -lt 3 ] || break; grep '^STOP' "$W/flows.check"; echo "asked again in 30 s"; sleep "${AGAIN:-30}"; done
  [ $r = 0 ] || grep '^STOP' "$W/flows.check"; return $r; }
case "$1" in
  check)
    (cd "$HERE" && sha256sum -c --quiet SUMS) || stop "the files are not the ones that were tested. Nothing was changed"
    r=0; healthy || r=1; b=0; closed; ck $? "the switch of the automations is closed"; [ $b = 0 ] || r=1; NOW=$(id_of "$H/current")
    if [ "$NOW" = "$(of files/SOURCE_COMMIT)" ]; then echo "OK    it is installed already: $NOW"; elif old_serves; then fits || r=1; else echo "STOP  the server has $NOW, and this is for $(of FROM): ask for a new package"; r=1; fi
    [ $r = 0 ] && echo "READY. Nothing was changed" || echo "NOT READY. Nothing was changed"; exit $r ;;
  install)
    (cd "$HERE" && sha256sum -c --quiet SUMS) || stop "the files are not the ones that were tested. Nothing was changed"
    echo "── the server, before anything"; healthy || stop "not every check passed. Nothing was changed"; closed || stop "the switch of the automations is not closed. Nothing was changed"
    NOW=$(id_of "$H/current"); if [ "$NOW" = "$(of files/SOURCE_COMMIT)" ]; then echo "FLOWS-INSTALLED already: $NOW"; exit 0; fi
    old_serves || stop "the server has $NOW, and this is for $(of FROM): ask for a new package. Nothing was changed"; fits || stop "not ready. Nothing was changed"
    echo "── a backup, opened again and compared"; abaad-backup create | grep -E '^OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] && abaad-backup verify latest --decrypt | grep -E 'OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] || stop "the backup. Nothing was changed"
    echo "── the tables and the code; everyone keeps working"; bash "$L" go "$U" || { serving; stop "it did not go in. Send this screen"; }
    sleep "${SETTLE:-45}"; echo "── the server, after it"; r=0; healthy || r=1; b=0; c=$(site /admin/integrations/whatsapp/flows); [ "$c" = 302 ]; ck $? "the page of the automations answers $c (302 expected)"; closed; ck $? "the switch of the automations is closed"
    if [ $r = 0 ] && [ $b = 0 ]; then echo "FLOWS-INSTALLED $TO. The automations are closed: nobody sees them and nothing is sent. The way back: bash $ME back"; exit 0; fi
    echo "a check fails that passed before: the release before comes back"; return_; r=$?; serving; [ $r = 0 ] || stop "THE RELEASE BEFORE DID NOT COME BACK. Send this screen, and run: bash $ME back"; stop "it was taken back. Send this screen" ;;
  back)
    # بعد إصدارٍ آخر فوق هذا، السابقُ سواه
    [ "$(id_of "$H/current")" = "$(of files/SOURCE_COMMIT)" ] || stop "this release is not what serves: this way back is not for now. Nothing was changed"
    [ "$(id_of "$H/previous")" = "$(of FROM)" ] || stop "the release before is not the one this came over. Nothing was changed"
    return_ || { serving; stop "it did not go back. Send this screen"; }; healthy || stop "look at the lines above"; echo "FLOWS-BACK $(id_of "$H/current"). The tables stay, and nobody reads them" ;;
esac
