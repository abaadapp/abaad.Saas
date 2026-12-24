#!/bin/bash
# C5 — إثباتُ الصندوق أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرقٍ ويطبع الفروق.
#   bash node-migration/c5/run.sh [--mutants]     يحتاج servers.sh start، وسطورَ PROGRESS-C5 §8 (c5/hooks.py يطبّقها في نسخة اختبار)
# الخطواتُ على قاعدةٍ واحدة فتتوالى. ولتوزيعها على فتحاتٍ بقواعد منفصلة: C5_SHARD=1/3
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c5/results; fail=0; shard=${C5_SHARD:+--shard $C5_SHARD}
step() { local n=$1; shift; if "$@" > "c5/results/$n.log" 2>&1; then grep '\[c5\]' "c5/results/$n.log" | tail -1; else echo "FAIL c5/$n"; grep -v '^PASS  [a-z]' "c5/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/pos/cashier")" = 419 ] || { echo "FAIL c5: مسارات C5 غير مسجَّلة في الخادم (PROGRESS-C5 §8)"; exit 1; }
step constants php c5/gen-constants.php --check
step vectors node c5/vectors.mjs
step matrix node c5/matrix.mjs $shard
[ -n "$shard" ] || step matrix-file node c5/matrix.mjs --check
step pages node c5/pages.mjs $shard
step writes node c5/writes.mjs --quiet $shard
[ -n "$shard" ] || step crm node c5/crm.mjs --quiet   # العملاءُ المحتملون (عالَمُ C12)
[ -n "$shard" ] || step policy node c5/policy.mjs   # السياسةُ مشغّلة: بيعٌ ومردودٌ وإلغاءٌ وورقة
# الطفراتُ تفخّخ نسخةَ الخادم ثمّ تعيدها
if [[ " $* " == *" --mutants "* ]]; then
  keep=$(mktemp -d); cp -a server/app/pos server/start/routes_c5.ts "$keep/"
  step mutants-build node c5/mutate.mjs build; bash c5/node-up.sh
  step mutants-vectors node c5/vectors.mjs --mutants; step mutants-cover node c5/mutate.mjs cover; step mutants-kill node c5/mutate.mjs kill --seconds "${C5_MUTANT_SECONDS:-5400}"; step mutants-report node c5/mutate.mjs report
  rm -rf server/app/pos; cp -a "$keep/pos" server/app/; step mutants-policy bash c5/policy-mutants.sh
  rm -rf server/app/pos; cp -a "$keep/pos" server/app/; cp -a "$keep/routes_c5.ts" server/start/; rm -rf "$keep"; bash c5/node-up.sh
fi
exit $fail
