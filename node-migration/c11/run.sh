#!/bin/bash
# C11 — إثبات قسم المشتريات والموردين والاستلام أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c11/run.sh [--mutants]      يحتاج servers.sh start، وسطرَ PROGRESS-C11 §8 في start/routes.ts (c11/hooks.py يطبّقه في نسخة اختبار)
# الخطواتُ على قاعدةٍ واحدة فتتوالى: ≈ 13 دقيقة. والطفرات (نسخةُ اختبارٍ وحدها) فوقها، وتُقسَم على فتحتين: node c11/mutate.mjs --part 0/2، ثمّ mutate_vectors.mjs، ثمّ mutate.mjs --left
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c11/results; fail=0
step() { local n=$1; shift; if "$@" > "c11/results/$n.log" 2>&1; then tail -1 "c11/results/$n.log"; else echo "FAIL c11/$n"; grep -v '^PASS' "c11/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/suppliers")" = 419 ] || { echo "FAIL c11: مسارات C11 غير مسجَّلة في الخادم (PROGRESS-C11 §8)"; exit 1; }
step constants php c11/gen-constants.php --check
step views php c11/blade2ts.php --check
step xlsx-parts php c11/gen-xlsx.php --check
step clock node c11/clock.mjs
step vectors node c11/vectors.mjs
step writes node c11/writes.mjs
step pages node c11/pages.mjs
step intended node c11/intended.mjs
step matrix node c11/matrix.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants node c11/mutate.mjs; fi
exit $fail
