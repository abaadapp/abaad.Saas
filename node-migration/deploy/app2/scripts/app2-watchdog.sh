#!/bin/bash
# مراقب app2: يعمل ما دام app2 شغّالًا، ويوقفه فورًا إن ضاقت موارد الخادم أو تأثّر الإنتاج.
# لا يمسّ الإنتاج: يقرأ /proc وصفحة الصحّة فقط، والأمر الوحيد الذي ينفّذه هو إيقاف abaad-app2.target.
#   app2-watchdog.sh            الحلقة (تشغّلها abaad-app2-watchdog.service)
#   app2-watchdog.sh --check    قراءة واحدة تطبع القرار ولا توقف شيئًا (للتجربة)
# للاختبار المحلّيّ: APP2_PROC=<مجلّد يحاكي /proc>  APP2_STOP_CMD=<أمر بديل>  APP2_LIMITS=<ملفّ الحدود>
set -u
PROC="${APP2_PROC:-/proc}"
LIMITS="${APP2_LIMITS:-/etc/abaad-app2/limits.conf}"
STOP_CMD="${APP2_STOP_CMD:-systemctl --no-block stop abaad-app2.target}"
STATE_DIR="${APP2_STATE_DIR:-/run/abaad-app2-watchdog}"

# افتراضيّات محافظة إن غاب ملفّ الحدود
WATCH_INTERVAL=10; STOP_AVAILABLE_MB=150; STOP_AVAILABLE_HARD_MB=100; STOP_MEM_PRESSURE=10; STOP_LOAD1=2.0
STOP_SWAP_USED_GROWTH_MB=150; HEALTH_URL=""; HEALTH_EVERY=3; STOP_HEALTH_SECONDS=2.0
# shellcheck disable=SC1090
[ -f "$LIMITS" ] && . "$LIMITS"

avail_mb()  { awk '/^MemAvailable:/ {print int($2/1024)}' "$PROC/meminfo"; }
swap_used() { awk '/^SwapTotal:/ {t=$2} /^SwapFree:/ {f=$2} END {print int((t-f)/1024)}' "$PROC/meminfo"; }
pressure()  { [ -r "$PROC/pressure/memory" ] && awk '/^some/ {for(i=1;i<=NF;i++) if ($i ~ /^avg10=/) {sub("avg10=","",$i); print $i}}' "$PROC/pressure/memory" || echo 0; }
load1()     { awk '{print $1}' "$PROC/loadavg"; }
ge()        { awk -v a="$1" -v b="$2" 'BEGIN {exit !(a+0 >= b+0)}'; }
health()    { # يطبع «الرمز الزمن»؛ فشل الاتّصال = «000 99»
  [ -n "$HEALTH_URL" ] || { echo "200 0"; return; }
  curl -s -o /dev/null -m 5 -w '%{http_code} %{time_total}' "$HEALTH_URL" 2>/dev/null || echo "000 99"
}

low=0; busy=0; sick=0; tick=0
swap0=$(swap_used)

# يضع سبب الإيقاف في WHY (فارغ = لا إيقاف). لا يُستدعى داخل $(...) حتى تبقى العدّادات بين القراءات.
verdict() {
  local a p l s
  WHY=""
  a=$(avail_mb); p=$(pressure); l=$(load1); s=$(swap_used)
  if [ "$a" -lt "$STOP_AVAILABLE_HARD_MB" ]; then WHY="الذاكرة المتاحة ${a}MB دون الحدّ القاطع ${STOP_AVAILABLE_HARD_MB}MB"; return; fi
  if [ "$a" -lt "$STOP_AVAILABLE_MB" ]; then low=$((low+1)); else low=0; fi
  if [ "$low" -ge 2 ]; then WHY="الذاكرة المتاحة ${a}MB دون هامش الإنتاج ${STOP_AVAILABLE_MB}MB في قراءتين متتاليتين"; return; fi
  if ge "$p" "$STOP_MEM_PRESSURE"; then WHY="ضغط الذاكرة ${p}% ≥ ${STOP_MEM_PRESSURE}%"; return; fi
  if ge "$l" "$STOP_LOAD1"; then busy=$((busy+1)); else busy=0; fi
  if [ "$busy" -ge 3 ]; then WHY="الحمل ${l} ≥ ${STOP_LOAD1} في ثلاث قراءات متتالية"; return; fi
  if [ $((s - swap0)) -ge "$STOP_SWAP_USED_GROWTH_MB" ]; then WHY="زاد استعمال swap $((s - swap0))MB منذ التشغيل"; return; fi
  if [ $((tick % HEALTH_EVERY)) -eq 0 ]; then
    local code secs; read -r code secs <<<"$(health)"
    if [ "$code" != "200" ] || ge "$secs" "$STOP_HEALTH_SECONDS"; then sick=$((sick+1)); else sick=0; fi
    if [ "$sick" -ge 2 ]; then WHY="صحّة الإنتاج: الرمز ${code} في ${secs}ث (الحدّ ${STOP_HEALTH_SECONDS}ث) في فحصين متتاليين"; return; fi
  fi
}

if [ "${1:-}" = "--check" ]; then
  verdict; why="$WHY"
  echo "available=$(avail_mb)MB pressure=$(pressure)% load1=$(load1) swap_used=$(swap_used)MB"
  [ -n "$why" ] && { echo "WOULD STOP: $why"; exit 1; }
  echo "ok"; exit 0
fi

mkdir -p "$STATE_DIR" 2>/dev/null || true
echo "watchdog started: available=$(avail_mb)MB load1=$(load1)"
while :; do
  verdict; why="$WHY"
  if [ -n "$why" ]; then
    echo "STOPPING app2: $why"
    printf '%s  %s\n' "$(date -u +%FT%TZ)" "$why" > "$STATE_DIR/last-stop" 2>/dev/null || true
    $STOP_CMD
    exit 0
  fi
  tick=$((tick+1))
  sleep "$WATCH_INTERVAL"
done
