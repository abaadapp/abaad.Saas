#!/bin/bash
# داخلَ الآلة الافتراضيّة وحدها (vm.sh): خطوةٌ في كلّ نداء.   sudo bash vm-inside.sh <خطوة> [رقم]
set -uo pipefail
[ -f /etc/abaad-drill-vm ] && [ "$(id -u)" = 0 ] || { echo "only inside the drill's virtual machine"; exit 1; }
R=/home/drill/repo; W=/tmp/drill; H=/opt/abaad; A=/var/www/abaad; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; L=/usr/local/lib/abaad-node; LIVE="bash $L/live.sh"; export GITHUB_ACTIONS=true; mkdir -p $W; cd /
S() { runuser -u postgres -- psql -X -At -d abaad -c "$1"; }
fresh() { touch /var/backups/abaad/abaad-drill.dump.cms; }
avail() { awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo; }
. "$HERE/lib.sh"
case "$1" in
  ready) bash "$HERE/machine.sh" "$R" /home/drill/pack && bash "$R/node-migration/deploy/github/setup.sh" install "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGRyaWxsZHJpbGxkcmlsbGRyaWxsZHJpbGxkcmlsbGRyaWw drill" > $W/setup && letter && install -o drill -m 600 /tmp/job.json /home/drill/job.json && install -o drill -m 600 $A/.env /home/drill/env && packs ;;
  # ما بقي من ذاكرةٍ يُضبط على رقمٍ بعينه: ذاكرةٌ محجوزةٌ لا تُخلى (لا swap هنا)، تقوم مقامَ ما على الخادم وليس في الآلة. ولا يقتلها النظام: يُختبر أبعادُ لا هي
  leave) systemctl stop hog 2> /dev/null; systemctl reset-failed hog 2> /dev/null; sleep 1; n=$(($(avail) - $2 - 9)); [ $n -gt 0 ] || { echo "available: $(avail) MB, less than $2 already"; exit 0; }
    systemd-run --quiet --unit=hog -p OOMScoreAdjust=-1000 python3 -c "import time; x = bytearray(b'\\x01') * ($n * 1048576); time.sleep(1e6)"; sleep 3; echo "available: $(avail) MB (asked $2)" ;;
  free) systemctl stop hog 2> /dev/null; sleep 1; echo "available: $(avail) MB" ;;
  watch) systemd-run --quiet --unit=meter bash -c 'while sleep 0.5; do echo "$(date +%s%3N) $(awk "/^MemAvailable/{print int(\$2/1024)}" /proc/meminfo) $(awk -F"[= ]" "/^full/{print \$3}" /proc/pressure/memory) $(awk "/^oom_kill /{print \$2}" /proc/vmstat)"; done >> /var/tmp/meter' ;;
  # أدنى ما بلغه المتاحُ منذ لحظة، وأعلى ضغط، وعددُ من قتلهم النظام
  low) awk -v s="$2" '$1>=s{n++; if(m==""||$2<m) m=$2; if($3>p) p=$3; k=$4} END{printf "lowest available %d MB, memory pressure %.1f%%, killed by the system %d (%d readings)\n", m, p, k, n}' /var/tmp/meter ;;
  now) date +%s%3N ;;
  cutover) fresh; $LIVE cutover-check && $LIVE cutover ;;
  install) make "$2" "echo $2 > app/public/$2.txt"; door; r=$?; tail -4 $W/door; exit $r ;;
  refused) make "$2" "echo $2 > app/public/$2.txt"; b=$(cur); door && exit 1; grep -m1 'memory available' $W/door; [ "$(cur)" = "$b" ] ;;
  back) $LIVE back | tail -2 ;;
  one) for _ in $(seq "${2:-1}"); do $LIVE show > $W/show; grep -q '^ONE OWNER FOR EACH: yes' $W/show && exit 0; sleep 1; done; cat $W/show; exit 1 ;;
  worker) systemctl is-active abaad-worker; exit 0 ;;
  guard) journalctl -u abaad-watch -o cat --no-pager | grep -E 'GUARD|WATCH:' | tail -8 ;;
  orders) S "select number from orders where business_id = 1 and branch_id = 1 order by id desc limit 1" ;;
  sizes) for u in abaad-web@3333 abaad-web@3334 abaad-worker postgresql@16-main nginx php8.4-fpm; do systemctl is-active -q $u && echo "$u $(($(systemctl show -p MemoryCurrent --value $u) / 1048576))MB now, $(($(systemctl show -p MemoryPeak --value $u) / 1048576))MB at most"; done; free -m | sed -n 2,3p ;;
  phpoff) systemctl disable --now php8.4-fpm 2> /dev/null; sleep 2; echo "available: $(avail) MB" ;;
  boot) echo "started: $(systemd-analyze 2> /dev/null | head -1)"; journalctl -b -k --no-pager | grep -ciE 'out of memory|oom-kill' ;;
  logs) tail -40 /var/log/abaad-live.log; cat $W/door 2> /dev/null | tail -30; journalctl -b -u 'abaad-*' --no-pager -o short-iso | grep -v '"event":"\(job\|schedule\)"' | tail -60; journalctl -k --no-pager | grep -iE 'oom|killed' | tail -20 ;;
  *) exit 2 ;;
esac
