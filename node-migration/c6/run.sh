#!/bin/bash
# C6 — إثباتُ الفواتير والعروض والمشاريع والتسليم والتحصيل أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   export ABAAD_PAYMOB_BASE=http://127.0.0.1:$((ABAAD_NODE_PORT + 1000)); bash node-migration/c6/run.sh [--mutants]
# يحتاج مساراتِ C6 في start/routes.ts (c6/hooks.py في نسخة اختبار). ويشغّل الخادمَين بنفسه (c6/servers.sh: الطابورُ في القاعدة، وPaymob وهميّ) أيًّا كان ما سبقه؛ وعالمُ C9 لخطوة المتجر يُركَّب ثمّ تُعاد ملفّاتُه.
# وحجزُ اتّصالين لطلبٍ واحد يظهر تعليقًا حين يُشغَّل الخادم بـABAAD_DB_POOL=1 ثمّ pages وwrites (يُشغَّلان به على حدة: السباقاتُ تفقد معناها به).
# الخطواتُ على قاعدةٍ واحدة فتتوالى (≈ 15 دقيقة)؛ والطفرات ≈ 50 دقيقة فوقها (وتُقسَّم على نسخ: mutate.mjs --part=1/2).
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c6/results; fail=0
step() { local n=$1; shift; if "$@" > "c6/results/$n.log" 2>&1; then tail -1 "c6/results/$n.log"; else echo "FAIL c6/$n"; grep -v '^PASS' "c6/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
# روابطُ الدفع: الخادمُ يقرأ عنوانَ Paymob الوهميّ (stub.mjs) من بيئته، فيُصدَّر قبل تشغيله وهنا؛ وبدونه لا يُعلم إلى أين يخرج طلبُ الدفع
want="http://127.0.0.1:$((ABAAD_NODE_PORT + 1000))"
[ "${ABAAD_PAYMOB_BASE:-}" = "$want" ] || { echo "FAIL c6: ABAAD_PAYMOB_BASE=${ABAAD_PAYMOB_BASE:-غير مضبوط} — المطلوب: export ABAAD_PAYMOB_BASE=$want ثمّ bash c6/servers.sh start ثمّ أعد التشغيل"; exit 1; }
bash c6/servers.sh start | tail -1
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/projects")" = 419 ] || { echo "FAIL c6: مسارات C6 غير مسجَّلة في الخادم (PROGRESS-C6 §8)"; exit 1; }
step map node c6/map.mjs --check
step vectors node c6/vectors.mjs
step pages node c6/pages.mjs
step writes node c6/writes.mjs
step amounts-vectors node c6/amounts.mjs --vectors
step amounts node c6/amounts.mjs --quiet --self
step paymob-twice node c6/paymob_twice.mjs
step register node c6/register.mjs
step papers node c6/papers.mjs
step public node c6/public.mjs
step pdfs node c6/pdfs.mjs
# عالمُ C9 (بذورُه وبديلُه) لإشعار دفع طلب المتجر: يعدّل ثلاثة ملفّاتٍ في laravel-ref وتُعاد كما كانت ولو قُطع
touched=(laravel-ref/.env laravel-ref/app/Providers/AppServiceProvider.php laravel-ref/app/Support/Website/Domain/ManualDnsProvider.php laravel-ref/app/Support/Store/Paymob.php)
stub=
undo() { [ -z "$stub" ] || kill "$stub" 2>/dev/null; for f in "${touched[@]}"; do [ ! -f "c6/results/kept/$(basename "$f")" ] || cat "c6/results/kept/$(basename "$f")" > "$f"; done; rm -rf c6/results/kept; }
[ ! -d c6/results/kept ] || undo # بقيت من تشغيلٍ قُتل
mkdir -m 700 c6/results/kept
for f in "${touched[@]}"; do cp -p "$f" "c6/results/kept/$(basename "$f")"; done
trap undo EXIT
python3 c9/hooks.py
# ثابتُ عنوان Paymob منفذٌ مغلقٌ في المرجع (C13): هنا بديلُ C9 المحلّيّ، ويُعاد مع ما أُعيد
sed -i "s#'http://127.0.0.1:9'#'http://127.0.0.1:8980/oman.paymob.com'#" laravel-ref/app/Support/Store/Paymob.php
curl -s -m 2 -o /dev/null http://127.0.0.1:${C9_STUB_PORT:-8980}/__calls || { node c9/stub.mjs > c6/results/c9-stub.log 2>&1 & stub=$!; sleep 1; }
bash c6/servers.sh start > /dev/null
step store-intents node c6/store_intents.mjs
lint() { (cd server && node --import=@poppinss/ts-exec ../c6/lint.mjs); }; step lint lint
step generated bash c6/generate.sh --check
if [[ " $* " == *" --mutants "* ]]; then step mutants node c6/mutate.mjs; step register-mutants node c6/register.mjs --mutants; step public-mutants node c6/public.mjs --mutants; step store-mutants node c6/store_intents.mjs --mutants; for from in 0 1 2; do step "generated-mutants-$from" node c6/mutate_generated.mjs --from=$from; done; fi
exit $fail
