#!/bin/bash
# T5A — تشغيلٌ كامل: بذور T5 والثوابت، ثمّ (1) مقارنة بوضع الترتيب bytes (يطابق المرجع المحلّيّ بلا intl) و(2) وضع collator (الإنتاج) مقابل PHP ذي intl.
#   run.sh [اسم ملفّ النتيجة]     يفترض PostgreSQL وLaravel المعزولين شغّالين (servers.sh start)
#   T5A_GROUPS=I,P  يقصر التشغيل على مجموعاتٍ (تستعمله الطفرات)؛ T5A_NO_RESTART=1 يتجاوز إعادة تشغيل Node (يستعمله mutate.mjs)
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/env.sh" || exit 1
cd "$POC" || exit 1
NAME="${1:-t5a-run}"
KEEP_AWAKE=""; command -v caffeinate >/dev/null 2>&1 && KEEP_AWAKE="caffeinate -i"
# المرجع المحلّيّ يرتّب بـCollator إن كان php (الذي يشغّل Laravel) فيه intl (CI) وإلّا strcmp (بايتات)
if php -r 'exit(class_exists("Collator") ? 0 : 1);' 2>/dev/null; then REF_INTL=1; else REF_INTL=0; fi
FIRST_SORT=bytes; [ "$REF_INTL" = 1 ] && FIRST_SORT=collator
echo "reference php: $(php -v | head -1 | cut -c1-40) | intl=$REF_INTL ICU=$(php -r 'echo defined("INTL_ICU_VERSION") ? INTL_ICU_VERSION : "none";') | first-run sort=$FIRST_SORT | node ICU=$(node -p process.versions.icu)" > "results/${NAME}-env.txt"
if [ -z "$T5A_NO_RESTART" ]; then
  php t5/oracle.php > /dev/null && php t5/seed.php > /dev/null || { echo 'seed failed'; exit 1; }
  T5_SORT_ORDER=$FIRST_SORT T4_SESSION_OWNER=laravel bash servers.sh restart-node > /dev/null
fi
rm -f "results/${NAME}.json"
T5_SORT_ORDER=$FIRST_SORT T5A_OUT="${NAME}.json" $KEEP_AWAKE node t5a/run.mjs > "results/${NAME}.log" 2>&1; E=$?
E2=0
if [ -z "$T5A_NO_RESTART" ] && [ -z "$T5A_GROUPS" ]; then
  T4_SESSION_OWNER=laravel bash servers.sh restart-node > /dev/null   # الوضع الافتراضيّ = collator
  T5A_GROUPS=C T5A_OUT="${NAME}-collator.json" node t5a/run.mjs > "results/${NAME}-collator.log" 2>&1; E2=$?
  node t5a/collator_check.mjs > "results/${NAME}-collator-vectors.txt" 2>&1; E3=$?
else E3=0; fi
[ -z "$T5A_NO_RESTART" ] && [ -z "$T5A_GROUPS" ] && php t5/seed.php --clean > /dev/null   # لا يبقى الفرع الثالث ولا أصناف T5 لاختبارات T4 التالية
python3 - "$POC/results/${NAME}.json" "$POC/results/${NAME}-collator.json" <<'PYEOF'
import json, sys, os
tot = fail = 0
for f in sys.argv[1:]:
    if not os.path.exists(f):
        if f.endswith('-collator.json') and os.environ.get('T5A_GROUPS'): continue
        print('MISSING', f); fail += 1; continue
    d = json.load(open(f)); s = d['summary']; tot += s['total']; fail += s['failed']
    print(os.path.basename(f), s['total'], 'checks,', s['failed'], 'failed,', s['seconds'], 's')
    for x in d['failed'][:8]: print('  ✗', x['group'], x['name'][:100], json.dumps(x.get('detail'), ensure_ascii=False)[:260])
print('TOTAL', tot, 'FAILED', fail)
sys.exit(1 if fail else 0)
PYEOF
R=$?
cat "results/${NAME}-env.txt" "results/${NAME}-collator-vectors.txt" 2>/dev/null | head -4
[ "$E" = 0 ] && [ "$E2" = 0 ] && [ "$E3" = 0 ] && [ "$R" = 0 ]
