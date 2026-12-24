#!/bin/bash
# C16 — يعيد توليد server/app/t11/gen/generated من نسخة Laravel المرجعيّة بمولّد C15 (c15/gen) وفوقه رقعةُ C9 (c9/gen/emitter.patch) ورقعةُ C16 (c16.patch).
#   bash c16/gen/generate.sh [--check | --mutants مجلّد]     --check يفشل إن خالف المودَعُ المولَّد
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/env.sh" || exit 1
cd "$POC"; G=server/app/t11/gen/generated; W=c16/gen/work
mkdir -p $W
cp c15/gen/{Emitter,Program}.php $W/
# C15 زاد مفتاح ‎caught‎ في سطرٍ تبدّله رقعةُ C9 (‎R.fatal‎): يُعاد السطرُ كما تعرفه الرقعة. يُحذف هذا حين تُحدَّث c9/gen/emitter.patch
python3 - $W/Emitter.php <<'PY'
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
open(p, 'w', encoding='utf-8').write(s.replace(""".((\$this->p->cfg['caught'] ?? false) ? "err = R.caught(err)\\n" : '')""".replace('\\$', '$'), ''))
PY
for p in c9/gen/emitter.patch c16/gen/c16.patch; do patch -s -d $W -p1 < $p; done
if [ "${1:-}" = --check ]; then T=$(mktemp -d); php c16/gen/transpile.php --out "$T/now"; diff -rq "$T/now" "$G" && echo "PASS  c16 generated = source" || { echo "FAIL  c16: المولَّد يخالف المودَع"; exit 1; }
elif [ "${1:-}" = --mutants ]; then php c16/gen/transpile.php --mutants --out "$2"
else php c16/gen/transpile.php; fi
