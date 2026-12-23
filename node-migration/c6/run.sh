#!/bin/bash
# C6 — إثباتُ الفواتير والعروض والمشاريع والتسليم والتحصيل أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c6/run.sh [--mutants]     يحتاج c6/servers.sh start (لا servers.sh وحده)، وسطرَ PROGRESS-C6 §8 في start/routes.ts (c6/hooks.py يطبّقه في نسخة اختبار)
# وحجزُ اتّصالين لطلبٍ واحد يظهر تعليقًا حين يُشغَّل الخادم بـABAAD_DB_POOL=1 ثمّ pages وwrites (شُغّلا به مرّةً على حدة: السباقاتُ تفقد معناها به).
# الخطواتُ على قاعدةٍ واحدة فتتوالى (≈ 12 دقيقة)؛ والطفرات ≈ 50 دقيقة فوقها.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c6/results; fail=0
step() { local n=$1; shift; if "$@" > "c6/results/$n.log" 2>&1; then tail -1 "c6/results/$n.log"; else echo "FAIL c6/$n"; grep -v '^PASS' "c6/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/projects")" = 419 ] || { echo "FAIL c6: مسارات C6 غير مسجَّلة في الخادم (PROGRESS-C6 §8)"; exit 1; }
# روابطُ الدفع: الخادمُ يقرأ عنوانَ Paymob الوهميّ (stub.mjs) من بيئته، فيُصدَّر قبل تشغيله وهنا؛ وبدونه لا يُعلم إلى أين يخرج طلبُ الدفع
want="http://127.0.0.1:$((ABAAD_NODE_PORT + 1000))"
[ "${ABAAD_PAYMOB_BASE:-}" = "$want" ] || { echo "FAIL c6: ABAAD_PAYMOB_BASE=${ABAAD_PAYMOB_BASE:-غير مضبوط} — المطلوب: export ABAAD_PAYMOB_BASE=$want ثمّ bash c6/servers.sh start ثمّ أعد التشغيل"; exit 1; }
step map node c6/map.mjs --check
step vectors node c6/vectors.mjs
step pages node c6/pages.mjs
step writes node c6/writes.mjs
step register node c6/register.mjs
step papers node c6/papers.mjs
step public node c6/public.mjs
curl -s -m 2 -o /dev/null http://127.0.0.1:8980/__calls || { nohup node c9/stub.mjs > c6/results/c9-stub.log 2>&1 & sleep 1; }
step store-intents node c6/store_intents.mjs   # يحتاج خطّافات C9 وبديلَه (c9/run.sh)
lint() { (cd server && node --import=@poppinss/ts-exec ../c6/lint.mjs); }; step lint lint
step generated bash c6/generate.sh --check
if [[ " $* " == *" --mutants "* ]]; then step mutants node c6/mutate.mjs; step register-mutants node c6/register.mjs --mutants; step public-mutants node c6/public.mjs --mutants; step store-mutants node c6/store_intents.mjs --mutants; for from in 0 1 2; do step "generated-mutants-$from" node c6/mutate_generated.mjs --from=$from; done; fi
exit $fail
