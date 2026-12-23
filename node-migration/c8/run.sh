#!/bin/bash
# C8 — إثبات الطلبات والتجهيز والعملاء والكوبونات أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c8/run.sh [--mutants]     يحتاج servers.sh start، وبذورَ C2 (bash c2/db.sh seed)، وسطرَ PROGRESS-C8 §8 (c8/hooks.py يطبّقه في نسخة اختبار)
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c8/results; fail=0
step() { local n=$1; shift; if "$@" > "c8/results/$n.log" 2>&1; then tail -1 "c8/results/$n.log"; else echo "FAIL c8/$n"; grep -v '^PASS' "c8/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/coupons")" = 419 ] || { echo "FAIL c8: مسارات C8 غير مسجَّلة في الخادم (PROGRESS-C8 §8)"; exit 1; }
[ "$("$PGBIN/psql" -d "$ABAAD_POC_DB" -Atc "select count(*) from businesses where id = 7")" = 1 ] || { echo "FAIL c8: بذورُ C2 غائبة (bash c2/db.sh seed)"; exit 1; }
[ "$("$PGBIN/psql" -d "$ABAAD_POC_DB" -Atc "select 1 from orders where client_uuid = 'c8-new'")" = 1 ] || php c8/seed.php || exit 1
step constants php c8/gen-constants.php --check
step routes node c8/routes.mjs --check
step services node c8/services.mjs
step matrix node c8/matrix.mjs
step pages node c8/pages.mjs
step writes node c8/writes.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants-http node c8/mutate_http.mjs; step mutants-pages node c8/mutate_pages.mjs; fi
exit $fail
