#!/bin/bash
#   bash start.sh          يشغّل الخادم في المقدّمة      bash start.sh check     يفحصه وهو يعمل
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; set -a; . config/node.env; set +a
if [ "${1:-}" = check ]; then exec runtime/node tools/check.mjs; fi
cd app; mkdir -p tmp; exec ../runtime/node bin/server.js
