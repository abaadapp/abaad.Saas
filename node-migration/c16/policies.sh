#!/bin/bash
# C16 — قيدا تكلفة المخزون واستحقاق البوتيك في فاتورة الطلب الآليّ: سياستاهما ‎available: false‎ في شيفرة Laravel، فلا يبلغهما متجرٌ ولا سيناريو.
# تُفتحان في سجلَّي نسخة الاختبار هذه (laravel-ref والمولَّد)، تُشغَّل سيناريوهاتُهما على النظامين، ويعود الملفّان كما كانا مهما حدث.   bash c16/policies.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; P=laravel-ref/app/Support/AccountingPolicies.php; T=server/app/t11/gen/generated/classes/AccountingPolicies.ts; K=c16/results/policies.keep; mkdir -p $K
export T11_STUB_PORT="${T11_STUB_PORT:-8981}" C9_STUB_PORT="${C9_STUB_PORT:-8980}"
# نسخةٌ باقيةٌ من تشغيلٍ لم يكتمل هي الأصل
[ -f $K/php ] || { cp -p $P $K/php; cp -p $T $K/ts; }
trap 'cp -p $K/php $P; cp -p $K/ts $T; rm -rf $K; bash c16/up.sh node > /dev/null' EXIT
python3 - $P $T <<'PY'
import re, sys
for f, q in ((sys.argv[1], "'"), (sys.argv[2], '"')):
    t = open(f, encoding='utf-8').read()
    for k in ('invoice_stock', 'boutique_invoice_dues'):
        m = re.compile(r"available['\"](?: =>|,) *(false)").search(t, t.index(q + k + q + (' =>' if q == "'" else '')))
        t = t[:m.start(1)] + 'true' + t[m.end(1):]
    open(f, 'w', encoding='utf-8').write(t)
PY
bash c16/up.sh node > /dev/null; sleep 3 # opcache يرى الملفَّ المبدَّل
node c16/writes.mjs 'ledger سياسة' > c16/results/policies-run.log 2>&1; code=$?
# السياسةُ مفتوحةٌ حقًّا: قيدان للمخزون وللبوتيك المصنَّف
n=$(grep -c 'journal_entries+2' c16/results/policies-run.log)
[ $code = 0 ] && [ "$n" = 3 ] || { grep -v '^PASS' c16/results/policies-run.log | cut -c1-600; echo "FAIL  [c16] السياستان مفتوحتان — $n من 3 كتب قيدين"; exit 1; }
echo 'PASS  [c16] قيدا المخزون والبوتيك والسياستان مفتوحتان في النسختين — 4 سيناريوهات، 0 مختلف'
