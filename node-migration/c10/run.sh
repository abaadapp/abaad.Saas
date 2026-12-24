#!/bin/bash
# C10 — إثباتُ الدخول والاستعادة وصفحات اللوحة أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c10/run.sh [--mutants]    يحتاج نسخةَ اختبارٍ طُبّقت عليها الخطّافات (python3 c10/hooks.py — PROGRESS-C10 §8)
# على قاعدةٍ واحدةٍ وخانةٍ واحدة تتوالى الخطوات. ولتوزيعها على خانات: --shard=1/4 لكلّ أداة.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; R=results/c10; mkdir -p "$R"; fail=0
step() { local n=$1; shift; if "$@" > "$R/$n.log" 2>&1; then echo "PASS c10/$n — $(tail -1 "$R/$n.log")"; else echo "FAIL c10/$n"; grep -v '^PASS' "$R/$n.log" | tail -40 | cut -c1-600; fail=1; fi; }
bash c10/servers.sh stop-keep-db; bash c10/servers.sh start || exit 1
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/login")" = 419 ] || { echo 'FAIL c10: مسارات C10 غير مسجَّلة في الخادم (PROGRESS-C10 §8)'; exit 1; }
step constants php c10/gen-constants.php --check
step vectors node c10/vectors.mjs
step guards node c10/guards.mjs
step quiet node c10/quiet.mjs
step handover node c10/handover.mjs
step auth node c10/auth.mjs
# الجلسةُ الواحدة بين النظامين: طلبٌ على Laravel فطلبٌ على Node، ثمّ العكس
for m in 0 1; do step "auth-mix$m" node c10/auth.mjs --mix=$m --only='^(session|remember|logout|support|language|attempt|login|demo)/'; done
step panel node c10/panel.mjs
step bell node c10/bell.mjs
step platform node c10/platform.mjs
step money node c10/money.mjs
step backup node c10/backup.mjs
step matrix node c10/matrix.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants node c10/mutate.mjs; bash c10/servers.sh restart-node; fi
exit $fail
