#!/bin/bash
# القراءاتُ بعد التركيب، من باب الخادم (entry.sh readings) أو بيد المالك: bash /usr/local/lib/abaad-node/readings.sh
# قراءةٌ وحدها. وما يُطبع يبلغ سجلًّا عامًّا على GitHub: OK أو LOOK لكلّ سؤال، بلا عددِ مبيعاتٍ ولا مبلغٍ ولا اسم. والتفصيلُ في ملفٍّ لا يقرؤه إلّا root.
#   يخرج 0 إن سلم كلُّ شيء، و3 إن كان فيها LOOK
set -uo pipefail
umask 077
O="${NODE_DIR:-/opt/abaad-node}"; ACCESS="${ACCESS_LOG:-/var/log/nginx/access.log}"; DETAIL="${DETAIL_LOG:-/var/log/abaad-node-readings.log}"; NEED_MB="${NEED_MB:-250}"; NEED_DISK="${NEED_DISK:-2500}"
LIVE=""; UNITS="abaad-node abaad-node-background"; if [ -z "${NODE_DIR:-}" ] && [ -L /opt/abaad/current ]; then LIVE=1; O=/opt/abaad/current; UNITS="abaad-web@$(sed -nE 's/.*127\.0\.0\.1:([0-9]+).*/\1/p' /etc/nginx/conf.d/abaad-node-upstream.conf) abaad-worker"; fi
SQL="${SQL_CMD:-runuser -u postgres -- psql -X -d abaad}"; bad=0
say() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "LOOK  $2"; bad=1; fi; }
{ echo "==== $(date -u '+%F %T') UTC  $(cat "$O/SOURCE_COMMIT" 2> /dev/null)"; free -m; df -m "$O"; ps -eo rss,etimes,user,args --sort=-rss | cut -c1-140 | head -14; } >> "$DETAIL" 2>&1
S=$(if [ -n "$LIVE" ]; then bash /usr/local/lib/abaad-node/live.sh show; else bash "$O/full.sh" show; fi 2> /dev/null); [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$S")" = 2 ]; say $? "Node serves everything, one owner for each"
for u in $UNITS; do [ "$(systemctl is-active "$u" 2> /dev/null)" = active ] && [ "$(systemctl show -p NRestarts --value "$u" 2> /dev/null)" = 0 ]; say $? "$u runs, and was not restarted by a fault"; done
# الأعطالُ منذ رُكّبت هذه النسخةُ لا قبلها. ساعةُ السجلّ ساعةُ الخادم
since=$(date -d "@$(stat -c %Z "$O" 2> /dev/null || echo 0)" +%Y%m%d%H%M%S)
if [ -r "$ACCESS" ]; then n=$(tail -n 20000 "$ACCESS" | awk -v s="$since" 'BEGIN{split("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec",m," ");for(i in m)k[m[i]]=sprintf("%02d",i)} $9 ~ /^5[0-9][0-9]$/ {split(substr($4,2),d,"[/:]"); if (d[3] k[d[2]] d[1] d[4] d[5] d[6] >= s) {n++; print > "/dev/stderr"}} END{print n+0}' 2>> "$DETAIL"); [ "$n" = 0 ]; say $? "no request ended in a fault since the install"; else say 1 "the log of requests is not readable"; fi
M=$(awk '/MemAvailable/{print int($2/1024)}' "${MEMINFO:-/proc/meminfo}")
# وقبل التركيب تُفسح install.sh المكانَ بما خمل من عمليّة المهامّ: يُحسب ثلثاه. وما نزل عن 150 يُنبَّه إليه مهما كان
g="${CGROUP:-/sys/fs/cgroup/system.slice}/abaad-node-background.service"; X=0; [ -e "$g/memory.reclaim" ] && X=$(awk '/^anon /{print int($2/1048576*2/3)}' "$g/memory.stat" 2> /dev/null); X=${X:-0}
[ "$M" -ge 150 ] && [ $((M + X)) -ge "$NEED_MB" ]; say $? "memory available: $M MB, and $X more made by an install itself ($NEED_MB needed by it)"
F=$(df -m --output=avail "$O" | tail -1 | tr -d ' '); [ "$F" -ge "$NEED_DISK" ]; say $? "room on the disk for the next install"
# المطابقة: كلُّ سطرٍ له حدٌّ يجب أن يكونه. وما سكت لا يُعدّ سليمًا
R=$($SQL -v ON_ERROR_STOP=1 -v days=1 < "$O/tools/reconcile.sql" 2>> "$DETAIL"); r=$?; echo "$R" >> "$DETAIL"
if [ $r != 0 ] || [ "$(grep -cE '^[a-z ]+\|[0-9]+\|0$' <<< "$R")" -lt 7 ]; then say 1 "the books were not read"; else while IFS='|' read -r what n must; do [ "$must" = 0 ] || continue; [ "$n" = 0 ]; say $? "none: $what"; done <<< "$R"; fi
tail -c 2000000 "$DETAIL" > "$DETAIL.t" && mv "$DETAIL.t" "$DETAIL"
[ $bad = 0 ] && echo "READINGS-OK" || { echo "READINGS-LOOK  the detail is on the server: $DETAIL"; exit 3; }
