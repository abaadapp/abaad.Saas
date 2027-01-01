#!/bin/bash
# ما يسبق التركيب: معًا، وخمسُ دقائق حدًّا أعلى (قرارُ المالك). ما لم يكتمل فيها لم ينجح.
#   bash checks.sh server 1/2        نصفُ البيع والمال (كلُّ نصفٍ على جهاز)، والأنواعُ مع الأوّل; وبلا رقم: الكلّ          bash checks.sh screens 1/4    ربعُ الشاشات (كلُّ ربعٍ على جهاز)          bash checks.sh    الكلُّ هنا
#   البيعُ والمالُ والصلاحياتُ وعزلُ المتاجر على Node وحده، والأنواع، والشاشاتُ كلُّها
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"; LIMIT="${LIMIT:-300}"; L=$(mktemp -d); trap 'rm -rf "$L"' EXIT; T0=$SECONDS; names=(); pids=(); bad=0
(npm ci --no-audit --no-fund --silent & a=$!; (cd node-migration/server && npm ci --no-audit --no-fund --silent) & b=$!; wait $a && wait $b) || { echo "FAIL  npm ci"; exit 1; }
start() { local n=$1; shift; timeout -k 5 $((LIMIT - SECONDS + T0)) "$@" > "$L/${#names[@]}" 2>&1 & pids+=($!); names+=("$n"); }
W="${1:-all}"; case "$W" in all | server | screens) ;; *) echo "server, screens i/n, or nothing"; exit 1 ;; esac
if [ "$W" != screens ]; then
  # الأوراقُ بالمتصفّح الذي على الخادم (runtime الحزمة: chromium/)، لا بما على هذا الجهاز: بإصداره وبصمته
  if [ -z "${ABAAD_PDF_CHROMIUM:-}" ] && [ ! -d /opt/pw-browsers ]; then
    Z=698e182d4e1144476a76e1453057a7cd8b4a5532270ff8813942df620b02a802; curl -fsSL --retry 3 https://storage.googleapis.com/chrome-for-testing-public/159.0.8154.112/linux64/chrome-headless-shell-linux64.zip -o "$L/b.zip" && echo "$Z  $L/b.zip" | sha256sum -c --quiet && unzip -q "$L/b.zip" -d "$L/browser" || { echo "FAIL  the browser of the papers"; exit 1; }
    export ABAAD_PDF_CHROMIUM="$L/browser/chrome-headless-shell-linux64/chrome-headless-shell"
  fi
  # تُقرأ أرقامُ الأوراق من داخلها (sales-papers.test.mjs)
  command -v pdftotext > /dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq poppler-utils; } > /dev/null 2>&1 || { echo "FAIL  pdftotext is not here: the numbers of the papers cannot be read"; exit 1; }
  PART=; [ "$W" != server ] || PART="${2:-}"
  start "selling, money, permissions, isolation $PART" node node-migration/tests/run.mjs ${PART:+--part="$PART"}
  case "${PART:-1/1}" in 1/*) start 'types of the server' bash node-migration/tests/types.sh; start 'types of the screens' npx tsc --noEmit ;; esac
fi
if [ "$W" != server ]; then start "the screens ${2:-}" npx vitest run --testTimeout=20000 ${2:+--shard="$2"}; fi
for i in "${!pids[@]}"; do r=0; wait "${pids[$i]}" || r=$?; if [ $r = 0 ]; then echo "PASS  ${names[$i]}"; else bad=1; [ $r = 124 ] && echo "TIME  ${names[$i]}: not finished in $LIMIT seconds, so not passed" || { echo "FAIL  ${names[$i]}"; grep -aE -A8 '^ *(✖|×|FAIL)|error TS|AssertionError' "$L/$i" | head -60 | cut -c1-240; }; fi; done
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  checks, $((SECONDS - T0))s"; exit $bad
