#!/bin/bash
# صفحة الروابط على الخادم، بيد المالك، بعد التحويل إلى Node وحده (live.sh). لا يمسّ PHP ولا Laravel ولا nginx، ولا ينشر صفحةَ أحد.
#   bash launch.sh install <الحزمة.txz> <بصمتُها>   نسخةٌ احتياطيّةٌ تُفكّ وتُطابَق، ثمّ التركيب. والميزةُ مغلقةٌ بعده. وما لا يجيب يُرجَع وحدَه
#   bash launch.sh open                            يفتحها لكلّ المتاجر، القائمةِ والقادمة (سطرٌ واحد: BIO_OPEN=true)
#   bash launch.sh close                           يغلقها حالًا على الجميع. ما كتبه التجّار باقٍ
#   bash launch.sh back                            يغلقها ويعيد الحزمةَ السابقة
#   bash launch.sh show                            قراءةٌ وحدها
set -uo pipefail
# مكانُه ومكانُ الحزمة يُحفظان قبل الانتقال إلى /‎: قد يُناديان باسمهما القصير من مجلّدهما
ME="$(readlink -f "${BASH_SOURCE[0]}")"; [ "${1:-}" != install ] || [ -z "${2:-}" ] || set -- "$1" "$(readlink -f "$2")" "${@:3}"
umask 077; cd /; unset HELD
H="${ABAAD_HOME:-/opt/abaad}"; L="${LIVE_TOOL:-/usr/local/lib/abaad-node/live.sh}"; W=/root/abaad-node-deploy; HOST=app.abaadapp.om; DOOR="${DOOR:-/usr/local/sbin/abaad-node-deploy}"; ACCESS="${ACCESS_LOG:-/var/log/nginx/access.log}"; PROXY="${PROXY_CONF:-/etc/nginx/abaad/abaad-live-proxy.conf}"
stop() { echo "STOP  $*"; exit 1; }
[ "$(id -u)" = 0 ] || stop "root only"
[ -L "$H/current" ] && [ -f "$L" ] || stop "Node alone does not serve here (live.sh)"
# واحدٌ على الخادم في كلّ مرّة: القفلُ نفسُه الذي يأخذه بابُ GitHub وخروجُ PHP (php-exit.sh). والعملُ في جلسةٍ وحدَه، فإغلاقُ النافذة لا يقطعه. والإغلاقُ (close) لا ينتظر أحدًا
case "${1:-}" in install | open | back)
  # باسمٍ يخصّه: HELD اسمُ قفل live.sh، ولو ورثه لَظنّ قفلَه مأخوذًا، فيوقف الحارسُ النسخةَ الجديدة وهي تقوم (كشفه التمرين)
  if [ -z "${BIO_HELD:-}" ]; then
    trap '' HUP INT; mkdir -p "$W"; V="$W/bio-$1.$(date -u +%Y%m%d-%H%M%S)"; : > "$V"; BIO_HELD=1 setsid flock -n -o -E 99 "$W/lock" bash "$ME" "$@" > "$V" 2>&1 < /dev/null & w=$!
    tail -n +1 -f -s 0.3 --pid="$w" "$V" 2> /dev/null; wait "$w"; r=$?; [ $r != 99 ] || echo "STOP  another work is running on this server (an install, or the removal of PHP). Nothing was changed"; exit $r; fi ;; esac
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
well() { [ "$(site /health)" = 200 ] && [ "$(site /login)" = 200 ] && [ "$(site /admin/orders)" = 302 ] && [ "$(site /l/no-such-page-here)" = 404 ] && grep -q '^ONE OWNER FOR EACH: yes' <<< "$(bash "$L" show)"; }
# كلُّ فحصٍ أساسيّ: ما سقط منها واحدٌ لا يُركَّب ولا يُفتح. يُطبع ما لم يسلم
q() { runuser -u postgres -- psql -X -q -At -d "${DB_NAME:-abaad}" -v ON_ERROR_STOP=1 "$@"; }
healthy() {
  local b=0 c p s; ck() { [ "$1" = 0 ] && echo "OK    $2" || { echo "STOP  $2"; b=1; }; }
  for p in /health:200 /login:200 /admin/orders:302 /l/no-such-page-here:404; do c=$(site "${p%%:*}"); [ "$c" = "${p##*:}" ]; ck $? "${p%%:*} answers $c (${p##*:} expected)"; done
  s=$(bash "$L" show); [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$s")" = 2 ]; ck $? "Node serves everything, one owner for each"
  [ ! -s /var/lib/abaad-backup/restore.state ]; ck $? "no restore is waiting"; ! pgrep -x 'apt|apt-get|dpkg' > /dev/null; ck $? "no packages are being changed on this server"; ! pgrep -f 'php-exit\.sh' > /dev/null; ck $? "the removal of PHP is not running"
  s=$("$DOOR" readings 2>&1); [ $? = 0 ] && grep -qx READINGS-OK <<< "$s"; ck $? "the readings of the server"; grep -E '^(LOOK|REFUSED|OK    memory)' <<< "$s"; return $b; }
