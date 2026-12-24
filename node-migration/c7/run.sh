#!/bin/bash
# C7 — الماليّة والبنك والرواتب أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c7/run.sh [--mutants]      يحتاج servers.sh start، وسطرَ PROGRESS-C7 §8 في routes.ts (c7/hooks.py يطبّقه في نسخة اختبار)
# الخطواتُ على قاعدةٍ واحدة فتتوالى: ≈ 5 دقائق، والطفرات فوقها.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c7/results; fail=0
step() { local n=$1; shift; if "$@" > "c7/results/$n.log" 2>&1; then tail -1 "c7/results/$n.log"; else echo "FAIL c7/$n"; grep -v '^PASS' "c7/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/finance/journal")" = 419 ] || { echo "FAIL c7: مسارات C7 غير مسجَّلة في الخادم (PROGRESS-C7 §8)"; exit 1; }
# الخطواتُ حتّى nogate بلا عنوان بوّابة، ولو جاء في بيئة المنادي
[ -z "${ABAAD_PAYMOB_BASE:-}" ] || { unset ABAAD_PAYMOB_BASE; bash servers.sh restart-node > /dev/null; }
step constants php c7/gen-constants.php --check
step routes node c7/routes.mjs --check
step seed node c7/seed.mjs
[ $fail = 0 ] || { echo "FAIL c7: البذورُ أو الثوابتُ لم تكتمل، فلا معنى لما بعدها"; exit 1; }
step vectors node c7/vectors.mjs
step matrix node c7/matrix.mjs --check
step pages node c7/pages.mjs
step get-parity node c7/get-parity.mjs
step baisa node c7/baisa.mjs
step nogate node c7/nogate.mjs
# روابطُ الدفع تكلّم بديلَ Paymob المحلّيّ وحده (c6/stub.mjs)؛ وبعدها يعود الخادمُ بلا عنوان بوّابة
export ABAAD_PAYMOB_BASE="http://127.0.0.1:$((ABAAD_NODE_PORT + 1000))"; bash servers.sh restart-node > /dev/null
step scenarios node c7/run-scenarios.mjs
step policies node c7/policies.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants node c7/mutate.mjs; step mutants-policies node c7/policies.mjs --mutants; fi
unset ABAAD_PAYMOB_BASE; bash servers.sh restart-node > /dev/null
exit $fail
