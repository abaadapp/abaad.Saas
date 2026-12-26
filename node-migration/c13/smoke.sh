#!/bin/bash
# C13 — gate before a round is started: typecheck, route table, order audit, and one signed-in GET per registered page (no 500 allowed). A minute.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC/server"; fail=0
npx tsc --noEmit -p . > ../results/tsc.log 2>&1; n=$(grep -c 'error TS' ../results/tsc.log); [ "$n" = 0 ] && echo "PASS typecheck" || { echo "FAIL typecheck $n"; grep 'error TS' ../results/tsc.log | cut -c1-200 | head; fail=1; }
node ace list:routes --json > ../results/routes.json 2> ../results/routes.err || { echo "FAIL list:routes"; tail -5 ../results/routes.err; exit 1; }
cd ..; node c13/audit.mjs results/routes.json --json | node -e 'const o=JSON.parse(require("fs").readFileSync(0)); const a=o.duplicateRegistrations.length, b=o.shadowed.length; console.log(`${a||b?"FAIL":"PASS"} audit: ${a} registered twice, ${b} reach another route than in Laravel`); for (const x of [...o.duplicateRegistrations,...o.shadowed].slice(0,20)) console.log("  ",JSON.stringify(x)); process.exit(a||b?1:0)' || fail=1
node c13/smoke.mjs || fail=1
node t5/lang_build.mjs > results/t5lang.log 2>&1 && echo "PASS production build" || { echo "FAIL production build: $(tail -1 results/t5lang.log)"; fail=1; }
exit $fail
