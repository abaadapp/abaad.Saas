#!/bin/bash
# C13 — النظامان بإعدادٍ كإعداد خادم الإنتاج لا كجهاز الاختبار: اسمُ التطبيق واللغةُ ولغةُ الرجوع ومدّةُ الجلسة. فاسمُ كعكة الجلسة وبادئةُ الكاش غيرُهما (server_env.ts)
#   bash c13/server_profile.sh      يعيد ملفَّ البيئة والخادمين كما كانا
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; E=laravel-ref/.env; fail=0; cp -p "$E" "$E.c13p"
back() { mv -f "$E.c13p" "$E"; bash servers.sh stop-keep-db > /dev/null 2>&1; bash servers.sh start > /dev/null 2>&1; }
trap back EXIT
sed -i -E '/^(APP_NAME|APP_LOCALE|APP_FALLBACK_LOCALE|SESSION_LIFETIME|SESSION_COOKIE|CACHE_PREFIX)=/d' "$E"; printf '\nAPP_NAME="Abaad"\nAPP_LOCALE=ar\nAPP_FALLBACK_LOCALE=ar\nSESSION_LIFETIME=480\n' >> "$E"
bash servers.sh stop-keep-db > /dev/null 2>&1; bash servers.sh start | tail -1
name() { curl -s -o /dev/null -D - "http://127.0.0.1:$1/login" | grep -io 'set-cookie: [a-z-]*session' | cut -d' ' -f2; }
[ "$(name "$ABAAD_LARAVEL_PORT")" = abaad-session ] && [ "$(name "$ABAAD_NODE_PORT")" = abaad-session ] || { echo "FAIL  كعكةُ الجلسة: Laravel $(name "$ABAAD_LARAVEL_PORT") وNode $(name "$ABAAD_NODE_PORT")"; exit 1; }
step() { local n=$1; shift; if "$@" > "results/c13/profile-$n.log" 2>&1; then echo "PASS  profile/$n $(tail -1 "results/c13/profile-$n.log" | cut -c1-160)"; else echo "FAIL  profile/$n"; grep -E '✗|FAIL|Error' "results/c13/profile-$n.log" | head -12 | cut -c1-400; fail=1; fi; }
mkdir -p results/c13
# أبوابُ الدخول بخادمَي C10 (بريدٌ إلى 127.0.0.1: بلا بريدٍ مضبوط تُغلق أبوابُ الاستعادة في النظامين)، وباسم كعكة هذا الإعداد
bash servers.sh stop-keep-db > /dev/null 2>&1; bash c10/servers.sh start | tail -1
C10_SID=abaad-session step auth node c10/auth.mjs
bash servers.sh stop-keep-db > /dev/null 2>&1; bash servers.sh start | tail -1
step shared node c13/shared.mjs
step pages node --import ./c13/net_retry.mjs auto/get-parity.mjs --out profile --actors core --routes '^/?(login|register|forgot-password|pos|admin/(dashboard|orders|customers|products|settings|finance|expenses|employees|purchases|inventory|customer-invoices|activity|reports))$'
# الأقفالُ والحدودُ والأختامُ في الكاش بالبادئة نفسِها عند الطرفين: لا صفَّ ببادئة جهاز الاختبار
n="$("$PGBIN/psql" -d "$ABAAD_POC_DB" -Atc "select count(*) from cache where key like 'abad-pos-cache-%' and expiration > extract(epoch from now())" )"; m="$("$PGBIN/psql" -d "$ABAAD_POC_DB" -Atc "select count(*) from cache where key like 'abaad-cache-%'")"
[ "$m" -gt 0 ] && echo "PASS  profile/cache $m صفًّا ببادئة الخادم (وبقي من قبلُ $n)" || { echo "FAIL  profile/cache لا صفَّ ببادئة الخادم"; fail=1; }
exit $fail
