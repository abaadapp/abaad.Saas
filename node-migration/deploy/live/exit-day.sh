#!/bin/bash
# يومُ خروج PHP: فحصُ الجاهزية، ثمّ الخطوتان بـphp-exit.sh، ثمّ المراقبة. بيد المالك. أعدادٌ وأحوالٌ وحدها: لا اسمَ ولا مبلغ.
#   bash exit-day.sh ready          قراءةٌ وحدها: Node والجدولُ والرجوعُ والنسخُ منذ التحويل
#   bash exit-day.sh go [دقائق]     يمنع النشر، ونسخةٌ تُفكّ وتُطابَق، ثمّ code ثمّ packages، ثمّ يراقب (10 دقائق)، ثمّ يسمح بالنشر
#   bash exit-day.sh watch [دقائق]  المراقبةُ وحدها، قراءة
# كلُّ خطوةٍ تفحص قبلها وتعيد ما كان إن سقطت (php-exit.sh). ولا خطوةَ بعد خطوةٍ لم تنجح.
# وما سقط في الحزم أو في المراقبة بعدها يعيد الكلَّ وحدَه: الحزمَ ثمّ الكود، ويبقى PHP متوقّفًا.
set -uo pipefail
umask 077; export LC_ALL=C; cd /; unset HELD
H=/opt/abaad; T=/root/abaad-tools; X="${EXIT_TOOL:-$T/php-exit.sh}"; K=/root/abaad-php-exit; LIVE=/usr/local/lib/abaad-node/live.sh; A=/var/www/abaad; HOST=app.abaadapp.om; PAUSE=/etc/abaad/node-deploy-paused; ACCESS="${ACCESS_LOG:-/var/log/nginx/access.log}"; bad=0
[ "$(id -u)" = 0 ] || { echo "root only"; exit 1; }
ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }; stop() { echo "STOP  $*"; exit 1; }
q() { PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=20000' runuser -u postgres -- psql -X -At -d "${DB_NAME:-abaad}" -v ON_ERROR_STOP=1 -c "$1"; }
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
avail() { awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo; }
# سجلُّ الجدول منذ لحظة: كم موعدًا جرى، وكم أمرًا، وما سقط، وما جرى مرّتين
schedule() { journalctl -u abaad-worker --since "$1" -o cat --no-pager 2> /dev/null | python3 -c '
import json, sys, collections
ran, wrong, c = 0, [], collections.Counter()
for l in sys.stdin:
    try: e = json.loads(l[l.index("{"):])
    except Exception: continue
    if e.get("event") != "schedule": continue
    if e.get("result") == "ran": ran += 1; c[(e.get("due"), e.get("command"))] += 1
    if e.get("result") == "error" or e.get("exit") not in (None, 0): wrong.append("%s %s" % (e.get("due"), e.get("command")))
twice = ["%s %s" % k for k, n in c.items() if n > 1]
print(ran, len({k[1] for k in c}), len(wrong), len(twice)); [print("      failed:", w) for w in wrong[-8:]]; [print("      twice:", w) for w in twice[-8:]]'; }

ready() {
  local s r n k c w t; echo "== $(date -u '+%F %T') UTC, nothing is changed by this"; s=$(bash "$LIVE" show); echo "$s"; [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$s")" = 2 ]; ck $? "Node owns the screens, the queue and the schedule"
  [ -z "$(ps -eo comm= | grep '^php')" ]; ck $? "PHP does not run"; for n in php8.4-fpm.service php8.3-fpm.service phpsessionclean.timer; do ! systemctl is-enabled --quiet "$n" 2> /dev/null; ck $? "$n does not start with the machine"; done
  r=$(schedule "$(date -d "@$(stat -c %Y "$H/keep/cron.path" 2> /dev/null || date -d '-24 hours' +%s)" '+%F %T')"); echo "since the cutover: $(head -1 <<< "$r" | awk '{print $1" runs of "$2" tasks, "$3" failed, "$4" twice"}')"; sed 1d <<< "$r"; read -r n k c w <<< "$(head -1 <<< "$r")"; [ "$n" -gt 0 ] && [ "$c" = 0 ] && [ "$w" = 0 ]; ck $? "the schedule of Node ran, nothing failed, nothing ran twice"
  # ما ينتظر أكثر من عشر دقائق ولم يُؤخذ
  n=$(q "select count(*) from jobs where reserved_at is null and available_at < extract(epoch from now()) - 600"); [ "$n" = 0 ]; ck $? "no job waits longer than ten minutes ($n)"; echo "jobs that failed in the last day: $(q "select count(*) from failed_jobs where failed_at > (now() at time zone 'UTC') - interval '1 day'")"
  # رجوعٌ لا يحتاج PHP: الحزمةُ السابقة كاملةٌ على القرص
  t=$(readlink -f "$H/previous" 2> /dev/null); [ -n "$t" ] && [ -d "$t" ] && (cd "$t" && nice -n 19 sha256sum -c --quiet SHA256SUMS > /dev/null 2>&1); ck $? "the way back without PHP: the package before is whole ($(basename "${t:-none}"))"
  if [ ! -e "$K" ] && [ ! -e "$A/artisan" ]; then echo "PHP and Laravel were deleted for good (php-final.sh)"; else [ -s "$K/SUMS" ] && (cd "$K" && sha256sum -c --quiet SUMS > /dev/null 2>&1); ck $? "the way back of PHP: $(wc -l < "$K/list" 2> /dev/null) packages are kept, and whole"; fi
  abaad-backup verify latest --decrypt > /dev/null 2>&1; ck $? "the newest backup opens, and matches its manifest"; [ ! -e "$PAUSE" ] && echo "deploys: allowed" || echo "deploys: paused already"
  n=$(avail); [ "$n" -ge 250 ]; ck $? "memory available: $n MB (250 needed)"; s=$(bash /usr/local/sbin/abaad-node-deploy readings 2>&1); grep -E '^(LOOK|REFUSED)' <<< "$s"; grep -qx READINGS-OK <<< "$s"; ck $? "the readings, and the books"
  [ $bad = 0 ] && echo "READY-OK" || echo "NOT-READY"; return $bad; }

units() { local u; for u in $(systemctl list-units --type=service --state=running --no-legend --plain 'abaad-web@*' abaad-worker.service abaad-watch.service nginx.service 'postgresql@*' cron.service | awk '{print $1}'); do echo "$u $(systemctl show -p MainPID --value "$u")"; done | sort; }
watch() {
  local mins=${1:-10} o f l t0 end m min=99999 top=0 c wrong=0 row=0 n=0 was r now x; o=$(q 'select coalesce(max(id), 0) from orders'); f=$(q 'select coalesce(max(id), 0) from failed_jobs'); l=$(wc -l < "$ACCESS"); t0=$(date '+%F %T'); was=$(units); end=$(($(date +%s) + mins * 60)); echo "── watching for $mins minutes, from $(date -u +%T) UTC"
  while [ "$(date +%s)" -lt "$end" ]; do
    c="$(site /health) $(site /login) $(site /admin/orders)"; m=$(avail); [ "$m" -lt "$min" ] && min=$m; read -r x _ < /proc/loadavg; top=$(awk -v a="$top" -v b="$x" 'BEGIN{print (b>a)?b:a}'); n=$((n + 1)); [ "$c" = '200 200 302' ] && row=0 || { wrong=$((wrong + 1)); row=$((row + 1)); echo "      $(date -u +%T) the site answered: $c"; [ $row -lt 3 ] || { echo "      three times in a row: the watch ends here"; break; }; }
    [ $((n % 6)) != 1 ] || echo "      $(date -u +%T)  $m MB available, load $x, new orders $(q "select count(*) from orders where id > $o")"; sleep 10; done
  now=$(units); [ $wrong = 0 ]; ck $? "the site answered every time ($n times)"; [ "$was" = "$now" ]; ck $? "nothing was started again"; r=$(tail -n "+$((l + 1))" "$ACCESS" 2> /dev/null | awk '$9 ~ /^5[0-9][0-9]$/{n++} END{print n + 0, NR}'); [ "${r% *}" = 0 ]; ck $? "no request of anyone failed (${r% *} of ${r#* })"
  [ "$(q "select count(*) from failed_jobs where id > $f")" = 0 ]; ck $? "no job failed"; r=$(schedule "$t0"); sed 1d <<< "$r"; [ "$(head -1 <<< "$r" | awk '{print ($1 > 0) && ($3 == 0) && ($4 == 0)}')" = 1 ]; ck $? "the schedule went on: $(head -1 <<< "$r" | awk '{print $1" runs, "$3" failed, "$4" twice"}')"
  # دفترُ ما بِيع أثناءها: متوازن
  [ "$(q "select count(*) from (select journal_entry_id from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.created_at > now() - interval '1 day' group by 1 having sum(debit) <> sum(credit)) x")" = 0 ]; ck $? "every entry of the books is balanced"; echo "new orders while it was watched: $(q "select count(*) from orders where id > $o")"
  [ "$min" -ge 150 ]; ck $? "memory: the least was $min MB (150 is the warning), and the highest load $top"; bash "$LIVE" show | grep -q '^ONE OWNER FOR EACH: yes'; ck $? "one owner for each"; [ $bad = 0 ] && echo "WATCH-OK" || echo "WATCH-LOOK"; return $bad; }

# الرجوعُ وحدَه. إن كان القفلُ بيد نسخةٍ أو تركيبٍ (99) يُنتظر حتى خمس دقائق
all_back() {
  local i r; echo "── $1: all of it goes back by itself"; for i in $(seq 30); do bash "$X" undo; r=$?; [ $r = 99 ] || break; sleep 10; done
  [ $r = 0 ] && echo "EXIT-RETURNED: PHP and Laravel are back in their places, at rest, and Node serves as before" || echo "EXIT-HELP: it did not go back whole. Send all of this, and do nothing else"; exit 3; }
go() {
  ready || stop "not every check passed. Nothing was changed"; [ ! -e "$PAUSE" ] || stop "deploys are paused by someone else. Nothing was changed"
  # بابُ GitHub يردّ كلَّ نشرٍ ما دام هذا الملفُّ هنا (entry.sh)
  mkdir -p "$(dirname "$PAUSE")" && echo "php-exit $(date -u '+%F %T')" > "$PAUSE"; trap 'rm -f "$PAUSE"; echo "deploys: allowed again"' EXIT; exec 7> /root/abaad-node-deploy/lock; flock -n 7 || stop "an install is running. Nothing was changed"; exec 7>&-; echo "deploys: paused"
  echo "── a backup, opened again and compared"; abaad-backup create | grep -E '^OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] && abaad-backup verify latest --decrypt | grep -E 'OK|FAIL'; [ "${PIPESTATUS[0]}" = 0 ] || stop "the backup. Nothing was changed"
  echo "── the code of Laravel goes to the kept folder"; bash "$X" code || stop "the code: see above. The packages were not touched"
  echo "── the packages of PHP"; bash "$X" packages || all_back "the packages: see above"
  watch "${1:-10}" || all_back "a line of the watch is not as it should be"
  echo "EXIT-OK: PHP and Laravel are out of what runs; both are kept in $K. The way back: bash $X undo"; }

case "${1:-}" in ready) ready; exit ;; watch) watch "${2:-10}"; exit ;; go) ;; *) sed -n '3,6p' "$0"; exit 1 ;; esac
[[ "${2:-10}" =~ ^[0-9]+$ ]] || stop "how many minutes?"
# النافذةُ إن انقطعت لا تقطع العمل. وهذا الاسمُ يخصّه: HELD اسمُ قفل php-exit.sh وlive.sh
if [ -z "${DAY_HELD:-}" ]; then trap '' HUP INT; V="$T/exit-day.$(date +%Y%m%d-%H%M%S)"; : > "$V"; DAY_HELD=1 setsid flock -n -o -E 99 /run/abaad-exit-day.lock bash "$(readlink -f "${BASH_SOURCE[0]}")" "$@" > "$V" 2>&1 < /dev/null & w=$!; tail -n +1 -f -s 0.3 --pid="$w" "$V" 2> /dev/null; wait "$w"; r=$?; [ $r != 99 ] || echo "STOP  it is running already"; exit $r; fi
go "${2:-10}"
