#!/bin/bash
# T11 — واتساب والإشعارات وإنستقرام وصندوق المحادثات: مقارنة Laravel المرجعيّ بـAdonisJS على بيانات اصطناعيّة بلا أيّ اتّصال خارجيّ.
#   run.sh [اسم ملفّ النتيجة]   يفترض PostgreSQL وLaravel المعزولين شغّالين. يعيد إقلاع الخادمين مرّتين:
#     (١) بمتغيّرات META_* الاصطناعيّة (t11/env.sh) ⇒ المجموعات H O S T P C I D A R G
#     (٢) بمتغيّراتٍ فارغة ⇒ المجموعة E (منصّةٌ بلا سرٍّ ولا رمز: كلّ شيء مرفوض)
#   ثمّ يُعيد الخادمين إلى الوضع الافتراضيّ ويمسح بذور T11. T11_GROUPS يقصر التشغيل (تستعمله الطفرات)، T11_NO_RESTART=1 يتجاوز الإقلاع.
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/env.sh"
cd "$POC" || exit 1
NAME="${1:-t11-run}"
mkdir -p results
rm -f "results/${NAME}.json" "results/${NAME}-empty.json"
php t11/seed.php > /dev/null && php t11/oracle.php > /dev/null || { echo 'seed/oracle failed'; exit 1; }
E1=0; E2=0
(
  source "$POC/t11/env.sh"
  if [ -z "$T11_NO_RESTART" ]; then T4_SESSION_OWNER=laravel bash servers.sh stop-keep-db > /dev/null; T4_SESSION_OWNER=laravel bash servers.sh start > /dev/null; fi
  T11_GROUPS="${T11_GROUPS:-H,O,S,T,P,C,I,D,A,R,G,Q,PL,BL}" T11_OUT="${NAME}.json" node t11/run.mjs > "results/${NAME}.log" 2>&1
) ; E1=$?
if [ -z "$T11_GROUPS" ] && [ -z "$T11_NO_RESTART" ]; then
  (
    source "$POC/t11/env.sh"; export META_WHATSAPP_APP_SECRET="" META_WHATSAPP_VERIFY_TOKEN=""
    php t11/seed.php > /dev/null
    T4_SESSION_OWNER=laravel bash servers.sh stop-keep-db > /dev/null; T4_SESSION_OWNER=laravel bash servers.sh start > /dev/null
    T11_GROUPS=E T11_OUT="${NAME}-empty.json" node t11/run.mjs > "results/${NAME}-empty.log" 2>&1
  ); E2=$?
  php t11/seed.php --clean > /dev/null
  T4_SESSION_OWNER=laravel bash servers.sh stop-keep-db > /dev/null; T4_SESSION_OWNER=laravel bash servers.sh start > /dev/null
fi
python3 - "$POC/results/${NAME}.json" "$POC/results/${NAME}-empty.json" <<'PYEOF'
import json, sys, os
tot = fail = 0
for f in sys.argv[1:]:
    if not os.path.exists(f):
        if f.endswith('-empty.json') and os.environ.get('T11_GROUPS'): continue
        print('MISSING', f); fail += 1; continue
    d = json.load(open(f)); s = d['summary']; tot += s['total']; fail += s['failed']
    print(os.path.basename(f), s['total'], 'checks,', s['failed'], 'failed,', s['seconds'], 's')
    for x in d['failed'][:8]: print('  ✗', x['group'], x['name'][:100], json.dumps(x.get('detail'), ensure_ascii=False)[:260])
print('TOTAL', tot, 'FAILED', fail)
sys.exit(1 if fail else 0)
PYEOF
R=$?
# تنظيف بذور T11 دائمًا (حتى مع T11_GROUPS) كي لا تُسقط أوراكل غيرنا (t3b…)
php t11/seed.php --clean >/dev/null 2>&1
[ "$E1" = 0 ] && [ "$E2" = 0 ] && [ "$R" = 0 ]
