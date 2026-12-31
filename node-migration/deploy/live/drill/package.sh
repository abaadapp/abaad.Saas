#!/bin/bash
# الحزمةُ الكاملةُ من هذا المستودع، بلا PHP: الكودُ والشاشاتُ والمكتباتُ وNode والمتصفّح.   bash package.sh <الخرج>
set -euo pipefail
O="$1"; H="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"; R="$(cd "$H/../.." && pwd)"; V="$R/node-migration/server"; mkdir -p "$O"
[ -d "$R/node_modules" ] || (cd "$R" && npm ci --no-audit --no-fund --silent) & a=$!; (cd "$V" && npm ci --no-audit --no-fund --silent) & b=$!
Z=698e182d4e1144476a76e1453057a7cd8b4a5532270ff8813942df620b02a802; (curl -fsSL --retry 3 https://storage.googleapis.com/chrome-for-testing-public/159.0.8154.112/linux64/chrome-headless-shell-linux64.zip -o /tmp/b.zip && echo "$Z  /tmp/b.zip" | sha256sum -c --quiet && unzip -q /tmp/b.zip -d /tmp/browser) & c=$!; wait $a; wait $b; wait $c
cd "$V"; node node_modules/vite/bin/vite.js build > /tmp/vite.log 2>&1 || { tail -20 /tmp/vite.log; exit 1; }
{ node scripts/prepare-lang.mjs && node scripts/prepare-manifest.mjs && node ace build; } > /tmp/app.log 2>&1 || { tail -30 /tmp/app.log; exit 1; }
cp -R build "$O/app"; rm -rf "${O:?}/app/public" "${O:?}/app/tmp"; cp -RL public "$O/app/public"; cp package-lock.json "$O/app/"; [ -d "$O/app/node_modules" ] || (cd "$O/app" && npm ci --omit=dev --no-audit --no-fund --silent)
mkdir -p "$O/runtime" "$O/tools"; cp "$(readlink -f "$(command -v node)")" "$O/runtime/node"; cp -R /tmp/browser/chrome-headless-shell-linux64 "$O/chromium"; cp -R "$H/github/data" "$O/data"
node "$H/github/ziggy.mjs" "$O/data/t4/data/ziggy.json" "$R/node-migration/manifest/routes.json"; node scripts/check-ziggy.mjs "$O/data/t4/data/ziggy.json" "$V/app"
cd "$H/production"; cp ./*.sh ./*.service phase2.conf node.env.template README.md "$O/"; rm -f "${O:?}/build.sh"; cp tools/* "$O/tools/"; cp -R nginx "$O/nginx"; git -C "$R" rev-parse HEAD > "$O/SOURCE_COMMIT"
cd "$O"; find . -type f ! -name SHA256SUMS -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS; du -sh "$O"
