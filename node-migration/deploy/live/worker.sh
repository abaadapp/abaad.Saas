#!/bin/bash
# الطابورُ والمواعيدُ كلُّها في عمليّةٍ واحدة. ملكُ root، ولا تغيّره حزمة. والحارسُ (console/guard.ts) يرفض ما لم يُصرَّح به كلُّه، وقفلٌ في القاعدة يمنع ثانيًا
set -euo pipefail
H="${ABAAD_HOME:-/opt/abaad}"; B="$(readlink -f "$H/current")"; [ -f "$B/SOURCE_COMMIT" ] || { echo "no release"; exit 1; }
set -a; . "$H/config/node.env"; . "$H/config/worker.env"
PORT=3333   # لا يفتحه: يطلبه فحصُ الإعداد وحده (start/env.ts)
ABAAD_DATA_DIR="$B/data"; ABAAD_LARAVEL_ENV="$B/data/laravel-ref/.env"; ABAAD_PDF_CHROMIUM="$B/chromium/chrome-headless-shell"; ABAAD_RELEASE="$(head -c 40 "$B/SOURCE_COMMIT")"; MALLOC_ARENA_MAX=2; set +a
[ "${ABAAD_NODE_READ_ONLY:-}${ABAAD_NODE_WRITE_SHOP:-}" = "" ] || { echo "refusing: Node is read-only, or held to one shop"; exit 1; }
cd "$B/app"; exec ../runtime/node --max-semi-space-size=2 --max-old-space-size=220 --optimize-for-size ace.js node:background
