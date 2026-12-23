#!/bin/bash
# C16 — يشغّل الخادمَين والبديلَين (Meta 8981، وما سواها 8980) لنسخةٍ طُبّقت عليها الخطّافات.   bash c16/up.sh [node]   (node: يعيد إقلاع Node وحده)
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p c16/results c9/results
curl -s -m 2 -o /dev/null http://127.0.0.1:8981/__calls || { nohup node t11/stub.mjs > c16/results/stub.log 2>&1 < /dev/null & }
curl -s -m 2 -o /dev/null http://127.0.0.1:8980/__calls || { nohup node c9/stub.mjs > c9/results/stub.log 2>&1 < /dev/null & }
export META_GRAPH_URL=http://127.0.0.1:8981
bash servers.sh "$([ "${1:-}" = node ] && echo restart-node || echo start)"
