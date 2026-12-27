#!/bin/bash
# حارسُ الموارد: يعمل مع Node وبمستخدمه، ولا يملك إلّا أن يوقفه هو. لا يمسّ PHP ولا القاعدةَ ولا أيَّ إعداد.
#   يوقف Node إن بقي أيٌّ من هذه قراءتين متتاليتين (10 ثوانٍ):  المتاحُ من الذاكرة دون STOP_MB · الحملُ فوق STOP_LOAD · Node لا يجيب
N="$1"; MIN="${ABAAD_GUARD_STOP_MB:-60}"; LOAD="${ABAAD_GUARD_STOP_LOAD:-2.5}"; EVERY="${ABAAD_GUARD_EVERY:-5}"; MEM="${ABAAD_GUARD_MEMINFO:-/proc/meminfo}"; AVG="${ABAAD_GUARD_LOADAVG:-/proc/loadavg}"; hot=0; why=""; up=0
while kill -0 "$N" 2>/dev/null; do
  M=$(awk '/^MemAvailable/{print int($2/1024)}' "$MEM"); read -r L _ < "$AVG"; now=""
  [ "$M" -lt "$MIN" ] && now="memory available ${M}MB, under ${MIN}MB"
  awk -v l="$L" -v m="$LOAD" 'BEGIN{exit !(l>m)}' && now="${now:+$now; }load $L, over $LOAD"
  if exec 3<>/dev/tcp/127.0.0.1/"${PORT:-3333}"; then exec 3>&-; up=1; elif [ $up = 1 ]; then now="${now:+$now; }Node does not answer"; fi 2>/dev/null
  if [ -n "$now" ]; then hot=$((hot+1)); else hot=0; fi
  if [ $hot -ge 2 ]; then echo "GUARD $(date -u '+%F %T') UTC: stopping Node only: $now"; kill -TERM "$N"; for i in 1 2 3 4 5; do kill -0 "$N" 2>/dev/null || exit 0; sleep 1; done; kill -KILL "$N"; exit 0; fi
  sleep "$EVERY"
done
