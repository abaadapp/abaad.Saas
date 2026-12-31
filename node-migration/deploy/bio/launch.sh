#!/bin/bash
# صفحة الروابط على الخادم، بيد المالك، بعد التحويل إلى Node وحده (live.sh). لا يمسّ PHP ولا Laravel ولا nginx، ولا ينشر صفحةَ أحد.
#   bash launch.sh install <الحزمة.txz> <بصمتُها>   نسخةٌ احتياطيّةٌ تُفكّ وتُطابَق، ثمّ التركيب. والميزةُ مغلقةٌ بعده. وما لا يجيب يُرجَع وحدَه
#   bash launch.sh open                            يفتحها لكلّ المتاجر، القائمةِ والقادمة (سطرٌ واحد: BIO_OPEN=true)
#   bash launch.sh close                           يغلقها حالًا على الجميع. ما كتبه التجّار باقٍ
#   bash launch.sh back                            يغلقها ويعيد الحزمةَ السابقة
#   bash launch.sh show                            قراءةٌ وحدها
set -uo pipefail
umask 077; cd /
H="${ABAAD_HOME:-/opt/abaad}"; L="${LIVE_TOOL:-/usr/local/lib/abaad-node/live.sh}"; W=/root/abaad-node-deploy; HOST=app.abaadapp.om; DOOR=/usr/local/sbin/abaad-node-deploy; ACCESS="${ACCESS_LOG:-/var/log/nginx/access.log}"; PROXY="${PROXY_CONF:-/etc/nginx/abaad/abaad-live-proxy.conf}"
stop() { echo "STOP  $*"; exit 1; }
[ "$(id -u)" = 0 ] || stop "root only"
[ -L "$H/current" ] && [ -f "$L" ] || stop "Node alone does not serve here (live.sh)"
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
well() { [ "$(site /health)" = 200 ] && [ "$(site /login)" = 200 ] && [ "$(site /admin/orders)" = 302 ] && [ "$(site /l/no-such-page-here)" = 404 ] && grep -q '^ONE OWNER FOR EACH: yes' <<< "$(bash "$L" show)"; }
envf() { local f; f=$(readlink -f "$H/current/data/laravel-ref/.env"); [ -s "$f" ] || stop "the settings file was not found"; echo "$f"; }
opened() { grep -qx 'BIO_OPEN=true' "$1"; }
has() { [ -f "$H/current/app/app/bio/public.js" ]; }
close_() {
  local f t r; f=$(envf) || exit 1; grep -q '^BIO_OPEN=' "$f" || { echo "CLOSED (it was)"; return 0; }
  # يُكتب بجانبه بصاحبه وصلاحيّته ثمّ يحلّ محلَّه في لحظة: يُقرأ مع كلّ طلب، فلا يُرى فارغًا أبدًا. سطرٌ واحدٌ يُنقص، ولا غيرُه
  t="$f.bio-new"; cp -p "$f" "$t" && grep -v '^BIO_OPEN=' "$f" > "$t" && [ "$(stat -c '%U:%G %a' "$t")" = "$(stat -c '%U:%G %a' "$f")" ] && [ "$(wc -l < "$t")" = "$(($(wc -l < "$f") - $(grep -c '^BIO_OPEN=' "$f")))" ] && sync "$t" && mv -T "$t" "$f"; r=$?; rm -f "$t"; [ $r = 0 ] || stop "the settings file could not be written as meant. The copy from before: $W/env.before-bio"; echo "CLOSED for every shop. What they wrote is kept"; }
