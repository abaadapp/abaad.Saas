#!/bin/bash
# خادمُ الشاشات على منفذٍ واحد. ملكُ root في /usr/local/lib/abaad-node، ولا تغيّره حزمة.   web.sh <المنفذ>
set -euo pipefail
H="${ABAAD_HOME:-/opt/abaad}"; B="$(readlink -f "$H/slots/$1")"; [ -f "$B/SOURCE_COMMIT" ] || { echo "no release for port $1"; exit 1; }
set -a; . "$H/config/node.env"
# ما يتبع الحزمةَ يُؤخذ من مجلّدها هي، لا من الإعداد: نسختان تعملان معًا لحظةَ التبديل
PORT="$1"; ABAAD_DATA_DIR="$B/data"; ABAAD_LARAVEL_ENV="$B/data/laravel-ref/.env"; ABAAD_PDF_CHROMIUM="$B/chromium/chrome-headless-shell"; ABAAD_RELEASE="$(head -c 40 "$B/SOURCE_COMMIT")"; MALLOC_ARENA_MAX="${MALLOC_ARENA_MAX:-2}"; set +a
cd "$B/app"; exec ../runtime/node ${ABAAD_NODE_FLAGS:---max-semi-space-size=4 --max-old-space-size=384} bin/server.js