envf() { local f; f=$(readlink -f "$H/current/data/laravel-ref/.env"); [ -s "$f" ] || stop "the settings file was not found"; echo "$f"; }
opened() { grep -qx 'BIO_OPEN=true' "$1"; }
has() { [ -f "$H/current/app/app/bio/public.js" ]; }
# ── صلاحيّتا الصفحة (bio وbio.configure) في قوائم الموظّفين المحفوظة ──
# الحزمةُ السابقةُ لا تعرفهما وتردّ حفظَ بيانات الموظّف بهما. فتُرفعان عند الرجوع وتُحفظ القوائمُ كما كانت، وتعودان عند الفتح التالي. والقائمةُ التي غيّرها صاحبُ المتجر بينهما قرارُه: لا تُمسّ
WITHOUT="(select coalesce(json_agg(k order by i), '[]'::json) from jsonb_array_elements_text(permissions::jsonb) with ordinality x(k, i) where k not in ('bio', 'bio.configure'))"; NAMED="permissions is not null and jsonb_typeof(permissions::jsonb) = 'array' and permissions::jsonb ?| array['bio', 'bio.configure']"
grants_off() {
  local f; f="$W/bio-permissions.$(date -u +%Y%m%d%H%M%S%N)"; [ ! -e "$f" ] || stop "twice at the same moment"
  # في معاملةٍ واحدة: ما كُتب في الملفّ هو ما رُفع
  q -f - > "$f" <<Q || stop "the package before serves; the lists of permissions were not cleaned. Send this screen"
begin;
select id from users where $NAMED for update \\g /dev/null
copy (select id, permissions, $WITHOUT from users where $NAMED order by id) to stdout with (format csv);
update users set permissions = $WITHOUT where $NAMED;
commit;
Q
  [ "$(q -c "select count(*) from users where permissions::text ~ '\"bio(\.configure)?\"'")" = 0 ] || stop "a list of permissions still names the page. Send this screen"
  [ -s "$f" ] || rm -f "$f"; echo "lists of permissions that named the page: $([ -s "$f" ] && wc -l < "$f" || echo 0). They come back when it is opened again"; }
grants_back() {
  local f n; for f in "$W"/bio-permissions.*; do [[ "$f" =~ /bio-permissions\.[0-9]{23}$ ]] || continue
    n=$({ printf 'begin;\ncreate temp table saved (id bigint, was json, without json) on commit drop;\ncopy saved from stdin with (format csv);\n'; cat "$f"; printf '%s\n' '\.' "with done as (update users u set permissions = s.was from saved s where u.id = s.id and u.permissions::jsonb = s.without::jsonb returning 1) select (select count(*) from done) || ' of ' || (select count(*) from saved);" 'commit;'; } | q -f -) || { echo "LOOK  the saved lists of permissions did not come back: $f"; continue; }
    mv "$f" "$f.given-back"; echo "lists of permissions given back as they were: $n (the others were changed by their shop meanwhile, and stay)"; done; }
close_() {
  local f t r; f=$(envf) || exit 1; grep -q '^BIO_OPEN=' "$f" || { echo "CLOSED (it was)"; return 0; }
  # يُكتب بجانبه بصاحبه وصلاحيّته ثمّ يحلّ محلَّه في لحظة: يُقرأ مع كلّ طلب، فلا يُرى فارغًا أبدًا. سطرٌ واحدٌ يُنقص، ولا غيرُه
  t="$f.bio-new"; cp -p "$f" "$t" && grep -v '^BIO_OPEN=' "$f" > "$t" && [ "$(stat -c '%U:%G %a' "$t")" = "$(stat -c '%U:%G %a' "$f")" ] && [ "$(wc -l < "$t")" = "$(($(wc -l < "$f") - $(grep -c '^BIO_OPEN=' "$f")))" ] && sync "$t" && mv -T "$t" "$f"; r=$?; rm -f "$t"; [ $r = 0 ] || stop "the settings file could not be written as meant. The copy from before: $W/env.before-bio"; echo "CLOSED for every shop. What they wrote is kept"; }
