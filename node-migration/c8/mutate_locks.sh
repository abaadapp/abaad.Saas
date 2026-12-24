#!/bin/bash
# C8 — أللتزامن أسنان؟ كلُّ قفلٍ (وفحصٍ يُقرأ تحته) يُنزع من الشيفرة الجارية، ثمّ races.mjs يجب أن يسقط. يُعيد الملفَّ والخادمَ كما كانا.
#   bash c8/mutate_locks.sh [رقم الطفرة]
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; O=server/app/orders/generated/classes; I=server/app/invoices/generated/classes; alive=0; total=0; n=0
try() { # الملفّ، ما يُستبدل (perl)، سيناريوهاتُ التزامن
  n=$((n+1)); [ -n "${ONLY:-}" ] && [ "$ONLY" != "$n" ] && return; total=$((total+1))
  cp "$1" "$POC/results/lock.bak"; perl -0pi -e "$2" "$1"
  if cmp -s "$1" "$POC/results/lock.bak"; then echo "✗ الطفرة $n لا تطابق شيئًا: $1"; alive=$((alive+1)); return; fi
  bash servers.sh restart-node > /dev/null
  if node c8/races.mjs "$3" --rounds=16 --node > "results/lock.log" 2>&1; then echo "✗ نجت  $n $(basename "$1") «$2» ($3)"; alive=$((alive+1)); else echo "قُتلت $n $(basename "$1") ← $(grep -m1 -A1 '^FAIL' results/lock.log | tr '\n' ' ' | cut -c1-200)"; fi
  cp "$POC/results/lock.bak" "$1"
}
ONLY=${1:-}
try $O/CollectOnDelivery.ts "s/'lockForUpdate',/'reorder',/g" 'ق'
try $O/OrderTransition.ts "s/'lockForUpdate',/'reorder',/g" 'قبضٌ'
try $O/CollectOnDelivery.ts "s/DB\.transaction\(/((f: any) => f())(/" 'ق'
try $I/CustomerPayments.ts "s/'lockForUpdate',/'reorder',/g" 'قابضان'
try $O/OrderCorrection.ts "s/'lockForUpdate',/'reorder',/g" 'إلغاءان'
bash servers.sh restart-node > /dev/null
echo "$([ $alive = 0 ] && echo PASS || echo FAIL)  [c8] طفراتُ الأقفال — $total: ناجية $alive"; [ $alive = 0 ]
