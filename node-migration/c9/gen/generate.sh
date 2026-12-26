#!/bin/bash
# C9 — يعيد توليد server/app/website/front/generated من نسخة Laravel المرجعيّة بمولّد C15 (c15/gen) وفوقه emitter.patch.
#   bash c9/gen/generate.sh [--check]     --check يفشل إن خالف المودَعُ المولَّد
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/env.sh" || exit 1
cd "$POC"; G=server/app/website/front/generated; W=c9/gen/work
mkdir -p $W
if [ -f c9/gen/emitter.patch ] && [ "${KEEP_WORK:-}" = "" ]; then cp c15/gen/{Emitter,Program}.php $W/; patch -s -d $W -p1 < c9/gen/emitter.patch; fi
if [ "${1:-}" = --check ]; then T=$(mktemp -d); php c9/gen/transpile.php --out "$T/now"; diff -rq "$T/now" "$G" && echo "PASS  c9 generated = source" || { echo "FAIL  c9: المولَّد يخالف المودَع"; exit 1; }
else php c9/gen/transpile.php; fi
