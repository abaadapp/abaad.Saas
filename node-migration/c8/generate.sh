#!/bin/bash
# C8 — يعيد توليد server/app/orders/generated من نسخة Laravel المرجعيّة ثمّ ينسّقه.   bash c8/generate.sh [--check]  (يفشل إن خالف المودَعُ المولَّد)
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; O=server/app/orders; T=${O}_check
[ "${1:-}" = --check ] || { php c8/transpile.php; (cd server && npx prettier --log-level warn --write app/orders/generated app/orders/portal/generated); exit 0; }
trap 'rm -rf "$POC/$T"' EXIT
mkdir -p "$T"; php c8/transpile.php --out "$PWD/$T"; (cd server && npx prettier --log-level warn --write app/orders_check)
diff -rq "$O/generated" "$T/orders" && diff -rq "$O/portal/generated" "$T/portal" && echo 'PASS  c8 generated = source' || { echo 'FAIL  c8: المولَّد يخالف المودَع'; exit 1; }
