#!/bin/bash
# العاملُ والمجدولُ في عمليّةٍ واحدة. لا يبدأ إلّا بـconfig/background.env الذي يكتبه full.sh، والحارسُ (console/guard.ts) يرفض ما لم يُصرَّح به كلُّه
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; [ -f config/background.env ] || { echo "not given to Node: no config/background.env"; exit 1; }
set -a; . config/node.env; . config/background.env; set +a
[ "${ABAAD_NODE_READ_ONLY:-}${ABAAD_NODE_WRITE_SHOP:-}" = "" ] || { echo "refusing: Node is read-only, or held to one shop"; exit 1; }
export MALLOC_ARENA_MAX=2; cd app
exec ../runtime/node --max-semi-space-size=2 --max-old-space-size=220 --optimize-for-size ace.js node:background
