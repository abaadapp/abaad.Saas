#!/bin/bash
# T11W — مسارات الكتابة (الموظّفون وإعدادات واتساب/إنستقرام) بطريقة T3C. يفترض PostgreSQL وLaravel شغّالَين؛ يعيد إقلاع AdonisJS (T4_SESSION_OWNER=laravel).
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/env.sh" || exit 1
cd "$POC" || exit 1
NAME="${1:-t11w-run}"
[ "$T11W_GUIDED" = 1 ] && export WHATSAPP_GUIDED_ORDERS_BUSINESSES=1,5
php t11/oracle.php > /dev/null; php t11/seed.php > /dev/null && php t3/seed.php > /dev/null && php t3c/seed.php > /dev/null || { echo 'seed failed'; exit 1; }
if [ -z "$T11W_NO_RESTART" ]; then
  ( source "$POC/t11/env.sh"; T4_SESSION_OWNER=laravel bash servers.sh stop-keep-db > /dev/null; T4_SESSION_OWNER=laravel bash servers.sh start > /dev/null )
fi
( source "$POC/t11/env.sh"; trap 'php t11/seed.php --clean >/dev/null 2>&1' EXIT; T11W_OUT="${NAME}.json" $(command -v caffeinate >/dev/null && echo 'caffeinate -i') node t11/runw.mjs > "results/${NAME}.log" 2>&1 ); E=$?
python3 - "$POC/results/${NAME}.json" <<'PYEOF'
import json, sys
d = json.load(open(sys.argv[1])); s = d['summary']
print(s['total'], 'checks,', s['failed'], 'failed,', s['seconds'], 's')
for f in d['failed'][:10]: print('  ✗', f['group'], f['name'][:100], json.dumps(f.get('detail'), ensure_ascii=False)[:300])
PYEOF
