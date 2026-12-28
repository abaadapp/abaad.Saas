#!/bin/bash
# حزمةُ الإنتاج من حزمة الاختبار المبنيّة نفسِها: الكودُ والتشغيلُ هما هما، بلا بذورٍ ولا كلمة مرور، ومعها متصفّحُ الأوراق المقيس. لا ينشر ولا يتّصل بخادم.
#   bash build.sh <مجلّدُ abaad-node-test> <مجلّدُ chrome-headless-shell-linux64> <مجلّدُ الخرج>
set -euo pipefail
T="$(cd "$1" && pwd)"; C="$(cd "$2" && pwd)"; mkdir -p "$3"; O="$(cd "$3" && pwd)"; H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; B="$O/abaad-node"
[ -e "$B" ] && { echo "يوجد من قبل: $B"; exit 1; }
mkdir -p "$B/tools"; cp -R "$T/app" "$T/runtime" "$B/"; mkdir "$B/data"; for d in "$T"/data/*; do [ "$(basename "$d")" = laravel-ref ] || cp -R "$d" "$B/data/"; done; cp "$T/SOURCE_COMMIT" "$B/"
cp -R "$C" "$B/chromium"; X="$B/chromium/chrome-headless-shell"; [ -f "$X.real" ] && mv "$X.real" "$X"
# المتصفّحُ نفسُه لا غلافٌ يشير إلى نسخةٍ على جهاز البناء
[ "$(head -c 4 "$X" | od -An -tx1 | tr -d ' ')" = 7f454c46 ] || { echo "chrome-headless-shell ليس برنامجًا"; exit 1; }
cp "$H"/{start.sh,background.sh,full.sh,guard.sh,install.sh,phase.sh,node.env.template,abaad-node.service,abaad-node-background.service,abaad-node-background-return.service,phase2.conf,README.md} "$B/"; cp "$H"/tools/* "$B/tools/"; cp -R "$H/nginx" "$B/nginx"
grep -rlE 'poc\.test' "$B/data" "$B/tools" && { echo "بياناتُ اختبارٍ في الحزمة"; exit 1; } || true
if find "$B" -not -path '*/node_modules/*' \( -name '.env' -o -name '*.pem' -o -name 'seed.sql' -o -name '*password*.txt' \) | grep .; then echo "ملفٌّ لا يخرج"; exit 1; fi
(cd "$B" && find app runtime data chromium tools nginx *.sh node.env.template abaad-node.service abaad-node-background.service abaad-node-background-return.service phase2.conf README.md SOURCE_COMMIT -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
tar -czf "$O/abaad-node.tgz" -C "$O" abaad-node; (cd "$O" && sha256sum abaad-node.tgz | tee abaad-node.tgz.sha256); du -sh "$B" "$O/abaad-node.tgz"
