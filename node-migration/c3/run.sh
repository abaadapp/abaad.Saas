#!/bin/bash
# C3 — كلُّ فحوص الأوامر المجدولة والطابور. يخرج بغير الصفر عند أيّ فحصٍ ساقط ويطبعه.   bash c3/run.sh [اسم السجلّ]     C3_DAYS=400 C3_FULL=--full (التقويم)
# لا يبدأ مجدولًا ولا عاملًا إلّا في فحص serve، على نسخةٍ له وحده بلا بريدٍ خارج الجهاز؛ وكلُّ ما يكتب يكتب في نسخٍ من قاعدة الفتحة (‎_tpl ثمّ _wN).
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC" && mkdir -p results; TS="$POC/server/node_modules/@poppinss/ts-exec/build/index.js"; fail=0
run() { local name="$1"; shift; "$@" > "results/c3-$name.log" 2>&1; local code=$?; grep -E '^(FAIL|   ✗|[0-9]+ checks)|Error' "results/c3-$name.log" | cut -c1-600; if [ $code -eq 0 ]; then echo "PASS  c3-$name"; else echo "FAIL  c3-$name  (results/c3-$name.log)"; tail -3 "results/c3-$name.log"; fail=1; fi; }
(cd server && node scripts/prepare-lang.mjs > /dev/null)
# القالب نسخةٌ من قاعدة الفتحة بـpg_dump (لا CREATE … TEMPLATE عليها: يلزمه قطعُ الخوادم المتّصلة بها)
psql -d postgres -qAtc "drop database if exists \"${ABAAD_POC_DB}_tpl\"" && psql -d postgres -qAtc "create database \"${ABAAD_POC_DB}_tpl\"" && "$PGBIN/pg_dump" "$ABAAD_POC_DB" --exclude-schema=fnd_base | psql -d "${ABAAD_POC_DB}_tpl" -q -v ON_ERROR_STOP=1 > results/c3-template.log 2>&1 || { echo "FAIL  c3-template"; tail -3 results/c3-template.log; exit 1; }
# بلا كنسٍ آليّ في النسخ: ترتيبُ استعلامٍ بلا ORDER BY هو ترتيبُ الصفوف على القرص، والكنسُ بين الجانبين يعيد استعمال الفراغ فيبدّله
psql -d "${ABAAD_POC_DB}_tpl" -qAtc "select format('alter table %I set (autovacuum_enabled = false);', tablename) from pg_tables where schemaname = 'public'" | psql -d "${ABAAD_POC_DB}_tpl" -q -v ON_ERROR_STOP=1 || { echo "FAIL  c3-template"; exit 1; }
[ "$1" = "--template" ] && exit 0
run inventory php c3/inventory.php --check
run constants node --import "$TS" c3/constants-check.mjs
run fn node --import "$TS" c3/fn.mjs
run scenarios node c3/run-scenarios.mjs --quiet
run queue-vectors node --import "$TS" c3/queue-vectors.mjs
run two-owners node --import "$TS" c3/two-owners.mjs
run serve node --import "$TS" c3/serve.mjs
run background node --import "$TS" c3/background.mjs
run backup node c3/backup.mjs
run handover-ln node c3/run-scenarios.mjs --handover ln --quiet
run handover-nl node c3/run-scenarios.mjs --handover nl --quiet
run schedule node --import "$TS" c3/schedule-check.mjs --days "${C3_DAYS:-400}" $C3_FULL
exit $fail
