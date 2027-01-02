#!/bin/bash
# داخلَ الآلة الافتراضيّة وحدها (vm.sh): خطوةٌ في كلّ نداء.   sudo bash vm-inside.sh <خطوة> [رقم]
set -uo pipefail
[ -f /etc/abaad-drill-vm ] && [ "$(id -u)" = 0 ] || { echo "only inside the drill's virtual machine"; exit 1; }
R=/home/drill/repo; W=/tmp/drill; H=/opt/abaad; A=/var/www/abaad; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; L=/usr/local/lib/abaad-node; LIVE="bash $L/live.sh"; export GITHUB_ACTIONS=true LISTEN=443; mkdir -p $W; cd /
S() { runuser -u postgres -- psql -X -At -d abaad -c "$1"; }
fresh() { touch /var/backups/abaad/abaad-drill.dump.cms; }
avail() { awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo; }
. "$HERE/lib.sh"
fp() { openssl x509 -in "$1" -noout -fingerprint -sha256 | cut -d= -f2; }
case "$1" in
  ready) bash "$HERE/machine.sh" "$R" /home/drill/pack && bash "$R/node-migration/deploy/github/setup.sh" install "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGRyaWxsZHJpbGxkcmlsbGRyaWxsZHJpbGxkcmlsbGRyaWw drill" > $W/setup && letter && install -o drill -m 600 /tmp/job.json /home/drill/job.json && install -o drill -m 600 $A/.env /home/drill/env && packs ;;
  # ما بقي من ذاكرةٍ يُضبط على رقمٍ بعينه: ذاكرةٌ محجوزةٌ لا تُخلى (لا swap هنا)، تقوم مقامَ ما على الخادم وليس في الآلة. ولا يقتلها النظام: يُختبر أبعادُ لا هي
  # يُقرَّب المتاحُ من المطلوب ما أمكن
  leave) x=0; for _ in $(seq 3); do systemctl stop hog 2> /dev/null; sleep 1; w=$(avail); [ "$w" -ge "$2" ] || { [ "$2" -ge 252 ] && [ "$w" -ge 252 ] && { echo "available: $w MB with nothing held, tighter than asked ($2)"; exit 0; }; echo "NOT SET: $w MB are left with nothing held (asked $2)"; exit 1; }; n=$((w - $2 - x)); [ $n -gt 4 ] && systemd-run --quiet --collect --unit=hog -p OOMScoreAdjust=-1000 python3 -c "import time; x = bytearray(b'\\x01') * ($n * 1048576); time.sleep(1e6)"; sleep 2; a=9999; for _ in 1 2 3 4 5 6; do b=$(avail); [ "$b" -lt $a ] && a=$b; sleep 0.5; done; [ $a -ge "$2" ] && [ $a -le $(($2 + 15)) ] && { echo "available: $a MB at the least in 3 s (asked $2)"; exit 0; }; echo "      $w MB free, $n held: $a left"; x=$((x + $2 + 7 - a)); done; echo "NOT SET: $a MB (asked $2)"; exit 1 ;;
  # الضيقُ مرّةً واحدة: ما يُخلى بعده (العاملُ يرتاح) هو المختبَر، فلا يُملأ ثانيةً
  squeeze) systemctl stop hog 'hog-*' 2> /dev/null; sleep 1; for i in 1 2 3 4 5 6; do n=$(($(avail) - $2)); [ $n -gt 4 ] || break; [ $n -gt 24 ] && n=$((n - 9)); systemd-run --quiet --collect --unit=hog-$i -p OOMScoreAdjust=-1000 python3 -c "import time; x = bytearray(b'\\x01') * ($n * 1048576); time.sleep(1e6)"; sleep 2; done; echo "available: $(avail) MB (asked $2)" ;;
  free) systemctl stop hog 'hog-*' 2> /dev/null; sleep 1; echo "available: $(avail) MB" ;;
  watch) systemd-run --quiet --unit=meter bash -c 'while sleep 0.5; do echo "$(date +%s%3N) $(awk "/^MemAvailable/{print int(\$2/1024)}" /proc/meminfo) $(awk -F"[= ]" "/^full/{print \$3}" /proc/pressure/memory) $(awk "/^oom_kill /{print \$2}" /proc/vmstat)"; done >> /var/tmp/meter' ;;
  # أدنى ما بلغه المتاحُ منذ لحظة، وأعلى ضغط، وعددُ من قتلهم النظام
  low) awk -v s="$2" '$1>=s{n++; if(m==""||$2<m) m=$2; if($3>p) p=$3; k=$4} END{printf "lowest available %d MB, memory pressure %.1f%%, killed by the system %d (%d readings)\n", m, p, k, n}' /var/tmp/meter ;;
  # المتاحُ كلَّ عشر ثوانٍ منذ لحظة (أدناه)
  curve) awk -v s="$2" '$1>=s{i=int(($1-s)/10000); if(!(i in m)||$2<m[i]) m[i]=$2; if(i>k) k=i} END{printf "available, the least in each 10 s:"; for(i=0;i<=k;i++) printf " %s", m[i]; print " MB"}' /var/tmp/meter ;;
  # أطولُ ما بقي المتاحُ تحت 60 بلا انقطاعٍ منذ لحظة، بالثواني: الحارسُ يقرأ كلَّ خمسٍ ويعمل بعد قراءتين متتاليتين
  under) awk -v s="$2" '$1>=s{if($2<60){if(!b) b=$1; if($1-b>m) m=$1-b} else b=0} END{print int(m/1000)}' /var/tmp/meter ;;
  now) date +%s%3N ;;
  cutover) fresh; $LIVE cutover-check && $LIVE cutover ;;
  # الحزمةُ تُبنى قبل ضبط الذاكرة: بناؤها عملُ GitHub لا الخادم
  # الإقلاعُ يمحو ‎/tmp
  prepare) [ -d $q/.git ] || packs; make "$2" "echo $2 > app/public/$2.txt"; echo "SHA=$SHA PK=$PK" > $W/ready-pack; [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] && [ -s "$PK" ] ;;
  install) . $W/ready-pack; door; r=$?; grep -E '^STOP|memory available|INSTALLED' $W/door; tail -4 $W/door; [ $r = 0 ] && [ "$(cur)" = "$SHA" ] ;;
  refused) . $W/ready-pack; b=$(cur); door && { grep 'memory available' $W/door; echo 'it was let in'; exit 1; }; grep -m1 '^STOP  memory available' $W/door || { tail -5 $W/door; exit 1; }; [ "$(grep -c '^STOP' $W/door)" = 1 ] && [ "$(cur)" = "$b" ] ;;
  touched) l=/var/tmp/touched; : > $l; (while [ -e $l ]; do flock -n $l true; sleep 0.01; done) > /dev/null 2>&1 & x=0; y=0; for _ in $(seq 200); do flock -n -E 99 $l true || x=$((x + 1)); flock -w 3 -E 99 $l true || y=$((y + 1)); done; rm -f $l; echo "      beside one who only touches the lock, refused of 200: at once $x, after waiting $y"; [ $y = 0 ] ;;
  busy) b=$(cur); flock /run/abaad-live.lock sleep 8 > /dev/null 2>&1 & sleep 0.3; $LIVE back > $W/busy; r=$?; tail -1 $W/busy; wait; [ $r = 99 ] && grep -q 'another one is running' $W/busy && [ "$(cur)" = "$b" ] ;;
  back) b=$(cur); [ "${2:-}" != touched ] || { flock /run/abaad-live.lock sleep 1 > /dev/null 2>&1 & sleep 0.3; }; $LIVE back > $W/back; r=$?; tail -2 $W/back; [ $r = 0 ] && grep -q 'BACK-OK' $W/back && [ "$(cur)" != "$b" ] ;;
  one) for _ in $(seq "${2:-1}"); do $LIVE show > $W/show; grep -q '^ONE OWNER FOR EACH: yes' $W/show && exit 0; sleep 1; done; cat $W/show; exit 1 ;;
  worker) systemctl is-active abaad-worker; exit 0 ;;
  guard) journalctl -u abaad-watch -o cat --no-pager | grep -E 'GUARD|WATCH:' | tail -8 ;;
  orders) S "select number from orders where business_id = 1 and branch_id = 1 order by id desc limit 1" ;;
  sizes) for u in abaad-node abaad-node-background abaad-web@3333 abaad-web@3334 abaad-worker postgresql@16-main nginx php8.4-fpm; do systemctl is-active -q $u && echo "$u $(($(systemctl show -p MemoryCurrent --value $u) / 1048576))MB now, $(($(systemctl show -p MemoryPeak --value $u) / 1048576))MB at most"; done; free -m | sed -n 2,3p ;;
  phpoff) echo "available with PHP: $(avail) MB"; systemctl disable --now php8.4-fpm 2> /dev/null; sleep 2; echo "available without PHP: $(avail) MB" ;;
  boot) echo "started: $(systemd-analyze 2> /dev/null | head -1)"; journalctl -b -k --no-pager | grep -ciE 'out of memory|oom-kill' ;;
  # ── turn.sh: أوّلُ الشهر، والاستعادةُ، وPHP ليس هنا ──
  nophp) systemctl disable --now php8.4-fpm 2> /dev/null; mapfile -t PK < <(dpkg-query -W -f='${Package}\n' 'php*' 2> /dev/null); DEBIAN_FRONTEND=noninteractive apt-get purge -y -qq "${PK[@]}" > $W/purge 2>&1; mkdir -p /root/laravel-code; for x in "$A"/* "$A"/.[a-z]*; do case "${x##*/}" in .env | storage | public) ;; *) mv "$x" /root/laravel-code/ ;; esac; done; rm -f "$A/public/index.php"; for x in $(compgen -c | grep -E '^(php|composer)' | sort -u); do p=$(command -v "$x") && echo "left by the packages, removed: $p" && rm -f -- "${p:?}"; done; hash -r
    tail -2 $W/purge | cut -c1-200; echo "commands: $(compgen -c | grep -E '^(php|composer)' | sort -u | tr '\n' ' ')processes: $(pgrep -a php | tr '\n' ' ')packages: $(dpkg-query -W -f='${db:Status-Abbrev}${Package} ' 'php*' 2> /dev/null | grep -o 'ii *php[^ ]*' | tr '\n' ' ')"; ls -A "$A" | tr '\n' ' '
    [ -z "$(compgen -c | grep -E '^(php|composer)')" ] && ! pgrep php > /dev/null && ! dpkg-query -W -f='${db:Status-Abbrev}\n' 'php*' 2> /dev/null | grep -q '^ii' && [ ! -e "$A/artisan" ] && [ ! -e "$A/vendor" ] ;;
  # أداةُ النسخ الحقيقيّة وموعدُها الحقيقيّ، بشهادتين مصطنعتين: بصمةُ المالك وحدَها تُبدَّل
  tools) K=/root/.abaad-backup; mkdir -p -m 700 $K; for k in backup server; do openssl req -x509 -newkey rsa:2048 -nodes -keyout $K/$k-key.pem -out $K/$k-cert.pem -days 3650 -subj /CN=drill-$k 2> /dev/null; done; rm -f $K/backup-key.pem; chmod 400 $K/server-key.pem; fp $K/server-cert.pem > $K/server-cert.fp
    for f in abaad-backup abaad-backup.sh abaad-backup-daily.sh; do install -m 755 "$R/ops/backup/$f" /usr/local/sbin/ || exit 1; done; sed -i "s#^EXPECT_FP=.*#EXPECT_FP=\"$(fp $K/backup-cert.pem)\"#" /usr/local/sbin/abaad-backup.sh; printf 'DB=abaad\nAPP_USER=abaad\n' > /etc/abaad-backup.conf; chmod 600 /etc/abaad-backup.conf; rm -f /var/backups/abaad/abaad-drill.dump.cms; install -m 644 "$R/ops/backup/abaad-backup.cron" /etc/cron.d/abaad-backup ;;
  # متجرٌ ينتهي اشتراكُه في آخر الشهر، وآخرُ في يومه الأوّل، وموظّفٌ له راتب
  seed) S "update businesses set ends_at = '$2' where id = 2; update businesses set ends_at = '$3' where id = 5; update users set basic_salary = 300 where email = 'accountant_a@poc.test'; delete from expenses where payroll_key is not null" ;;
  # ساعةُ الآلة وحدها، إلى الأمام: 2 = ثوانٍ منذ 1970
  clock) timedatectl set-ntp false; [ "$2" -gt "$(date +%s)" ] || { echo "the clock would go back"; exit 1; }; date -s "@$2" > /dev/null; TZ=Asia/Muscat date '+      in Muscat it is %F %T' ;;
  epoch) date +%s ;;
  # ما جرى من الجدول منذ 2: موعدٌ وأمرٌ ونتيجة
  ran) journalctl -u abaad-worker --since "@$2" -o cat --no-pager | grep '"event":"schedule"' | python3 -c '
