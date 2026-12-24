#!/bin/bash
# C16 — يشغّل الخادمَين والبديلَين (Meta 8981، وما سواها 8980) لنسخةٍ طُبّقت عليها الخطّافات.   bash c16/up.sh [node]   (node: يعيد إقلاع Node وحده)
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
export T11_STUB_PORT="${T11_STUB_PORT:-8981}" C9_STUB_PORT="${C9_STUB_PORT:-8980}"
cd "$POC"; mkdir -p c16/results c9/results
curl -s -m 2 -o /dev/null http://127.0.0.1:$T11_STUB_PORT/__calls || { nohup node t11/stub.mjs > c16/results/stub.log 2>&1 < /dev/null & }
curl -s -m 2 -o /dev/null http://127.0.0.1:$C9_STUB_PORT/__calls || { nohup node c9/stub.mjs > c9/results/stub.log 2>&1 < /dev/null & }
export META_GRAPH_URL=http://127.0.0.1:$T11_STUB_PORT
[ -n "${C16_NODE_OPTIONS:-}" ] && export NODE_OPTIONS="$C16_NODE_OPTIONS" # إقلاعُ Node تحت الطفرات (c16/mutate.sh)
bash servers.sh "$([ "${1:-}" = node ] && echo restart-node || echo start)"
