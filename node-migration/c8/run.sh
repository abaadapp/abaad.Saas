#!/bin/bash
# C8 — إثبات الطلبات والتجهيز والعملاء والكوبونات أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c8/run.sh [--mutants]     يكفيه setup.sh وسطورُ PROGRESS-C8 §8 (c8/hooks.py يطبّقها في نسخة اختبار): يبذر على لقطةٍ ويعيد القاعدة كما كانت
#   C8_KEEP=1 …                                   القاعدةُ مبذورةٌ من قبل (bash c8/db.sh seed) وتبقى
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c8/results; fail=0
step() { local n=$1; shift; if "$@" > "c8/results/$n.log" 2>&1; then tail -1 "c8/results/$n.log"; else echo "FAIL c8/$n"; grep -v '^PASS' "c8/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
grep -q routes_c8 server/start/routes.ts || { echo "FAIL c8: مسارات C8 غير مسجَّلة في الخادم (PROGRESS-C8 §8)"; exit 1; }
[ -n "${C8_KEEP:-}" ] || { trap 'bash c8/db.sh restore > c8/results/restore.log 2>&1 || echo "FAIL c8: إعادةُ القاعدة"' EXIT; bash c8/db.sh seed > c8/results/seed.log 2>&1 || { echo "FAIL c8: البذور"; tail -20 c8/results/seed.log; exit 1; }; }
step constants php c8/gen-constants.php --check
step workbook php c8/gen-workbook.php --check
step generated bash c8/generate.sh --check
step routes node c8/routes.mjs --check
step services node c8/services.mjs
step matrix node c8/matrix.mjs
step pages node c8/pages.mjs
step writes node c8/writes.mjs
step races node c8/races.mjs
step deadlocks node c8/deadlocks.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants-http node c8/mutate_http.mjs; step mutants-auto node c8/mutate_http.mjs --auto; step mutants-pages node c8/mutate_pages.mjs; step reach node c8/reach.mjs; step mutants-generated node c8/mutate_http.mjs --generated; step mutants-services node c8/mutate_services.mjs; step mutants-equivalent node c8/mutate_http.mjs --equivalent; step mutants-locks bash c8/mutate_locks.sh; fi
exit $fail
