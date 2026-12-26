#!/bin/bash
# C6 — يعيد توليد server/app/invoices/generated من نسخة Laravel المرجعيّة ثمّ ينسّقه.   bash c6/generate.sh [--check]  (يفشل إن خالف المودَعُ المولَّد)
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; [ ! -d c6/results/policies-kept ] || { echo "FAIL  c6: مختبرُ السياسات مفتوح — python3 c6/policies_lab.py off قبل التوليد"; exit 1; }; G=server/app/invoices/generated; T=${G}_check
[ "${1:-}" = --check ] || { php c6/transpile.php; (cd server && npx prettier --log-level warn --write app/invoices/generated); exit 0; }
mkdir -p "$T"; php c6/transpile.php --out "$PWD/$T"; (cd server && npx prettier --log-level warn --write app/invoices/generated_check)
diff -rq "$G" "$T" && echo 'PASS  c6 generated = source' || { echo 'FAIL  c6: المولَّد يخالف المودَع'; exit 1; }
