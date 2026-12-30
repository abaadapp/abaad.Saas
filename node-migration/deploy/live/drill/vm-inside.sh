#!/bin/bash
# داخلَ الآلة الافتراضيّة وحدها (vm.sh): خطوةٌ في كلّ نداء.   sudo bash vm-inside.sh <خطوة> [رقم]
set -uo pipefail
[ -f /etc/abaad-drill-vm ] && [ "$(id -u)" = 0 ] || { echo "only inside the drill's virtual machine"; exit 1; }
R=/home/drill/repo; W=/tmp/drill; H=/opt/abaad; A=/var/www/abaad; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; L=/usr/local/lib/abaad-node; LIVE="bash $L/live.sh"; export GITHUB_ACTIONS=true LISTEN=443; mkdir -p $W; cd /
S() { runuser -u postgres -- psql -X -At -d abaad -c "$1"; }
fresh() { touch /var/backups/abaad/abaad-drill.dump.cms; }
avail() { awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo; }
. "$HERE/lib.sh"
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
  now) date +%s%3N ;;
  cutover) fresh; $LIVE cutover-check && $LIVE cutover ;;
  # الحزمةُ تُبنى قبل ضبط الذاكرة: بناؤها عملُ GitHub لا الخادم
  prepare) make "$2" "echo $2 > app/public/$2.txt"; echo "SHA=$SHA PK=$PK" > $W/ready-pack; [ -s "$PK" ] ;;
  install) . $W/ready-pack; door; r=$?; grep -E '^STOP|memory available|INSTALLED' $W/door; tail -4 $W/door; [ $r = 0 ] && [ "$(cur)" = "$SHA" ] ;;
  refused) . $W/ready-pack; b=$(cur); door && { grep 'memory available' $W/door; echo 'it was let in'; exit 1; }; grep -m1 '^STOP  memory available' $W/door || { tail -5 $W/door; exit 1; }; [ "$(grep -c '^STOP' $W/door)" = 1 ] && [ "$(cur)" = "$b" ] ;;
  back) b=$(cur); $LIVE back > $W/back; r=$?; tail -2 $W/back; [ $r = 0 ] && grep -q 'BACK-OK' $W/back && [ "$(cur)" != "$b" ] ;;
  one) for _ in $(seq "${2:-1}"); do $LIVE show > $W/show; grep -q '^ONE OWNER FOR EACH: yes' $W/show && exit 0; sleep 1; done; cat $W/show; exit 1 ;;
  worker) systemctl is-active abaad-worker; exit 0 ;;
  guard) journalctl -u abaad-watch -o cat --no-pager | grep -E 'GUARD|WATCH:' | tail -8 ;;
  orders) S "select number from orders where business_id = 1 and branch_id = 1 order by id desc limit 1" ;;
  sizes) for u in abaad-node abaad-node-background abaad-web@3333 abaad-web@3334 abaad-worker postgresql@16-main nginx php8.4-fpm; do systemctl is-active -q $u && echo "$u $(($(systemctl show -p MemoryCurrent --value $u) / 1048576))MB now, $(($(systemctl show -p MemoryPeak --value $u) / 1048576))MB at most"; done; free -m | sed -n 2,3p ;;
  phpoff) echo "available with PHP: $(avail) MB"; systemctl disable --now php8.4-fpm 2> /dev/null; sleep 2; echo "available without PHP: $(avail) MB" ;;
  boot) echo "started: $(systemd-analyze 2> /dev/null | head -1)"; journalctl -b -k --no-pager | grep -ciE 'out of memory|oom-kill' ;;
  logs) tail -40 /var/log/abaad-live.log; cat $W/door 2> /dev/null | tail -30; journalctl -b -u 'abaad-*' --no-pager -o short-iso | grep -v '"event":"\(job\|schedule\)"' | tail -60; journalctl -k --no-pager | grep -iE 'oom|killed' | tail -20 ;;
  *) exit 2 ;;
esac
