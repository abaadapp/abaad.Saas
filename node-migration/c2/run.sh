#!/bin/bash
# C2 — خطوة التقارير كاملةً على بيانات C2 الغنيّة: الخريطة والثوابت، المقارنة الدالّيّة، ثمّ HTTP لكلّ دور ولغة وملفّات CSV/XLSX. يخرج بـ1 عند أيّ فحصٍ ساقط ويطبعه.
#   bash c2/run.sh            (يلتقط القاعدة، يبذر، يختبر، ويعيدها كما كانت)
#   C2_KEEP=1 bash c2/run.sh  (القاعدة مبذورة من قبل وتبقى)   · C2_MUTANTS=1 يشغّل الطفرات أيضًا (دقائق كثيرة)
set -uo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; fail=0; mkdir -p results/c2
# links_c2.ts يستورد مكتبةَ C15، وأصنافُها تستعمل خصائص المُنشئ: تحتاج تحويلَ الأنواع لا نزعَها — فتُشغَّل به كلُّ أداةٍ وابنتُها
export NODE_OPTIONS="${NODE_OPTIONS:-} --experimental-transform-types"
grep -q "routes_c2" server/start/routes.ts || { echo "FAIL  c2: أسطرُ PROGRESS-C2 §8 غائبةٌ من server/start/routes.ts — طبّق c15/hooks.py ثمّ c2/hooks.py على نسخة الاختبار"; exit 1; }
[ -f server/start/links_c2.ts ] || echo "تنبيه  c2: صفوفُ روابط الدفع غير موصولة (C15 غائبٌ من الشجرة) — ستسقط فحوصُ ملفّ الطلبات لمتجر أ"
[ -n "${C2_KEEP:-}" ] || { bash c2/db.sh seed > results/c2/seed.log 2>&1 || { tail -20 results/c2/seed.log; echo "FAIL  c2: البذور"; bash c2/db.sh restore; exit 1; }; }
# ترتيبُ ما لا ORDER BY له يتبع خطّة PostgreSQL؛ مرجعُ Laravel مثبَّتٌ عليها في servers.sh فتُثبَّت هنا لـNode مثله (LARAVEL-DIFFERENCES، C2-2)
PGOPTIONS="-c enable_indexscan=off" bash servers.sh restart-node > /dev/null
node c2/map.mjs --check || fail=1
php c2/constants.php --check || fail=1
php c2/plain_parts.php --check || fail=1
node c2/fn.mjs --scale "${C2_SCALE:-1}" --jobs 4 > results/c2/fn.log 2>&1 || fail=1
grep -E "^FAIL|✗|^C2-FN" -A2 results/c2/fn.log | head -40
node --no-warnings c2/check_money.mjs || fail=1   # حسابٌ ثالث مستقلّ لمتجر سعود
node c2/http.mjs > results/c2/http.log 2>&1 || fail=1
grep -E "✗|^C2-HTTP|Error" results/c2/http.log | cut -c1-600 | head -40
if [ -n "${C2_MUTANTS:-}" ]; then node c2/mutate.mjs > results/c2/mutants.log 2>&1 || fail=1; grep -E "SURVIVED|^C2-MUTANTS" results/c2/mutants.log; fi
[ -n "${C2_KEEP:-}" ] || bash c2/db.sh restore > /dev/null || fail=1
[ -n "${C2_KEEP:-}" ] && bash servers.sh restart-node > /dev/null
[ $fail = 0 ] && echo "PASS  c2" || echo "FAIL  c2"
exit $fail
