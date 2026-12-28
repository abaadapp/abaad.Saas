#!/bin/bash
# C14 — إثباتُ قسم المنتجات أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c14/run.sh [--mutants]     يحتاج servers.sh start، وسطورَ PROGRESS-C14 §8 في الملفّات المشتركة (c14/hooks.py يطبّقها في نسخة اختبار)
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c14/results; fail=0
step() { local n=$1; shift; if "$@" > "c14/results/$n.log" 2>&1; then tail -1 "c14/results/$n.log"; else echo "FAIL c14/$n"; grep -v '^PASS' "c14/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/products/bulk")" = 419 ] || { echo "FAIL c14: مسارات C14 غير مسجَّلة في الخادم (PROGRESS-C14 §8)"; exit 1; }
step pool bash -c 'cd server && node --no-warnings --import=@poppinss/ts-exec ../c14/pool_guard.mjs'
step pages node c14/pages.mjs
step services node c14/services.mjs
step exports node c14/exports.mjs
step writes node c14/writes.mjs
step images node c14/images.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants-sheet node c14/mutate_sheet.mjs; step mutants node c14/mutate.mjs; fi
exit $fail
