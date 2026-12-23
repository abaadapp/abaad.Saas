#!/bin/bash
# T3 — تشغيلٌ كامل: يعيد بيانات التجربة إلى حالها الأولى، يعيد تشغيل AdonisJS (لا يعيد التحميل تلقائيًّا)، يطابق دوالّ الحساب بمتّجهات PHP، ثمّ يقارن البيع.
#   run.sh [اسم ملفّ النتيجة]      يفترض PostgreSQL وLaravel المعزولين شغّالين (servers.sh start)
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/t4b/env.sh" || exit 1
cd "$POC" || exit 1
# على macOS يمنع النوم أثناء القياس؛ على Linux (CI) لا يوجد caffeinate
KEEP_AWAKE=""; command -v caffeinate >/dev/null 2>&1 && KEEP_AWAKE="caffeinate -i"
for p in $(pgrep -f "node ace serve|bin/server.ts"); do
  c=$({ readlink "/proc/$p/cwd" 2>/dev/null || lsof -a -p "$p" -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-; })
  case "$c" in "$POC"/*) kill "$p" 2>/dev/null ;; esac
done
sleep 2
# الصدفة الفرعيّة نفسها تُفصل عن مخرج السكربت — وإلّا بقي من ينتظر السكربت معلّقًا ما دام الخادم حيًّا
(cd server && PORT="$ABAAD_NODE_PORT" T4_SESSION_OWNER=laravel exec nohup node ace serve > "$POC/results/t3-adonis-serve.log" 2>&1 < /dev/null) > /dev/null 2>&1 &
sleep 9
php t3/seed.php > /dev/null || { echo 'seed failed'; exit 1; }
node t3/vectors.mjs > results/t3-vectors.json; V=$?; echo "vectors exit $V"
rm -f results/t3-results.json   # نتيجةٌ قديمة لا تُنسخ إن سقط التشغيل قبل أن يكتب
$KEEP_AWAKE node t3/run.mjs > "results/${1:-t3-run}.log" 2>&1; E=$?; echo "run exit $E"
cp results/t3-results.json "results/${1:-t3-run}.json" || { echo "no results file"; exit 1; }
python3 - "$POC/results/${1:-t3-run}.json" <<'EOF'
import json, sys
d = json.load(open(sys.argv[1])); s = d['summary']
print(s['total'], 'checks,', s['failed'], 'failed,', s['seconds'], 's', s['timing_ms'])
for f in d['failed'][:8]: print('  ✗', f['group'], f['name'][:100], json.dumps(f['detail'], ensure_ascii=False)[:260])
sys.exit(1 if s['failed'] else 0)
EOF
R=$?
[ "$V" = 0 ] && [ "$E" = 0 ] && [ "$R" = 0 ]
