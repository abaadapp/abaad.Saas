#!/bin/bash
# C5 — طفرتا السياسة: ورقةُ C14 تقرؤها مطفأة، ومردودُ الصندوق يهمل قاعدةَ الورقة. كلٌّ يجب أن يُسقط policy.mjs. على نسخة اختبارٍ وحدها.
set -u; source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1; cd "$POC"; alive=0
try() { # الاسم · الملف · من · إلى · السيناريو
  cp "$2" "$2.keep"; F=$2 A=$3 B=$4 python3 -c 'import os;p=os.environ["F"];s=open(p).read();a=os.environ["A"];assert s.count(a)==1,a;open(p,"w").write(s.replace(a,os.environ["B"]))' || { mv "$2.keep" "$2"; echo "FAIL $1: السطرُ تغيّر"; alive=1; return; }
  local up out; up=$(bash c5/node-up.sh); out=$(node c5/policy.mjs "$5"); [ "$up" = "node 419" ] && grep -q '✗ \(boutique_settlement\|journal\|boutique_\)' <<<"$out" && echo "KILLED $1 — $(grep -c '^FAIL  policy' <<<"$out") سيناريو: $(grep -m1 '✗' <<<"$out" | cut -c1-200)" || { echo "ALIVE $1 ($up)"; tail -3 <<<"$out"; alive=1; }
  mv "$2.keep" "$2"
}
try 'السياسة تُقرأ مطفأة' server/app/products/support/boutique_report.ts "'accounting_policy.boutique_line_rounding'])" "'accounting_policy.off'])" /1/
try 'المردود يهمل قاعدة الورقة' server/app/pos/support/boutique_item.ts "sheet?.rounding ?? null)" "null)" settle-return
bash c5/node-up.sh; [ $alive = 0 ] && echo "PASS  [c5] طفرتا السياسة قُتلتا" || echo "FAIL  [c5] طفرةُ سياسةٍ حيّة"; exit $alive
