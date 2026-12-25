#!/bin/bash
# C1 — إثبات محرّك التحقّق أمام Laravel الحقيقيّ. يخرج بـ1 عند أيّ فرق ويطبع الفروق.
#   bash node-migration/c1/run.sh [--quick]        --regen: يعيد الجرد واللغة والإعلانات المولَّدة أوّلًا       --mutants: الطفرات بعده (طويل)
# يحتاج servers.sh start (لطبقة HTTP) وlibfaketime كي يتجمّد «الآن» في PHP: C1_FAKETIME_LIB، أو يُبنى من Nix المثبَّت إصداره إن وُجد.
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"
PIN=https://releases.nixos.org/nixos/26.05/nixos-26.05.16219.d2459b10f99a/nixexprs.tar.xz # إصدار PHP نفسه في cloud-bootstrap.sh
if [ -z "${C1_FAKETIME_LIB:-}" ]; then
  for l in /opt/abaad-harness/faketime/lib/libfaketime.so.1 /usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1; do [ -f "$l" ] && C1_FAKETIME_LIB=$l && break; done
  if [ -z "${C1_FAKETIME_LIB:-}" ] && command -v nix-build >/dev/null; then C1_FAKETIME_LIB="$(nix-build "$PIN" -A libfaketime --no-out-link)/lib/libfaketime.so.1"; fi
fi
[ -f "${C1_FAKETIME_LIB:-}" ] || { echo "C1: libfaketime غير موجود — حدّد C1_FAKETIME_LIB"; exit 1; }
export C1_FAKETIME_LIB
Q=1; [[ " $* " == *" --quick "* ]] && Q=0.3
mkdir -p c1/results; fail=0
step() { local n=$1; shift; if "$@" > "c1/results/$n.log" 2>&1; then echo "PASS c1/$n — $(tail -1 "c1/results/$n.log")"; else echo "FAIL c1/$n"; tail -40 "c1/results/$n.log" | cut -c1-600; fail=1; fi; }
php c1/seed.php > /dev/null || exit 1
trap 'php c1/seed.php --clean > /dev/null' EXIT
# البيئة الثانية: متجرٌ وصفٌّ ومستخدمٌ وإعداداتٌ ويومٌ آخر
LD_PRELOAD=$C1_FAKETIME_LIB FAKETIME='2028-03-04 08:00:00' C1_ENV=2 php c1/inventory.php > c1/results/inventory2.log || { echo 'FAIL c1/inventory2'; fail=1; }
if [[ " $* " == *" --regen "* ]]; then
  step inventory php c1/inventory.php; php c1/gen-lang.php
  step generate node c1/generate.mjs
fi
step fresh node c1/fresh.mjs
# مستقلّة بعضها عن بعض فتجري معًا؛ وكلٌّ يطبع في ملفّه ثمّ تُعرض بالترتيب
G=(prims units sites sets http)
g_prims() { C1_SCALE=$Q step prims node c1/prims.mjs; META_WHATSAPP_COUNTRY_CODE=971 C1_SCALE=$Q step prims-country node c1/prims.mjs waphone custphone; }
g_units() { step multipart node c1/multipart.mjs; step rules node c1/rule_unit.mjs; step api node c1/api_unit.mjs; step generated-env2 node c1/generated_env2.mjs; step mime node c1/mime.mjs; step attachment node c1/attachment.mjs; }
g_sites() { step sites node c1/parity.mjs --scale $Q; step generated node c1/parity.mjs --cached --generated; }
g_sets() { step sets node c1/parity.mjs --sets --scale $Q; }
g_http() { step http node c1/http.mjs $([ $Q = 1 ] && echo 300 || echo 60); step http-unit node c1/http_unit.mjs; }
pids=()
for g in "${G[@]}"; do ( trap - EXIT; "g_$g"; exit $fail ) > "c1/results/group-$g.log" 2>&1 & pids+=($!); done
for i in "${!G[@]}"; do wait "${pids[$i]}" || fail=1; cat "c1/results/group-${G[$i]}.log"; done
# مسار الاختبار الحيّ: حين يُشغَّل خادم Node بـC1_TEST_ROUTES=1 ومعه السطران في PROGRESS-C1 §8
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$ABAAD_NODE_PORT/__c1/validate/x/y")" = 401 ] && step http-live node c1/http.mjs --live
if [[ " $* " == *" --mutants "* ]]; then step mutants node c1/mutate.mjs; fi
exit $fail
