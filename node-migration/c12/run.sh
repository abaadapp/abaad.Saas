#!/bin/bash
# C12 — إثباتُ حسابات المنصّة أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرقٍ ويطبع الفروق.
#   bash node-migration/c12/run.sh [--mutants]     يحتاج servers.sh start، وسطورَ PROGRESS-C12 §8 (c12/hooks.py يطبّقها في نسخة اختبار)
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c12/results; fail=0
step() { local n=$1; shift; if "$@" > "c12/results/$n.log" 2>&1; then tail -1 "c12/results/$n.log"; else echo "FAIL c12/$n"; grep -v '^PASS' "c12/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/super-admin/plans")" = 419 ] || { echo "FAIL c12: مسارات C12 غير مسجَّلة في الخادم (PROGRESS-C12 §8)"; exit 1; }
step constants php c12/gen-constants.php --check
step routes node c12/routes.mjs --check
step strings python3 c12/strings.py
step scenarios node c12/writes.mjs --quiet
step profiles node c12/profiles.mjs --quiet
step roles node c12/roles.mjs --check
step impersonation node c12/impersonation.mjs
step throttle node c12/throttle.mjs
step issued-password node c12/issued_password.mjs
step stored-errors node c12/stored_errors.mjs
step get node auto/get-parity.mjs --out c12 --routes '^/super-admin/(settings|activity|demo|users|users/\{id\}|sectors|sectors/\{id\}|businesses/(create|purges|self-signups|\{id\}|\{id\}/edit|\{id\}/purge.*|\{business\}/send-documents)|subscriptions|subscriptions/(plans|invoices|addons)|signup-requests|signup-requests/(new|\{id\}/edit|\{id\}/agreement)|documents|documents/(templates|\{id\})|service-terms/\{id\}/preview|platform-invoice-design)$'
if [[ " $* " == *" --mutants "* ]]; then echo "الطفرات تُزرع في نسخة اختبارٍ مستقلّة: node c12/mutate.mjs --plant ثمّ servers.sh restart-node ثمّ --run"; fi
exit $fail
