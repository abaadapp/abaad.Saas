#!/bin/bash
# T5B — تشغيلٌ كامل: بذور T5 وT5B والثوابت، إعادة تشغيل AdonisJS، ثمّ مقارنة كتابة المخزون والمنتج بين Laravel وAdonisJS. يخرج بـ1 عند أيّ فحص ساقط.
#   run.sh [اسم ملفّ النتيجة]    يفترض PostgreSQL وLaravel المعزولين شغّالين (servers.sh start)
#   T5B_GROUPS=A,S  يقصر التشغيل على مجموعاتٍ (تستعمله الطفرات)؛ T5B_NO_RESTART=1 يتجاوز إعادة تشغيل Node (يستعمله mutate.mjs)
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/env.sh" || exit 1
cd "$POC" || exit 1
NAME="${1:-t5b-run}"
KEEP_AWAKE=""; command -v caffeinate >/dev/null 2>&1 && KEEP_AWAKE="caffeinate -i"
if [ -z "$T5B_NO_RESTART" ]; then
  php t5/oracle.php > /dev/null && php t5/seed.php > /dev/null && php t3b/oracle.php > /dev/null && php t5b/seed.php > /dev/null && php t5b/oracle.php > /dev/null && php t4/oracle.php > /dev/null || { echo 'seed failed'; exit 1; }
  T4_SESSION_OWNER=laravel bash servers.sh restart-node > /dev/null
fi
rm -f "results/${NAME}.json"
T5B_OUT="${NAME}.json" $KEEP_AWAKE node t5b/run.mjs > "results/${NAME}.log" 2>&1; E=$?
[ -z "$T5B_NO_RESTART" ] && [ -z "$T5B_GROUPS" ] && php t5/seed.php --clean > /dev/null
python3 - "$POC/results/${NAME}.json" <<'PYEOF'
import json, sys, os
f = sys.argv[1]
if not os.path.exists(f): print('MISSING', f); sys.exit(1)
d = json.load(open(f)); s = d['summary']
print(s['total'], 'checks,', s['failed'], 'failed,', s['seconds'], 's')
for x in d['failed'][:8]: print('  ✗', x['group'], x['name'][:100], json.dumps(x.get('detail'), ensure_ascii=False)[:260])
sys.exit(1 if s['failed'] else 0)
PYEOF
R=$?
[ "$E" = 0 ] && [ "$R" = 0 ]
