#!/bin/bash
# القيود والتواريخ حين يكون «اليوم» في مسقط غيرَه في UTC (00:00–04:00): النظامان والقاعدة بساعةٍ واحدة مُزاحة إلى 01:30 بمسقط، ثمّ سيناريوهات الكتابة.
#   bash node-migration/c1/night.sh [أمرٌ يُشغَّل بدل auto/scenario.mjs]       يوقف خوادم هذا المجلّد وقاعدته ثمّ يعيدها بالساعة الحقيقيّة. لا يُشغَّل وغيرُه يستعمل العنقود
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1; cd "$POC"
LIB="${C1_FAKETIME_LIB:-/opt/abaad-harness/faketime/lib/libfaketime.so.1}"; PGLIB="${C1_FAKETIME_LIB_PG:-/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1}" # PostgreSQL من النظام وPHP من Nix: لكلٍّ مكتبةُ C الخاصّة به (apt-get install libfaketime)
[ -f "$LIB" ] && [ -f "$PGLIB" ] || { echo "libfaketime غير موجود"; exit 1; }
now=$(( ($(date -u +%s) + 14400) % 86400 )); export C1_SHIFT=$(( (86400 + 5400 - now) % 86400 ))
# ‎--first-of-month‎: 01:30 من أوّل يومٍ في الشهر القادم (وتاريخُ UTC ما زال آخرَ الشهر)
if [ "${1:-}" = --first-of-month ]; then shift; first=$(date -u -d "$(TZ=Asia/Muscat date +%Y-%m-01) +1 month" +%s); C1_SHIFT=$(( first - 14400 + 5400 - $(date -u +%s) )); fi
back() { pkill -f "php -S 127.0.0.1:$ABAAD_LARAVEL_PORT"; bash servers.sh stop > /dev/null; "$PGBIN/pg_ctl" -D pg-data -l results/postgres.log -w start > /dev/null; bash servers.sh start | tail -1; }
bash servers.sh stop > /dev/null; "$PGBIN/pg_ctl" -D pg-data -m fast -w stop > /dev/null 2>&1; trap back EXIT
# الساعةُ وحدها تُزاح لا مؤقّتات النظام
export FAKETIME_DONT_FAKE_MONOTONIC=1
LD_PRELOAD="$PGLIB" FAKETIME="+${C1_SHIFT}s" "$PGBIN/pg_ctl" -D pg-data -l results/postgres.log -w start > /dev/null || exit 1
(cd laravel-ref/public && export PGOPTIONS="-c enable_indexscan=off" INERTIA_DEVTOOLS_ENABLED=false SESSION_MERGE=1 PHP_CLI_SERVER_WORKERS=6 LIB && exec nohup bash -c 'LD_PRELOAD="$LIB" FAKETIME="+${C1_SHIFT}s" exec php -S "127.0.0.1:$ABAAD_LARAVEL_PORT" ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php' > "$POC/results/laravel-night.log" 2>&1 < /dev/null) &
export NODE_OPTIONS="--import $POC/c1/shift_clock.mjs"
(cd server && PGOPTIONS="-c enable_indexscan=off" T5_PHP_UPLOAD_MAX_FILESIZE="$(php -r 'echo ini_get("upload_max_filesize");')" T5_PHP_POST_MAX_SIZE="$(php -r 'echo ini_get("post_max_size");')" PORT="$ABAAD_NODE_PORT" T4_SESSION_OWNER=laravel exec nohup node ace serve > "$POC/results/adonis-night.log" 2>&1 < /dev/null) &
for i in $(seq 1 60); do [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$ABAAD_LARAVEL_PORT/login")" = 200 ] && curl -s -o /dev/null "http://127.0.0.1:$ABAAD_NODE_PORT/" && break; sleep 1; done
echo "PostgreSQL: $("$PGBIN/psql" -w -Atc "select to_char(now() at time zone 'Asia/Muscat','YYYY-MM-DD HH24:MI') || ' مسقط · ' || to_char(now() at time zone 'UTC','YYYY-MM-DD HH24:MI') || ' UTC'") — Node: $(node -e 'console.log(new Date().toISOString())') — PHP: $(LD_PRELOAD="$LIB" FAKETIME="+${C1_SHIFT}s" php -r 'echo gmdate("c");')"
if [ $# -gt 0 ]; then "$@"; else node auto/scenario.mjs; fi
