#!/bin/bash
# خادمُ الشاشات وحده. العاملُ والمجدولُ ليسا هنا: لهما وحدتُهما وقفلُهما في المرحلة 4
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; set -a; . config/node.env; set +a
export MALLOC_ARENA_MAX="${MALLOC_ARENA_MAX:-2}"; mkdir -p app/tmp
# الحارسُ يراقب هذه العمليّةَ نفسَها: exec يُبقي رقمَها
bash guard.sh $$ &
cd app
exec ../runtime/node ${ABAAD_NODE_FLAGS:---max-semi-space-size=4 --max-old-space-size=384} bin/server.js