import json, sys
for l in sys.stdin:
    e = json.loads(l[l.index("{"):]); print("\t".join(str(e.get(k, "")) for k in ("due", "command", "result", "exit")), (e.get("error") or e.get("last") or "").replace("\t", " ")[:160], sep="\t")' ;;
  sql) S "$2" ;;
  rows) S "select string_agg(format('select %L t, count(*) n from %I', tablename, tablename), ' union all ' order by tablename) from pg_tables where schemaname = 'public' and tablename !~ '^(cache|cache_locks|sessions|jobs|failed_jobs|activity_logs|notification_states|migrations)$'" | runuser -u postgres -- psql -X -At -d abaad | sort > "$W/rows.$2"; wc -l < "$W/rows.$2" ;;
  samerows) diff "$W/rows.$2" "$W/rows.$3" > $W/rows.diff; r=$?; echo "$(wc -l < "$W/rows.$3") tables compared, $(grep -c '^>' $W/rows.diff) differ"; head -8 $W/rows.diff; [ $r = 0 ] && [ "$(wc -l < "$W/rows.$3")" -gt 100 ] ;;
  tool) shift; rm -f /var/backups/abaad/abaad-drill.dump.cms; abaad-backup "$@" > $W/tool 2>&1; r=$?; tail -4 $W/tool | cut -c1-240; [ $r = 0 ] ;;
  # أمرٌ يسأل المالكَ أن يكتب بيده: 2 = ما يكتبه، 3 = الأمر، 4 = ما يجب أن يقوله
  typed) { sleep 3; echo "$2"; sleep 1; } | script -qec "abaad-backup $3" /dev/null > $W/typed 2>&1; grep -aE "FAIL|WARNING|$4" $W/typed | cut -c1-260; grep -aqE "$4" $W/typed && ! grep -aq FAIL $W/typed || { tail -20 $W/typed | cut -c1-260; exit 1; } ;;
  stamp) ls /var/backups/abaad/abaad-*.dump.cms | tail -1 | sed 's/.*abaad-\(.*\)\.dump.cms/\1/' ;;
  daily) cat /var/log/abaad-backup.status; [ "$(stat -c %Y /var/log/abaad-backup.status)" -ge "$2" ] && grep -q '^OK ' /var/log/abaad-backup.status ;;
  # ── exit.sh: السكربتُ الذي يشغّله المالك (php-exit.sh) هو نفسُه، بلا نسخةٍ للتمرين ──
  aswas) printf '#!/usr/bin/env php\n<?php echo "composer\n";\n' > /usr/local/bin/composer; chmod 755 /usr/local/bin/composer; systemctl disable --now php8.4-fpm php8.3-fpm phpsessionclean.timer 2> /dev/null; install -d -o www-data -g www-data $A/storage/app/public/products; printf 'RIFF\x1a\0\0\0WEBPVP8L\x0d\0\0\0\x2f\0\0\0\x10\x07\x10\x11\x11\x88\x88\xfe\x07\0' > $A/storage/app/public/products/one.webp; chmod 644 $A/storage/app/public/products/one.webp; ! pgrep php ;;
  exit) rm -f /var/backups/abaad/abaad-drill.dump.cms; bash "$HERE/../php-exit.sh" "$2" ;;
  # ما يُنتظر أن يُردّ: يخرج بخطأ، ويقول 3، ولا يتبدّل شيء
  refuse) rm -f /var/backups/abaad/abaad-drill.dump.cms; bash "$HERE/../php-exit.sh" "$2" > $W/refuse 2>&1; r=$?; grep -E '^STOP' $W/refuse | cut -c1-200; [ $r != 0 ] && grep -qE "^STOP  .*$3" $W/refuse && grep -q '^STOP  nothing was changed' $W/refuse ;;
  # الموقعُ لا يجيب بعد أن يُؤخذ 3: تعود الخطوةُ وحدها
  broken) mkdir -p /tmp/shim; printf '#!/bin/sh\n[ -e %s ] || { echo 500; exit 0; }\nexec /usr/bin/curl "$@"\n' "$3" > /tmp/shim/curl; chmod 755 /tmp/shim/curl; PATH="/tmp/shim:$PATH" bash "$HERE/../php-exit.sh" "$2" > $W/broken 2>&1; r=$?; grep -E '^(STOP|not as|[A-Z]+-BACK)' $W/broken | cut -c1-200; [ $r != 0 ] && grep -q -- '-BACK$' $W/broken || { tail -20 $W/broken; exit 1; } ;;
  # حزمةٌ لغيرنا تحتاج PHP
  other) t=$(mktemp -d); mkdir $t/DEBIAN; printf 'Package: drill-needs-php\nVersion: 1\nArchitecture: all\nMaintainer: drill <d@d.test>\nDepends: php8.4-cli\nDescription: x\n' > $t/DEBIAN/control; dpkg-deb --build $t /tmp/other.deb > /dev/null && dpkg -i /tmp/other.deb > /dev/null ;;
  otherout) dpkg -P drill-needs-php > /dev/null ;;
  # كلُّ ما قد يتبدّل: الحزمُ وإصداراتُها، وملفّاتُ PHP وLaravel وإعدادُهما ببصماتها وأصحابها وأوضاعها
  snap) { dpkg-query -W -f='${db:Status-Abbrev} ${Package} ${Version}\n' 'php*' | grep '^ii'; apt-mark showmanual | grep '^php'; update-alternatives --get-selections | grep -E 'php|phar'; find $A -path $A/storage -prune -o -printf '%p %M %u %g %l\n'; find $A -path $A/storage -prune -o -type f -print0 | xargs -0 sha256sum; for p in $(dpkg-query -W -f='${Package}\n' 'php*'); do dpkg -L $p 2> /dev/null; done | sort -u | while read -r f; do [ -f "$f" ] && sha256sum "$f"; done; find /etc/php /var/lib/php /etc/systemd/system /etc/cron.d /etc/sudoers.d /etc/nginx -printf '%p %M %u %g %l\n'; find /etc/php /etc/systemd/system /etc/cron.d /etc/sudoers.d /etc/nginx -type f ! -name abaad-node-upstream.conf -exec sha256sum {} +; command -v composer; } 2> /dev/null | sort > /var/tmp/snap.$2; wc -l < /var/tmp/snap.$2; [ "$(wc -l < /var/tmp/snap.$2)" -gt 5000 ] ;;
  samesnap) diff /var/tmp/snap.$2 /var/tmp/snap.$3 > /var/tmp/snap.diff; r=$?; head -12 /var/tmp/snap.diff | cut -c1-200; [ $r = 0 ] ;;
  # حدُّ الأداة لا يُمسّ: يُنتظر حتى يهدأ الجهاز
  calm) for _ in $(seq 90); do awk '{exit !($1 < 0.55)}' /proc/loadavg && break; sleep 5; done; cut -d' ' -f1 /proc/loadavg; awk '{exit !($1 < 0.55)}' /proc/loadavg ;;
  # الأمرُ الذي يلصقه المالك (exit-day.sh)، والأداتان حيث يضعهما
  day) shift; install -d -m 700 /root/abaad-tools; install -m 600 "$HERE/../php-exit.sh" "$HERE/../exit-day.sh" /root/abaad-tools/; rm -f /var/backups/abaad/abaad-drill.dump.cms; bash /root/abaad-tools/exit-day.sh "$@" ;;
  # الأمرُ نفسُه، والموقعُ لا يجيب السكربتَ 2 وحدَه بعد حذف PHP: يعود الكلُّ بلا يدٍ. وما رُدّ للذاكرة قبل أن يبدأ يُعاد
  sick) mkdir -p /tmp/shim; printf '#!/bin/bash\n[ -e /usr/bin/php8.4 ] || ! grep -qzF %s "/proc/$PPID/cmdline" || { echo 500; exit 0; }\nexec /usr/bin/curl "$@"\n' "$2" > /tmp/shim/curl; chmod 755 /tmp/shim/curl; install -m 600 "$HERE/../php-exit.sh" "$HERE/../exit-day.sh" /root/abaad-tools/
    for _ in 1 2 3 4 5 6; do PATH="/tmp/shim:$PATH" bash /root/abaad-tools/exit-day.sh go 1 > $W/sick 2>&1; r=$?; [ "$(grep -c '^STOP' $W/sick)" = 2 ] && grep -q '^STOP  memory available' $W/sick && grep -q '^STOP  not every check passed' $W/sick || break; sleep 15; done; sed -n '/the packages of PHP/,$p' $W/sick | grep -vE '^OK' | cut -c1-200
    [ $r = 3 ] && grep -qF "$3" $W/sick && grep -q '^PACKAGES-BACK' $W/sick && grep -q '^CODE-BACK' $W/sick && grep -q '^UNDO-OK' $W/sick && grep -q '^EXIT-RETURNED' $W/sick && ! grep -q '^EXIT-OK' $W/sick && [ ! -e /etc/abaad/node-deploy-paused ] && ! pgrep php-fpm || { tail -40 $W/sick; exit 1; } ;;
  # ── php-final.sh: ما يُفسَد في المجلّد المحفوظ أو حوله، ثمّ يُعاد ──
  kept) K=/root/abaad-php-exit; f=$K/code$A/app/Models/User.php
    case "$2" in
      git) d=$K/code$A; git init -q -b main $d && git -C $d -c user.name=d -c user.email=d@d.test commit -q --allow-empty -m one && git -C $d update-ref refs/remotes/origin/main HEAD; git config --global --add safe.directory '*'; git -C $d fetch -q --update-shallow $R HEAD:refs/tags/old-and-pushed && git -C $d rev-parse old-and-pushed; r=$?; chown -R www-data: $d/.git; exit $r ;;
      unpushed) git -c safe.directory='*' -c user.name=d -c user.email=d@d.test -C $K/code$A commit -q --allow-empty -m two ;;
      pushed) git -c safe.directory='*' -C $K/code$A update-ref refs/remotes/origin/main HEAD ;;
      change) cp -p $f /var/tmp/one; echo x >> $f ;; unchange) cp -p /var/tmp/one $f ;;
      add) echo x > $K/code$A/app/only-here.php ;; unadd) rm $K/code$A/app/only-here.php ;;
      name) echo "0 0 1 1 * root ls $K" > /etc/cron.d/drill-names ;; unname) rm /etc/cron.d/drill-names ;;
      hold) touch /var/tmp/held; nohup flock /root/abaad-node-deploy/lock bash -c 'touch /var/tmp/has-it; while [ -e /var/tmp/held ]; do sleep 0.5; done' > /dev/null 2>&1 & for _ in $(seq 40); do [ -e /var/tmp/has-it ] && exit 0; sleep 0.5; done; exit 1 ;;
      unhold) rm -f /var/tmp/held /var/tmp/has-it; flock -w 20 /root/abaad-node-deploy/lock true ;;
      sum) [ -d $K ] && find $K -printf '%p %M %u %s %l\n' | sort | sha256sum ;;
      gone) [ ! -e $K ] && [ "$(ls -A $A | sort | tr '\n' ' ')" = '.env public storage ' ] ;; esac ;;
  paused) mkdir -p /etc/abaad; case "$2" in on) touch /etc/abaad/node-deploy-paused ;; off) rm /etc/abaad/node-deploy-paused ;; is) [ -e /etc/abaad/node-deploy-paused ] ;; esac ;;
  gone) echo "commands: $(compgen -c | grep -E '^php|^composer' | sort -u | tr '\n' ' ')"; ls -A $A | tr '\n' ' '; echo; [ -z "$(dpkg-query -W -f='${db:Status-Abbrev}\n' 'php*' 2> /dev/null | grep '^ii')" ] && [ ! -e /usr/bin/php ] && [ ! -e /etc/php ] && [ ! -e /usr/local/bin/composer ] && ! pgrep php && [ "$(ls -A $A | sort | tr '\n' ' ')" = '.env public storage ' ] && [ ! -e $A/public/index.php ] && { ! dpkg-query -W bpfcc-tools > /dev/null 2>&1 || [ -e /usr/sbin/phpcalls-bpfcc ]; } ;;
  image) [ "$(curl -sk -o /dev/null -w '%{http_code} %{content_type}' --resolve app.abaadapp.om:443:127.0.0.1 https://app.abaadapp.om/storage/products/one.webp)" = '200 image/webp' ] ;;
  # الرجوعُ الأقدم بعد عودة PHP: الطريقةُ القديمة وفيها جدولُ Laravel، ثمّ Laravel يخدم وحده
  phpon) systemctl enable --now php8.4-fpm phpsessionclean.timer 2> /dev/null; systemctl is-active php8.4-fpm; php -v | head -1; (cd $A && runuser -u www-data -- php artisan --version) ;;
  uncut) $LIVE uncut > $W/uncut 2>&1; tail -6 $W/uncut; grep -q '^UNCUT-OK' $W/uncut && bash /opt/abaad-node/full.sh show | grep -q 'ONE OWNER FOR EACH: yes' && (cd $A && runuser -u www-data -- php artisan schedule:run | tail -3 | cut -c1-200) ;;
  laravel) bash /opt/abaad-node/full.sh back > $W/lar 2>&1; tail -6 $W/lar | cut -c1-240; c=$(curl -sk -D $W/h -o /dev/null -w '%{http_code}' --resolve app.abaadapp.om:443:127.0.0.1 https://app.abaadapp.om/login); echo "login: $c, by $(pgrep -c php-fpm) processes of PHP"; [ "$c" = 200 ] && grep -q 'app-laravel' <<< "$(readlink /etc/nginx/abaad/app-backend.conf)" ;;
  logs) tail -40 /var/log/abaad-live.log; cat $W/door 2> /dev/null | tail -30; journalctl -b -u 'abaad-*' --no-pager -o short-iso | grep -v '"event":"\(job\|schedule\)"' | tail -60; journalctl -k --no-pager | grep -iE 'oom|killed' | tail -20 ;;
  *) exit 2 ;;
esac