case "${1:-}" in
  install)
    P="${2:?which package?}"; [[ "${3:-}" =~ ^[0-9a-f]{64}$ ]] || stop "its sum?"; [ "$(sha256sum < "$P" | cut -c1-64)" = "$3" ] || stop "the package is not the one that was tested. Nothing was changed"
    echo "── the server, before anything"; healthy || stop "not every check passed. Nothing was changed"
    ! opened "$(envf)" || stop "BIO_OPEN is there already. Nothing was changed"
    mkdir -p "$W"; X=$(mktemp -d "$W/bio.XXXXXX") && tar --no-same-owner -xJf "$P" -C "$X" && X="$X/abaad-node-update" && [ -f "$X/db/done.sql" ] || stop "the package is not readable. Nothing was changed"; chmod -R u=rwX,go=rX "$X"
    TO=$(head -c 12 "$X/files/SOURCE_COMMIT"); if [ "$(head -c 12 "$H/current/SOURCE_COMMIT")" = "$TO" ]; then echo "INSTALLED already: $TO"; exit 0; fi
    echo "── a backup, opened again and compared"; abaad-backup create | grep -E '^OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] && abaad-backup verify latest --decrypt | grep -E 'OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] || stop "the backup. Nothing was changed"
    echo "── the install; the shops go on working"
    # رُدّ للذاكرة وحدها: يُسأل من جديد بعد نصف دقيقة، ثلاثًا. والحدُّ حدُّ live.sh
    for i in 1 2 3; do bash "$L" check "$X" > "$W/bio.check"; r=$?; [ $r != 0 ] && [ "$(grep -c '^STOP' "$W/bio.check")" = 1 ] && grep -q '^STOP  memory available' "$W/bio.check" && [ $i -lt 3 ] || break; grep '^STOP' "$W/bio.check"; echo "asked again in 30 s"; sleep 30; done
    [ $r = 0 ] || { cat "$W/bio.check"; stop "nothing was changed"; }
    bash "$L" go "$X" || stop "not installed: what served before serves"
    echo "── the server after it, once it has settled"; sleep "${SETTLE:-60}"
    if ! healthy; then echo "a check fails that passed before: the package before comes back"; bash "$L" back; stop "it was taken back"; fi
    echo "BIO-INSTALLED $TO. Closed for everyone until: bash $ME open" ;;
  open)
    has || stop "the page is not in the package that serves"; healthy || stop "not every check passed. Nothing was changed"; f=$(envf) || exit 1; ! grep -q '^BIO_OPEN=' "$f" || { opened "$f" && { echo "OPEN already"; exit 0; }; stop "BIO_OPEN is there with another value. Nothing was changed"; }
    # حدُّ الفتح لكلّ عنوان: لو رأى Node عنوانًا واحدًا للجميع لأُغلقت الصفحةُ على الكلّ في يوم زحام
    grep -q 'X-Forwarded-For $remote_addr;' "$PROXY" || stop "nginx does not hand over the address of the visitor. Nothing was changed"
    read -r all distinct top <<< "$(tail -n 5000 "$ACCESS" | awk '$1 !~ /^(127\.|::1)/{n++; c[$1]++} END{for (i in c) {d++; if (c[i] > m) m = c[i]} print n + 0, d + 0, (n ? int(100 * m / n) : 100)}')"
    # عناوينُ وسيطٍ (Cloudflare) لا عناوينُ زوّار
    cdn=$(tail -n 5000 "$ACCESS" | grep -cE '^(162\.15[89]|172\.(6[4-9]|7[01])|104\.(1[6-9]|2[0-9]|3[01])|173\.245\.(4[89]|5[0-9]|6[0-3])|141\.101\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])|108\.162\.(19[2-9]|2[0-9]{2})|188\.114\.(9[6-9]|10[0-9]|11[01]))\.')
    echo "visitors in the log: $all requests, $distinct addresses, the busiest has $top%, of a proxy $cdn"
    [ "$distinct" -ge "${MIN_ADDRESSES:-10}" ] && [ "$top" -le "${MAX_TOP:-90}" ] && [ $((cdn * 10)) -le "$all" ] || stop "the visitors do not show their own addresses: not opened. Send this screen"
    install -m 600 "$f" "$W/env.before-bio"; n=; [ -z "$(tail -c1 "$f")" ] || n=$'\n'; printf '%sBIO_OPEN=true\n' "$n" >> "$f"
    if opened "$f" && cmp -s <(head -c "$(stat -c %s "$W/env.before-bio")" "$f") "$W/env.before-bio" && sleep 2 && well; then grants_back; echo "OPEN for every shop, those of today and those to come. Nobody's page is published: each does it himself"; echo "to close it at once: bash $ME close"; else close_; stop "it was closed again"; fi ;;
  close) close_; well && echo "the site answers" || stop "look at the site" ;;
  back) close_; if has; then bash "$L" back || exit 1
      grants_off
    else echo "the package that serves does not have it"; fi; [ "$(site /login)" = 200 ] || stop "look at the site"; bash "$L" show ;;
  show) bash "$L" show; has && echo "bio:       in the package, $(opened "$(envf)" && echo OPEN || echo closed)" || echo "bio:       not in the package" ;;
  *) sed -n '3,7p' "$ME"; exit 1 ;;
esac
