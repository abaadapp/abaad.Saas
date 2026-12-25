#!/bin/bash
# C16 — إثباتُ قسم واتساب وإنستقرام أمام Laravel الحيّ. يخرج بـ1 عند أيّ فرقٍ ويطبع الفروق.
#   bash node-migration/c16/run.sh [--mutants]     (≈ 30 دقيقة؛ ومع الطفرات نحو ساعتين ونصفٍ أخرى على مسارٍ واحد) — يلزمه: python3 c4/hooks.py; python3 c9/hooks.py; python3 c16/hooks.py ثمّ bash c16/up.sh start (PROGRESS-C16 §8)
# الخطواتُ على قاعدةٍ واحدة فتتوالى. ولتسريعها: نسختان بفتحتين (T11_STUB_PORT وC9_STUB_PORT مختلفان) تقتسمان البادئات.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c16/results; fail=0
export T11_STUB_PORT="${T11_STUB_PORT:-8981}" C9_STUB_PORT="${C9_STUB_PORT:-8980}"
step() { local n=$1 t0=$SECONDS; shift; if "$@" > "c16/results/$n.log" 2>&1; then echo "$(tail -1 "c16/results/$n.log") ($((SECONDS - t0))ث)"; else echo "FAIL c16/$n"; grep -v '^PASS' "c16/results/$n.log" | tail -40 | cut -c1-900; fail=1; fi; }
grep -q routes_c16 server/start/routes.ts || { echo 'FAIL c16: مسارات C16 غير مسجَّلة (PROGRESS-C16 §8)'; exit 1; }
curl -s -m 3 -o /dev/null "http://127.0.0.1:$T11_STUB_PORT/__calls" || { echo 'FAIL c16: البديلُ لا يعمل — bash c16/up.sh start'; exit 1; }
step constants php c16/gen-constants.php --check
step generated bash c16/gen/generate.sh --check
step lint node c16/lint.mjs
step guard node c16/guard.mjs
step rawbody node t11/raw_body.mjs
step routes node c16/routes.mjs --check
for p in in,auto,kw,opt,own,lock,plat,sales,st,acct,tpl,co,raw,ig,verify inbox,follow,open,read,order,int,mode,numbers,autoreply,guided,packs,link,manual,embed,register,test,billing,unlink,client go,job,race ledger more-panel more-hook more-svc,more-job,more-paper more-pay,more-go dup tenant 'sa دليل,sa قراءة,sa إعادة,sa تقدير,sa تجربة,sa نتيجة,sa الدورة,sa إطلاق' 'sa حزم,sa متجر,sa إلى,sa فحص,sa رابط,sa رقمُ,sa وارد,sa إشعارات' 'sa طريق,sa متاجر,sa التعايش,sa الاعتماد,sa أتمتة,sa حملات,sa إنستقرام,sa إعدادُ,sa باب,sa الحد'; do n=${p%%,*}; step "writes-${n// /_}" node c16/writes.mjs "$p" --quiet; done
for p in integrations whatsapp-inbox; do step "pages-$p" node c16/pages.mjs "/admin/$p" --quiet; done
step senders node c16/senders.mjs '' --quiet
step commands node c16/writes.mjs 'cmd ' --quiet
# يلزمه محرّكُ C15 في الشجرة (migration/c15-pdf) وبايثون فيه pymupdf وfonttools (C16_PYTHON)؛ وبلاهما يُعلَن ولا يُحسب نجاحًا
if [ -f server/app/pdf/draw.ts ]; then step pdf node c16/pdf.mjs; else echo 'SKIP  c16/pdf — محرّكُ C15 ليس في هذه الشجرة'; fi
step policies bash c16/policies.sh
step pages-platform node c16/pages.mjs /super-admin --quiet
step headers node c16/headers.mjs
step ids node c16/ids.mjs
step built bash c16/built.sh
if [[ " $* " == *" --mutants "* ]]; then step mutants bash c16/mutate.sh; C16_HAND=1 step mutants-hand bash c16/mutate.sh; fi
exit $fail
