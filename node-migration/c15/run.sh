#!/bin/bash
# C15 — الأوراقُ كاملةً: المولَّد كما في مصدره، HTML بايتًا ببايت، QR، المحرّكُ أمام mPDF، صلابتُه، والمساراتُ على الخادمين. يخرج بـ1 عند أيّ سقوط.
#   bash c15/run.sh                 يبذر ويختبر ويعيد القاعدة        C15_KEEP=1  القاعدة مبذورة وتبقى
#   C15_MUTANTS=1                   الطفرات أيضًا: القوالبُ والبُناة والمحرّك، ومع C15_BUILD الحرّاس (نحو 25 دقيقة)          C15_PYTHON  بايثون فيه pymupdf pypdf zxing-cpp numpy pillow fonttools
#   C15_BUILD=1                     مساراتُ الورق من نسخة البناء (build.sh) بدل خادم التطوير
#   C15_WHATSAPP=1                  ملفُّ الفاتورة في رسالة «وصلت دفعتك» (بعد c16/hooks.py وc16/up.sh start)
#   ABAAD_PDF_NO_SANDBOX=1          في حاويةٍ تمنع صندوقَ Chromium وحدها؛ والأصلُ أنّه مفتوح
set -uo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; fail=0; O=results/c15; mkdir -p $O/pdf; PY="${C15_PYTHON:-python3}"; t0=$SECONDS
bad() { echo "FAIL  c15: $1"; fail=1; }
grep -q "routes_c15" server/start/routes.ts || { echo "FAIL  c15: السطر import './routes_c15.js' غائبٌ من server/start/routes.ts"; exit 1; }
"$PY" -c 'import pymupdf, pypdf, zxingcpp, numpy, PIL, fontTools' 2>/dev/null || { echo "FAIL  c15: مكتباتُ المقارنة غائبة — C15_PYTHON (pip install pymupdf pypdf zxing-cpp numpy pillow fonttools)"; exit 1; }
[ -n "${C15_KEEP:-}" ] || bash c15/db.sh seed > $O/seed.log 2>&1 || { tail -20 $O/seed.log; echo "FAIL  c15: البذور"; exit 1; }
bash c15/generate.sh --check > $O/generate.log 2>&1 || { tail -5 $O/generate.log; bad 'المولَّد يخالف مصدره'; }
node --no-warnings c15/lint.mjs || bad 'دالّةٌ مجهولة'
node --no-warnings c15/lang.mjs || bad 'المولّدُ أمام PHP'
node --no-warnings c15/parity.mjs > $O/parity.log 2>&1 || { grep -A3 '✗' $O/parity.log | head -30 | cut -c1-500; bad 'HTML'; }; tail -1 $O/parity.log
bash c15/envs.sh > $O/envs.log 2>&1 || { grep -A3 '✗' $O/envs.log | head -20 | cut -c1-400; bad 'بيئةٌ غيرُ بيئة التوليد'; }; tail -1 $O/envs.log
node --no-warnings c15/qr.mjs || bad 'QR'
node --no-warnings c15/token_race.mjs || bad 'سباقُ رمز الورقة'
node --no-warnings c15/offline.mjs > $O/offline.log 2>&1 || { cat $O/offline.log | head -10; bad 'الرسمُ بلا طلب'; }; tail -1 $O/offline.log
node --no-warnings c15/engine.mjs > $O/engine.log 2>&1 || { grep '✗' $O/engine.log; bad 'صلابةُ المحرّك'; }; tail -1 $O/engine.log
[ "${ABAAD_PDF_NO_SANDBOX:-}" = 1 ] || node --no-warnings c15/sandbox.mjs | tail -1 | grep . || bad 'عزلُ Chromium'
# الطبقة B: mPDF على أربع عمليّات، ثمّ المحرّك، ثمّ المقارنة
rm -f $O/pdf/*; node --no-warnings c15/jobs.mjs || bad 'المهمّات'
split -n r/4 -d --additional-suffix=.jsonl $O/pdf/jobs.jsonl $O/pdf/part-
for i in 00 01 02 03; do php c15/mpdf.php $O/pdf/part-$i.jsonl $O/pdf > $O/mpdf-$i.log 2>&1 & done; wait
node --no-warnings c15/draw_pdf.mjs --text 1 || bad 'المحرّك'
"$PY" c15/compare.py $O/pdf --visual --gate || bad 'المقارنة بـmPDF'
# التقريرُ الطويلُ المرسومُ دفعاتٍ هو الكاملُ نفسُه: كلُّ قالبٍ بألف صفّ، ثمّ بدفعةِ الخادم الضيّق، ثمّ أشكالُ الجداول
for a in '' '--part 120' --small; do node --no-warnings c15/split.mjs $a > $O/split.log 2>&1 || { grep '✗' $O/split.log | head; bad 'قسمةُ التقرير'; }; "$PY" c15/split.py $O/split || bad 'التقريرُ المقسوم يخالف الكامل'; done
# قاعدةُ المالك في كسر الصفحات: الأوراقُ نفسُها بوسوم البنية، وضابطٌ أُذن فيه بقطع الصفوف
node --no-warnings c15/draw_pdf.mjs --tagged 1 > /dev/null && node --no-warnings c15/draw_pdf.mjs --tagged 1 --cut 1 --only '^(ordersReport|salesReport|pdf-ReportDownload)-.*en-1' > /dev/null && "$PY" c15/rule.py $O/pdf || bad 'قاعدةُ كسر الصفحات'
rm -rf $O/sweep; "$PY" c15/sweep.py make $O/pdf $O/sweep > /dev/null && node --no-warnings c15/draw_pdf.mjs --dir $O/sweep --text 1 > /dev/null && node --no-warnings c15/draw_pdf.mjs --dir $O/sweep --tagged 1 > /dev/null && "$PY" c15/sweep.py check $O/sweep || bad 'حافّةُ الصفحة'
"$PY" c15/digits.py $O/pdf || bad 'أرقامُ mPDF أمام أرقام Chromium'
if [ -n "${C15_MUTANTS:-}" ]; then php c15/transpile.php --mutants --out server/app/pdf/generated-mut > /dev/null && node --no-warnings c15/mutate.mjs --only . --max 100000 || bad 'طفراتُ القوالب والبُناة'; rm -rf server/app/pdf/generated-mut; fi
if [ -n "${C15_BUILD:-}" ]; then unset C15_BUILD; bash c15/build.sh build || bad 'البناء'; bash c15/build.sh start; export C15_NODE_VERSION="$(bash c15/build.sh version)"; else bash servers.sh start > /dev/null; fi
# الشيفرةُ المكتوبة بيد: الحرّاسُ على خادم البناء بنسخٍ من القاعدة، والمحرّكُ وما معه في العمليّة
if [ -n "${C15_MUTANTS:-}" ]; then [ -z "${C15_NODE_VERSION:-}" ] || { node --no-warnings c15/hand.mjs > $O/hand.log 2>&1 || { grep '✗\|⚠\|Error' $O/hand.log | head -20 | cut -c1-300; bad 'طفراتُ الحرّاس'; }; tail -2 $O/hand.log; }; node --no-warnings c15/hand_lib.mjs > $O/hand-lib.log 2>&1 || { grep '✗\|⚠\|Error' $O/hand-lib.log | head -20 | cut -c1-300; bad 'طفراتُ المحرّك'; }; tail -2 $O/hand-lib.log; fi
node --no-warnings c15/http.mjs > $O/http.log 2>&1 || { grep '✗' $O/http.log | head -20 | cut -c1-500; bad 'المسارات'; }; tail -2 $O/http.log
node --no-warnings c15/names.mjs > $O/names.log 2>&1 || { grep '✗' $O/names.log | head -14 | cut -c1-400; bad 'أسماءُ الملفّات'; }; tail -1 $O/names.log
node --no-warnings c15/portal.mjs > $O/portal.log 2>&1 || { grep '✗' $O/portal.log | head -14 | cut -c1-500; bad 'بوّابةُ العملاء'; }; tail -1 $O/portal.log
"$PY" c15/rule.py $O/pdf --edge $O/edge | tail -12 | grep -v '^457' ; [ "${PIPESTATUS[0]}" = 0 ] || bad 'أوراقُ الخادمين التي اختلف عددُ صفحاتها'
node --no-warnings c15/policy.mjs > $O/policy.log 2>&1 || { grep '✗' $O/policy.log | head -10 | cut -c1-500; bad 'السياساتُ المحاسبيّة'; }; tail -1 $O/policy.log
node --no-warnings c15/stored.mjs > $O/stored.log 2>&1 || { cat $O/stored.log; bad 'المستنداتُ المحفوظة'; }; tail -1 $O/stored.log
rm -rf $O/join; node --no-warnings c15/join.mjs $O/join > /dev/null && "$PY" c15/join.py $O/join || bad 'ضمُّ ملفّ الاشتراك'
# أرشيفُ المتجر (C13): المصنّفُ بايتًا بايتًا، ثمّ المهمّةُ نفسُها في النظامين والملفُّ من داخله
php c15/archive_book.php --check && node --no-warnings c15/archive_book.mjs 300 > $O/archive-book.log 2>&1 || { tail -20 $O/archive-book.log | cut -c1-400; bad 'مصنّفُ الأرشيف'; }; tail -1 $O/archive-book.log
C15_PYTHON="$PY" node --no-warnings c15/archive.mjs > $O/archive.log 2>&1 || { grep -v '^PASS' $O/archive.log | tail -30 | cut -c1-500; bad 'أرشيفُ المتجر'; }; tail -1 $O/archive.log
# رسالةُ «وصلت دفعتك» بملفّها: يلزمها c16/hooks.py وc16/up.sh start
if [ -n "${C15_WHATSAPP:-}" ]; then node --no-warnings c15/whatsapp.mjs $O/whatsapp | tail -2 && "$PY" c15/whatsapp.py $O/whatsapp || bad 'ملفُّ وصلت دفعتك'; fi
[ -z "${C15_NODE_VERSION:-}" ] || bash c15/build.sh stop
[ -n "${C15_KEEP:-}" ] || bash c15/db.sh restore > /dev/null || bad 'إعادةُ القاعدة'
[ $fail = 0 ] && echo "PASS  c15 ($((SECONDS - t0))ث)" || echo "FAIL  c15 ($((SECONDS - t0))ث)"
exit $fail
