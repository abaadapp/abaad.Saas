#!/bin/bash
# C15 — يعيد توليد server/app/pdf/generated من نسخة Laravel المرجعيّة ثمّ ينسّقه. يفشل إن بقي ما لا مقابل له.
#   bash c15/generate.sh            bash c15/generate.sh --check   (يفشل إن خالف المودَع المولَّد)
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; G=server/app/pdf/generated
if [ "${1:-}" = --check ]; then T=$(mktemp -d); cp -r "$G" "$T/was"; fi
php c15/transpile.php
(cd server && npx prettier --log-level warn --write app/pdf/generated)
if [ "${1:-}" = --check ]; then diff -rq "$T/was" "$G" && echo "PASS  c15 generated = source" || { echo "FAIL  c15: المولَّد يخالف المودَع"; exit 1; }; fi
