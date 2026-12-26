#!/bin/bash
# نسخةُ Node.js المتكاملة لخادمِ اختبارٍ مستقلّ، بلا PHP وبلا Laravel: يبني ويجمع ويحزم. لا ينشر ولا يتّصل بخادم.
#   bash build.sh <شجرةُ node-migration مجهّزة بـsetup.sh> <مجلّدُ الثوابت والبذرة> <مجلّدُ الخرج>
# المجلّدُ الثاني: data/<tN>/data/*.json وseed.sql (اصطناعيّةٌ كلُّها) وrobots.txt — انظر README §بناء الحزمة
set -euo pipefail
T="$(cd "$1" && pwd)"; D="$(cd "$2" && pwd)"; mkdir -p "$3"; O="$(cd "$3" && pwd)"; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
N=abaad-node-test; B="$O/$N"; rm -rf "$B"; mkdir -p "$B/config"
cd "$T/server"
[ -s public/assets/.vite/manifest.json ] || { echo "الواجهةُ غير مبنيّة: npx vite build في server/"; exit 1; }
grep -q '"resources/js/app.tsx"' public/assets/.vite/manifest.json
npm run build --silent > "$O/build.log" 2>&1 || { tail -20 "$O/build.log"; exit 1; }
cp -R build "$B/app"; rm -rf "$B/app/public"; cp -RL public "$B/app/public"; cp package-lock.json "$B/app/" 2>/dev/null || true
(cd "$B/app" && npm ci --omit=dev --no-audit --no-fund --silent)
cp -R "$D/data" "$B/data"; cp "$D/seed.sql" "$B/seed.sql"; L="$B/data/laravel-ref"; mkdir -p "$L/storage/app/public" "$L/storage/app/private" "$L/storage/framework"; ln -s ../../app/public "$L/public"; [ -f "$B/app/public/robots.txt" ] || cp "$D/robots.txt" "$B/app/public/"
node "$T/server/scripts/check-ziggy.mjs" "$B/data/t4/data/ziggy.json" "$T/server/app"
cp "$HERE"/{README.md,setup.sh,start.sh,laravel.env.example,abaad-node-test.service,abaad-node-test-background.service,abaad-node-test-scheduler.service,abaad-node-test-worker.service,nginx.conf} "$B/"; mkdir -p "$B/tools"; cp "$HERE"/{passwords,check,load}.mjs "$B/tools/"
mkdir -p "$B/runtime"; cp "$(command -v node)" "$B/runtime/node"
git -C "$T" rev-parse HEAD > "$B/SOURCE_COMMIT" 2>/dev/null || echo "${ABAAD_COMMIT:?}" > "$B/SOURCE_COMMIT"
if find "$B" -not -path '*/node_modules/*' \( -name '.env' -o -name '*.pem' -o -name 'pg-password.txt' -o -name 'test-user-password.txt' \) | grep -q .; then echo "ملفُّ سرٍّ في الحزمة"; exit 1; fi
tar -czf "$O/$N.tgz" -C "$O" "$N"; (cd "$O" && sha256sum "$N.tgz" | tee "$N.tgz.sha256"); du -sh "$B" "$O/$N.tgz"
