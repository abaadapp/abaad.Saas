#!/bin/bash
# C15 — نسخةُ البناء: خطوطُها وأصنافُها وقوالبُها كاملة، ثمّ تُشغَّل من مجلّدٍ خارج المستودع بحزم الإنتاج وحدها وعزلِ Chromium مفتوحًا، وتُقارَن مساراتُ الورق منها.
#   bash c15/build.sh build|start|stop      (بعد start: ‎C15_NODE_VERSION=$(bash c15/build.sh version) node c15/http.mjs‎ وnode c15/portal.mjs)
set -uo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
B="${C15_BUILD_DIR:-$HOME/build-$ABAAD_POC_DB}"; cd "$POC"
case "${1:-}" in
  build)
    (cd server && node scripts/prepare-lang.mjs && node scripts/prepare-manifest.mjs && node ace build ${C15_BUILD_FLAGS:-}) > results/c15/build.log 2>&1 || { grep "error TS" results/c15/build.log; echo "FAIL  c15 build"; exit 1; }
    fail=0; for f in $(cd server/app/pdf && find fonts generated -name '*.ttf' -o -name '*.json'); do cmp -s "server/app/pdf/$f" "server/build/app/pdf/$f" || { echo "✗ ناقصٌ أو مختلف: $f"; fail=1; }; done
    for d in . engine native runtime generated/classes generated/views; do for f in server/app/pdf/$d/*.ts; do b=$(basename "$f" .ts); [ -f "server/build/app/pdf/$d/$b.js" ] || { echo "✗ لم يُترجَم: $d/$b"; fail=1; }; done; done
    echo "خطوط $(ls server/build/app/pdf/fonts | wc -l) · أصناف $(ls server/build/app/pdf/generated/classes/*.js | wc -l) · قوالب $(($(ls server/build/app/pdf/generated/views/*.js | wc -l) - 1))"
    [ $fail = 0 ] || { echo "FAIL  c15 build"; exit 1; }
    rm -rf "$B"; cp -r server/build "$B"; cp server/.env "$B/.env"; (cd "$B" && npm ci --omit=dev --no-audit --no-fund --silent) || { echo "FAIL  c15 npm ci"; exit 1; }
    [ -d "$B/node_modules/pdf-lib" ] || { echo "✗ pdf-lib ليست في حزم الإنتاج"; exit 1; }; echo "PASS  c15 build ($(du -sh "$B" | cut -f1))" ;;
  start)
    bash servers.sh start > /dev/null; pkill -f "ace serve" ; pkill -f "bin/server.ts"; sleep 1
    (cd "$B" && NODE_ENV=production PORT="$ABAAD_NODE_PORT" ABAAD_DATA_DIR="$POC" T4_SESSION_OWNER=laravel exec setsid nohup node bin/server.js > "$POC/results/build-serve.log" 2>&1 < /dev/null) & sleep 6
    echo "laravel $(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$ABAAD_LARAVEL_PORT/login") | build $(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$ABAAD_NODE_PORT/admin/reports/pdf")" ;;
  version) node -e 'console.log(require("crypto").createHash("md5").update(JSON.stringify(JSON.parse(require("fs").readFileSync(process.argv[1] + "/public/assets/.vite/manifest.json", "utf8")))).digest("hex"))' "$B" ;;
  stop) for p in $(pgrep -f "node bin/server.js"); do [ "$(readlink /proc/$p/cwd)" = "$B" ] && kill "$p"; done; sleep 2 ;;
  *) echo "usage: build.sh build|start|version|stop"; exit 2 ;;
esac
