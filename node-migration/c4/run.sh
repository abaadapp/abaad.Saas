#!/bin/bash
# C4 — إثبات قسم الإعدادات والموظّفين والفروع أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c4/run.sh [--mutants]      يحتاج servers.sh start، وسطورَ PROGRESS-C4 §8 في الملفّات المشتركة (c4/hooks.py يطبّقها في نسخة اختبار)
# الخطواتُ على قاعدةٍ واحدة فتتوالى؛ ≈ 5 دقائق، والطفرات ≈ 10 فوقها.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c4/results; fail=0
step() { local n=$1; shift; if "$@" > "c4/results/$n.log" 2>&1; then tail -1 "c4/results/$n.log"; else echo "FAIL c4/$n"; grep -v '^PASS' "c4/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/job-titles")" = 419 ] || { echo "FAIL c4: مسارات C4 غير مسجَّلة في الخادم (PROGRESS-C4 §8)"; exit 1; }
step constants php c4/gen-constants.php --check
step services node c4/services.mjs
step images node c4/images.mjs
step matrix node c4/matrix.mjs
step pages node c4/pages.mjs
step writes node c4/writes.mjs
# صفحةُ الإعدادات (غير مسجَّلة بعد): على خادمٍ شُغّل بـC4_SETTINGS_PAGE=1
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$ABAAD_NODE_PORT/admin/settings")" = 302 ] && C4_SETTINGS_PAGE=1 step settings-page node c4/writes.mjs index
if [[ " $* " == *" --mutants "* ]]; then step mutants-services node c4/mutate_services.mjs; step mutants-http node c4/mutate_http.mjs; fi
exit $fail
