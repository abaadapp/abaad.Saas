#!/bin/bash
# الفحصُ السريع: خمسُ دقائق حدًّا أعلى لكلّ مسار، والمساراتُ الثلاثة معًا كلٌّ على فتحته.
#   bash fast.sh sell|money|gate [قسم[:بادئات]]…       مثلًا: bash fast.sh gate c16:more-hook,go
# ما يُختار يتبدّل كلَّ مرّة (c13/budget.mjs)؛ والقسمُ المذكور يأخذ الوقتَ أوّلًا. والمرجعُ Laravel المجمَّد: لما لم يتغيّر حكمُه.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh" || exit 1
cd "$POC"; LANE="${1:-}"; shift; T0=$SECONDS; LIMIT="${FAST_LIMIT:-290}"; fail=0; mkdir -p results/fast
left() { echo $(( LIMIT - (SECONDS - T0) )); }
go() { # go <اسم> <أقصى ثوانٍ> <أمر…>
  local n=$1 max=$2 l; shift 2; l=$(left); [ "$l" -lt 15 ] && { echo "SKIP  $n — انتهى الوقت"; return; }; [ "$max" -gt "$l" ] && max=$l
  local t=$SECONDS; if timeout -k 5 "$max" "$@" > "results/fast/$n.log" 2>&1; then echo "PASS  $n ($((SECONDS - t))ث) $(grep -h '^FAST' "results/fast/$n.log" | tail -1)"
  else local r=$?; [ $r = 124 ] && echo "TIME  $n — قُطع عند ${max}ث، لا نتيجة" || { echo "FAIL  $n ($((SECONDS - t))ث)"; grep -E '^FAIL|✗|Error' "results/fast/$n.log" | head -8 | cut -c1-240; }; fail=1; fi; }
part() { local n=$1 s=$2; shift 2; go "$n" $((s + 60)) env FAST_SECONDS="$s" "$@"; }
export QUEUE_CONNECTION=database ABAAD_PAYMOB_BASE="http://127.0.0.1:$((ABAAD_NODE_PORT + 1000))"
for a in "$@"; do c=${a%%:*}; p=${a#*:}; [ "$p" = "$a" ] && p=''; case $c in c7) node c7/seed.mjs > /dev/null 2>&1; part "$c" 90 node c7/run-scenarios.mjs $p;; *) part "$c" 90 node $c/writes.mjs "$p" --quiet;; esac; done
case "$LANE" in
  sell) bash servers.sh start > /dev/null   # الطابورُ في القاعدة كالإنتاج، وPaymob بديلُه المحلّيّ
    part بيع 75 node c5/writes.mjs --quiet; part فواتير 60 node c6/writes.mjs --quiet ;;
  money) go أنواع 60 bash -c 'cd server && npx tsc --noEmit'; part مشتريات-ومصروفات 60 node c11/writes.mjs --quiet; go بذرة-الماليّة 40 node c7/seed.mjs; go ماليّة-وبنك 110 env FAST_SECONDS=15 node c7/run-scenarios.mjs bank ledger receivables payroll   # الوقتُ لكلّ ملفّ
    ;;
  gate) go مسارات 40 node c13/no_route.mjs; go باقات 90 node c13/plan_gate.mjs; go صلاحيات 90 node c11/matrix.mjs ;;
  *) echo 'bash fast.sh sell|money|gate [قسم[:بادئات]]…'; exit 2 ;;
esac
echo "$([ $fail = 0 ] && echo PASS || echo FAIL)  fast $LANE — $((SECONDS - T0))ث"; exit $fail
