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
  if node ${TOOL:-c8/races.mjs} "$3" --rounds=${ROUNDS:-16} --node > "results/lock.log" 2>&1; then if [ -n "${SAME:-}" ]; then echo "متكافئة $n $(basename "$1") «$2»: لا فرقَ في كلّ «$3»"; else echo "✗ نجت  $n $(basename "$1") «$2» ($3)"; alive=$((alive+1)); fi; elif [ -n "${SAME:-}" ]; then echo "✗ قيل متكافئةٌ وليست: $n"; alive=$((alive+1)); else echo "قُتلت $n $(basename "$1") ← $(grep -m1 -A1 '^FAIL' results/lock.log | tr '\n' ' ' | cut -c1-200)"; fi
  cp "$POC/results/lock.bak" "$1"
}
ONLY=${1:-}
try $O/CollectOnDelivery.ts "s/'lockForUpdate',/'reorder',/g" 'ق'
TOOL=c8/deadlocks.mjs try $O/OrderTransition.ts "s/'lockForUpdate',/'reorder',/g" 'ممسوك: نقلُ'
try $O/CollectOnDelivery.ts "s/DB\.transaction\(/((f: any) => f())(/" 'ق'
TOOL=c8/deadlocks.mjs try $I/CustomerPayments.ts "s/'lockForUpdate',/'reorder',/g" 'ممسوك: '
try $O/OrderCorrection.ts "s/'lockForUpdate',/'reorder',/g" 'إلغاءان'
# ما يُقفل أوّلًا بترتيبٍ واحد (c8/deadlocks.mjs): كلُّ شرطٍ يختار قفلًا يُقلب فيقع الجمود
TOOL=c8/deadlocks.mjs; ROUNDS=10
C=$O/OrderCorrection.ts; L='(static async shelvesOf.*?)'
try $C "s/${L}if \(R\.t\(R\.call\(\\\$item, 'isCustom', \[\]\)\)\)/\${1}if (false)/s" 'ممسوك: إلغاءٌ parts'
try $C "s/${L}else if \(!R\.t\(R\.prop\(\\\$item, 'product_id'\)\) && R\.t\(R\.prop\(\\\$item, 'standalone_addon_id'\)\)\)/\${1}else if (false)/s" 'ممسوك: إلغاءٌ addon'
try $C "s/${L}else if \(R\.t\(R\.prop\(\\\$item, 'product_id'\)\)\)/\${1}else if (false)/s" 'ممسوك: إلغاءٌ items'
try $C "s/${L}if \(R\.t\(\\\$product\)\)/\${1}if (false)/s" 'ممسوك: إلغاءٌ recipe'
try $C "s/if \(F\.filled\(R\.prop\(\\\$order, 'coupon_code'\)\)\)/if (false)/" 'ممسوك: إلغاءٌ بكوبون'
try $O/TillRedemption.ts "s/(static async giveBack.*?)if \(R\.t\(R\.prop\(\\\$order, 'customer_id'\)\)\)/\${1}if (false)/s" 'ممسوك: ردُّ نقاط'
# وأقفالُ التحصيل واحدًا واحدًا
try $I/CustomerPayments.ts "s/(\[\\\$invoiceId\]\s*\),\s*)'lockForUpdate'/\${1}'reorder'/s" 'ممسوك: قبضٌ وفاتورتُه'
# والفهرسُ الفريد حين يسبق دخولٌ دخولًا: يُقرأ رابطُ السابق
try server/app/orders/support/portal.ts "s/if \(\(e as \{ code\?: string \}\)\.code !== '23505'\) throw e/throw e/" 'ممسوك: دخولان'
# متكافئتان: لا ينادي هذا الفرعَ من الصنف المولَّد إلّا القبضُ عند التسليم وصفُّ المتجر في يده (دليلُ الأولى يُشغَّل: c8/equivalents.mjs)؛ وقفلُ العميل بعده لا يُقرأ تحته شيءٌ يكتبه من لا يمسك المتجر
SAME=1 try $I/CustomerPayments.ts "s/(if \(R\.t\(\\\$askIfRepeated\)\) \{\s*await R\.call\(\s*R\.call\(Business\.query\(\)\.whereKey\(\\\$businessId\), )'lockForUpdate'/\${1}'reorder'/s" 'ممسوك: قبضٌ'
SAME=1 try $I/CustomerPayments.ts "s/(Customer\.query\(\)\.whereKey\(R\.prop\(\\\$customer, 'id'\)\), 'where', \[.*?\]\),\s*)'lockForUpdate'/\${1}'reorder'/s" 'ممسوك: قبضٌ'
# والتكلفةُ تُقرأ بعد قفل الرفّ (‎SaleLines::recost‎)
S=$O/SaleLines.ts; R='(async recost\(.*?)'
try $S "s/${R}if \(R\.t\(\(\\\$p = R\.at\(\\\$l, 'product'\) \?\? null\)\)\)/\${1}if (!R.t((\\\$p = R.at(\\\$l, 'product') ?? null)))/s" 'ممسوك: صنفٌ يُضاف'
try $S "s/${R}if \(R\.t\(R\.at\(\\\$l, 'has_recipe'\) \?\? false\)\)/\${1}if (!R.t(R.at(\\\$l, 'has_recipe') ?? false))/s" 'ممسوك: صنفٌ يُضاف'
try $S "s/${R}if \(!R\.t\(\\\$ids\)\)/\${1}if (R.t(\\\$ids))/s" 'ممسوك: صنفٌ يُضاف'
try $S "s/(L16: .*?)if \(R\.t\(\(\\\$p = R\.at\(\\\$l, 'product'\) \?\? null\)\)\)/\${1}if (!R.t((\\\$p = R.at(\\\$l, 'product') ?? null)))/s" 'ممسوك: صنفٌ يُضاف'
try $S "s/(async shelvesOf\(.*?)if \(\(R\.at\(\\\$l, 'product'\) \?\? null\) != null\)/\${1}if (false)/s" 'ممسوك: صنفٌ يُضاف'
bash servers.sh restart-node > /dev/null
echo "$([ $alive = 0 ] && echo PASS || echo FAIL)  [c8] طفراتُ الأقفال — $total: ناجية $alive"; [ $alive = 0 ]