case "${1:-}" in
  install)
    P="${2:?which package?}"; [[ "${3:-}" =~ ^[0-9a-f]{64}$ ]] || stop "its sum?"; [ "$(sha256sum < "$P" | cut -c1-64)" = "$3" ] || stop "the package is not the one that was tested. Nothing was changed"
    well || [ "$(site /login)" = 200 ] || stop "the site does not answer as it should before we begin. Nothing was changed"; [ ! -s /var/lib/abaad-backup/restore.state ] || stop "a restore is not finished. Nothing was changed"
    ! opened "$(envf)" || stop "BIO_OPEN is there already. Nothing was changed"
    mkdir -p "$W"; X=$(mktemp -d "$W/bio.XXXXXX") && tar --no-same-owner -xJf "$P" -C "$X" && X="$X/abaad-node-update" && [ -f "$X/db/done.sql" ] || stop "the package is not readable. Nothing was changed"; chmod -R u=rwX,go=rX "$X"
    TO=$(head -c 12 "$X/files/SOURCE_COMMIT"); if [ "$(head -c 12 "$H/current/SOURCE_COMMIT")" = "$TO" ]; then echo "INSTALLED already: $TO"; exit 0; fi
    echo "── a backup, opened again and compared"; abaad-backup create | grep -E '^OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] && abaad-backup verify latest --decrypt | grep -E 'OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] || stop "the backup. Nothing was changed"
    echo "── the install; the shops go on working"
    # رُدّ للذاكرة وحدها: يُسأل من جديد بعد نصف دقيقة، ثلاثًا. والحدُّ حدُّ live.sh
    for i in 1 2 3; do bash "$L" check "$X" > "$W/bio.check"; r=$?; [ $r != 0 ] && [ "$(grep -c '^STOP' "$W/bio.check")" = 1 ] && grep -q '^STOP  memory available' "$W/bio.check" && [ $i -lt 3 ] || break; grep '^STOP' "$W/bio.check"; echo "asked again in 30 s"; sleep 30; done
    [ $r = 0 ] || { cat "$W/bio.check"; stop "nothing was changed"; }
    bash "$L" go "$X" || stop "not installed: what served before serves"
    if ! well; then echo "the site does not answer as it should: the package before comes back"; bash "$L" back; stop "it was taken back"; fi
    echo "BIO-INSTALLED $TO. Closed for everyone until: bash $0 open" ;;
  open)
    has || stop "the page is not in the package that serves"; well || stop "the site does not answer as it should. Nothing was changed"; f=$(envf) || exit 1; ! grep -q '^BIO_OPEN=' "$f" || { opened "$f" && { echo "OPEN already"; exit 0; }; stop "BIO_OPEN is there with another value. Nothing was changed"; }
    # حدُّ الفتح لكلّ عنوان: لو رأى Node عنوانًا واحدًا للجميع لأُغلقت الصفحةُ على الكلّ في يوم زحام
    grep -q 'X-Forwarded-For $remote_addr;' "$PROXY" || stop "nginx does not hand over the address of the visitor. Nothing was changed"
    read -r all distinct top <<< "$(tail -n 5000 "$ACCESS" | awk '$1 !~ /^(127\.|::1)/{n++; c[$1]++} END{for (i in c) {d++; if (c[i] > m) m = c[i]} print n + 0, d + 0, (n ? int(100 * m / n) : 100)}')"
    # عناوينُ وسيطٍ (Cloudflare) لا عناوينُ زوّار
    cdn=$(tail -n 5000 "$ACCESS" | grep -cE '^(162\.15[89]|172\.(6[4-9]|7[01])|104\.(1[6-9]|2[0-9]|3[01])|173\.245\.(4[89]|5[0-9]|6[0-3])|141\.101\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])|108\.162\.(19[2-9]|2[0-9]{2})|188\.114\.(9[6-9]|10[0-9]|11[01]))\.')
    echo "visitors in the log: $all requests, $distinct addresses, the busiest has $top%, of a proxy $cdn"
    [ "$distinct" -ge "${MIN_ADDRESSES:-10}" ] && [ "$top" -le "${MAX_TOP:-90}" ] && [ $((cdn * 10)) -le "$all" ] || stop "the visitors do not show their own addresses: not opened. Send this screen"
    install -m 600 "$f" "$W/env.before-bio"; n=; [ -z "$(tail -c1 "$f")" ] || n=$'\n'; printf '%sBIO_OPEN=true\n' "$n" >> "$f"
    if opened "$f" && cmp -s <(head -c "$(stat -c %s "$W/env.before-bio")" "$f") "$W/env.before-bio" && sleep 2 && well; then echo "OPEN for every shop, those of today and those to come. Nobody's page is published: each does it himself"; echo "to close it at once: bash $0 close"; else close_; stop "it was closed again"; fi ;;
  close) close_; well && echo "the site answers" || stop "look at the site" ;;
  back) close_; if has; then bash "$L" back || exit 1
      # صلاحيّتا الصفحة في قوائم الموظّفين المحفوظة: الحزمةُ السابقةُ لا تعرفهما وتردّ حفظَ بيانات الموظّف بهما. تُرفعان، ويُكتب أصحابُهما
      n=$(date -u +%Y%m%d%H%M%S); q() { runuser -u postgres -- psql -X -At -d "${DB_NAME:-abaad}" -v ON_ERROR_STOP=1 -c "$1"; }
      q "select id, permissions from users where permissions::jsonb ?| array['bio', 'bio.configure']" > "$W/bio-permissions.$n" && q "update users set permissions = (select coalesce(json_agg(k order by i), '[]'::json) from jsonb_array_elements_text(permissions::jsonb) with ordinality x(k, i) where k not in ('bio', 'bio.configure')) where jsonb_typeof(permissions::jsonb) = 'array' and permissions::jsonb ?| array['bio', 'bio.configure']" || stop "the package before serves; the lists of permissions were not cleaned. Send this screen"
      echo "lists of permissions that named the page: $(wc -l < "$W/bio-permissions.$n") (as they were: $W/bio-permissions.$n)"; else echo "the package that serves does not have it"; fi; [ "$(site /login)" = 200 ] || stop "look at the site"; bash "$L" show ;;
  show) bash "$L" show; has && echo "bio:       in the package, $(opened "$(envf)" && echo OPEN || echo closed)" || echo "bio:       not in the package" ;;
  *) sed -n '3,7p' "$0"; exit 1 ;;
esac
