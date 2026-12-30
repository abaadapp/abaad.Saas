#!/bin/bash
# ما يسبق التركيب: معًا، وخمسُ دقائق حدًّا أعلى (قرارُ المالك). ما لم يكتمل فيها لم ينجح.
#   bash checks.sh server            البيعُ والمالُ والأنواع          bash checks.sh screens 1/4    ربعُ الشاشات (كلُّ ربعٍ على جهاز)          bash checks.sh    الكلُّ هنا
#   البيعُ والمالُ والصلاحياتُ وعزلُ المتاجر على Node وحده، والأنواع، والشاشاتُ كلُّها
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"; LIMIT="${LIMIT:-300}"; L=$(mktemp -d); trap 'rm -rf "$L"' EXIT; T0=$SECONDS; names=(); pids=(); bad=0
(npm ci --no-audit --no-fund --silent & a=$!; (cd node-migration/server && npm ci --no-audit --no-fund --silent) & b=$!; wait $a && wait $b) || { echo "FAIL  npm ci"; exit 1; }
start() { local n=$1; shift; timeout -k 5 $((LIMIT - SECONDS + T0)) "$@" > "$L/${#names[@]}" 2>&1 & pids+=($!); names+=("$n"); }
W="${1:-all}"; case "$W" in all | server | screens) ;; *) echo "server, screens i/n, or nothing"; exit 1 ;; esac
if [ "$W" != screens ]; then
  start 'selling, money, permissions, isolation' node node-migration/tests/run.mjs
  start 'types of the server' bash node-migration/tests/types.sh
  start 'types of the screens' npx tsc --noEmit
fi
if [ "$W" != server ]; then start "the screens ${2:-}" npx vitest run --testTimeout=20000 ${2:+--shard="$2"}; fi
for i in "${!pids[@]}"; do r=0; wait "${pids[$i]}" || r=$?; if [ $r = 0 ]; then echo "PASS  ${names[$i]}"; else bad=1; [ $r = 124 ] && echo "TIME  ${names[$i]}: not finished in $LIMIT seconds, so not passed" || { echo "FAIL  ${names[$i]}"; grep -aE '^ *(✖|×|FAIL)|error TS|AssertionError' "$L/$i" | head -20 | cut -c1-240; }; fi; done
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  checks, $((SECONDS - T0))s"; exit $bad
