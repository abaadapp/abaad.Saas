#!/bin/bash
# C9 — إثبات قسم الموقع والتسويق أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c9/run.sh [--mutants]      (≈ 14 دقيقة، ومع الطفرات ≈ 35) يحتاج servers.sh start بعد c4/hooks.py وc9/hooks.py (PROGRESS-C9 §8)، وbcryptjs وsharp (تثبّتهما الخطّافات)
# الخطواتُ على قاعدةٍ واحدة فتتوالى.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c9/results; fail=0
curl -s -m 2 -o /dev/null http://127.0.0.1:${C9_STUB_PORT:-8980}/__calls || { nohup node c9/stub.mjs > c9/results/stub.log 2>&1 & sleep 1; }
step() { local n=$1; shift; if "$@" > "c9/results/$n.log" 2>&1; then tail -1 "c9/results/$n.log"; else echo "FAIL c9/$n"; grep -v '^PASS' "c9/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/admin/marketing/seo")" = 419 ] || { echo "FAIL c9: مسارات C9 غير مسجَّلة في الخادم (PROGRESS-C9 §8)"; exit 1; }
step constants php c9/gen-constants.php --check
step generated bash c9/gen/generate.sh --check
step lint node c9/lint.mjs
step services node c9/services.mjs
step pages node c9/pages.mjs
step front node c9/front.mjs
step variants node c9/front.mjs --variants
step custom-domains bash c9/custom_domains.sh
step https node c9/https.mjs
step https-variants node c9/https.mjs --variants "كما بُذر|قائمة|هدايا|محجوز|نطاق"
for part in loyalty,whatsapp,website,path,products,seo maps,gbp,review store site checkout wa,pre,contact deep; do step "writes-${part%%,*}" node c9/writes.mjs "$part" --quiet; done
step headers-seen node c9/headers_seen.mjs
step posted-once node c9/posted_once.mjs
step policies node c9/policies.mjs   # السياساتُ المحاسبيّة مفتوحةً، وطفرتا المحلّل
step portal node c9/portal.mjs
step receipts node c9/receipts.mjs   # يلزمه python فيه pymupdf وfonttools (C16_PYTHON أو ~/venv)
step gift-files node c9/gift_files.mjs   # القرص: كنسُ المعلَّق ونقلُه مع الطلب
step recost node c9/recost.mjs   # التكلفةُ تتبدّل والطلبُ واقفٌ على القفل
step posted-once-mutant node c9/posted_once.mjs --mutant
step images node c9/images.mjs
step contact-cors node c9/contact_cors.mjs
step flood node c9/flood.mjs
step contact-mail bash c9/contact_mail.sh
step matrix node c9/matrix.mjs
grep -q routes_c6 server/start/routes.ts && grep -q routes_c8 server/start/routes.ts && grep -q routes_c15 server/start/routes.ts && step journey node c9/journey.mjs   # في الشجرة المدموجة وحدها
step build node c9/build.mjs
if [[ " $* " == *" --mutants "* ]]; then step mutants node c9/mutate.mjs; step mutants-guards node c9/mutate_live.mjs guards; step mutants-front node c9/mutate_live.mjs front; step mutants-gen node c9/mutate_live.mjs gen; step mutants-images node c9/images.mjs --mutants; step mutants-gift node c9/gift_files.mjs --mutants; step mutants-recost node c9/recost.mjs --mutants; step mutants-flood node c9/flood.mjs --mutants; step mutants-vectors node c9/services.mjs --mutants; for o in 'marketing|reviews|google|seo\.ts|domains|outbound' 'site_|legal|store_seo' 'store_[^s]|catalog|schedule|storefront|base|throttle|controller|html'; do step "mutants-hand-${o:0:5}" node c9/mutate_hand.mjs --tries 3 --only "$o"; done; step mutants-reasons node c9/reasons.mjs; fi
exit $fail
