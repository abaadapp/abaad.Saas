#!/bin/bash
# C16 — مساراتُ القسم على النسخة المبنيّة (npm run build) لا على خادم التطوير: ملفٌّ يُقرأ من المصدر ولا يدخل البناء يردّ 500 هنا وحده.
#   bash c16/built.sh      (≈ 3 دقائق؛ يلزمه bash c16/up.sh start قبله. يبني في results/ ويمحوه)
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; B="$POC/results/c16-build"; P=$ABAAD_NODE_PORT; mkdir -p c16/results
export T11_STUB_PORT="${T11_STUB_PORT:-8981}" C9_STUB_PORT="${C9_STUB_PORT:-8980}"
trap 'kill $S 2>/dev/null; rm -rf "$B"; bash servers.sh restart-node > /dev/null' EXIT
(cd server && npm run build --silent) > c16/results/build.log 2>&1 || { grep -v '^ *$' c16/results/build.log | tail -15; echo 'FAIL  [c16] البناءُ لم ينجح'; exit 1; }
rm -rf "$B"; mv server/build "$B"; ln -s "$POC/server/node_modules" "$B/node_modules"; cp server/.env "$B/.env"
# أداةُ المقارنة ترسل نسخةَ أصول Inertia «1» كما في التطوير؛ وفي البناء بصمةُ المانيفست
sed -i 's/defineConfig({/defineConfig({ assetsVersion: "1",/' "$B/config/inertia.js"
# على منفذ خادم التطوير نفسِه: يُوقَف ثمّ يعود عند الخروج
for p in $(pgrep -f 'ace serve|bin/server.ts'); do case "$(readlink /proc/$p/cwd)" in "$POC"/*) kill "$p" ;; esac; done; sleep 2
(cd "$B" && PORT=$P NODE_ENV=production MANIFEST_EVIDENCE_FILE= ABAAD_DATA_DIR="$POC" T4_SESSION_OWNER=laravel exec node bin/server.js > "$POC/c16/results/built.log" 2>&1) & S=$!
for i in $(seq 40); do curl -s -m 2 -o /dev/null "http://127.0.0.1:$P/webhooks/whatsapp" && break; sleep 1; done
fail=0; run() { node "$@" > c16/results/built-run.log 2>&1 && tail -1 c16/results/built-run.log || { grep -v '^PASS' c16/results/built-run.log | tail -20 | cut -c1-500; fail=1; }; }
run c16/headers.mjs; run c16/writes.mjs "verify,in,client,read,order,ledger,sa دليل,sa حزم,sa رابط" --quiet; run c16/pages.mjs /admin/integrations/instagram --quiet; run c16/pages.mjs 'جرس: معطّل' --quiet
exit $fail
