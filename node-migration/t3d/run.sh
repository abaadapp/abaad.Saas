#!/bin/bash
# T3D — تشغيلٌ كامل: بذور T3 وT3C وT3D وثوابت T3B وT3C وT3D، إعادة تشغيل AdonisJS، ثمّ مقارنة المرتجع الجزئيّ وإلغاء الآجل بفاتورة والفترة المقفلة والتزامن. يخرج بـ1 عند أيّ فحص ساقط.
#   run.sh [اسم ملفّ النتيجة]      يفترض PostgreSQL وLaravel المعزولين شغّالين (servers.sh start)
#   T3D_GROUPS=P,C  يقصر التشغيل على مجموعاتٍ بعينها (تستعمله الطفرات)؛ T3D_NO_RESTART=1 يتجاوز إعادة تشغيل Node (يستعمله mutate.mjs وقد أعاد تشغيله)
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$POC/t4b/env.sh" || exit 1
cd "$POC" || exit 1
KEEP_AWAKE=""; command -v caffeinate >/dev/null 2>&1 && KEEP_AWAKE="caffeinate -i"
if [ -z "$T3D_NO_RESTART" ]; then
  for p in $(pgrep -f "node ace serve|bin/server.ts"); do
    c=$({ readlink "/proc/$p/cwd" 2>/dev/null || lsof -a -p "$p" -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-; })
    case "$c" in "$POC"/*) kill "$p" 2>/dev/null ;; esac
  done
  sleep 2
  (cd server && PORT="$ABAAD_NODE_PORT" T4_SESSION_OWNER=laravel exec nohup node ace serve > "$POC/results/t3d-adonis-serve.log" 2>&1 < /dev/null) > /dev/null 2>&1 &
  sleep 9
fi
php t3/seed.php > /dev/null && php t3c/seed.php > /dev/null && php t3d/seed.php > /dev/null && php t3b/oracle.php > /dev/null && php t3c/oracle.php > /dev/null && php t3d/oracle.php > /dev/null || { echo 'seed failed'; exit 1; }
rm -f results/t3d-results.json
$KEEP_AWAKE node t3d/run.mjs > "results/${1:-t3d-run}.log" 2>&1; E=$?; echo "run exit $E"
cp results/t3d-results.json "results/${1:-t3d-run}.json" || { echo "no results file"; exit 1; }
python3 - "$POC/results/${1:-t3d-run}.json" <<'PYEOF'
import json, sys
d = json.load(open(sys.argv[1])); s = d['summary']
print(s['total'], 'checks,', s['failed'], 'failed,', s['seconds'], 's', s['timing_ms'])
for f in d['failed'][:8]: print('  ✗', f['group'], f['name'][:100], json.dumps(f.get('detail'), ensure_ascii=False)[:260])
sys.exit(1 if s["failed"] else 0)
PYEOF
R=$?
[ "$E" = 0 ] && [ "$R" = 0 ]
