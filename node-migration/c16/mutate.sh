#!/bin/bash
# C16 — طفراتُ المولَّد (أو المكتوبِ بيد: C16_HAND=1) على خادم Node حيّ. يستبدل المولَّدَ بنسخةٍ مُطفَّرة في هذه النسخة من المجلّد ويعيده عند الانتهاء مهما حدث.   C16_SHARD=k/n bash c16/mutate.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; G=$([ -n "${C16_HAND:-}" ] && echo server/app/t11/gen || echo server/app/t11/gen/generated); K=c16/results/generated.keep; mkdir -p c16/results
[ -d $K ] || cp -r $G $K
back() { rm -rf $G; mv $K $G; unset NODE_OPTIONS; bash c16/up.sh node; }
trap back EXIT
M=server/app/t11/gen/generated/mutants.json; rm -f $M
if [ -n "${C16_HAND:-}" ]; then node c16/hand.mjs > c16/results/mutgen.log 2>&1; else bash c16/gen/generate.sh --mutants "$POC/$G" > c16/results/mutgen.log 2>&1; fi
[ -s $M ] || { tail -5 c16/results/mutgen.log; exit 1; }
export C16_MUT_PORT="${C16_MUT_PORT:-8991}"
export T11_STUB_PORT="${T11_STUB_PORT:-8981}" C9_STUB_PORT="${C9_STUB_PORT:-8980}"
NODE_OPTIONS="--import $POC/c16/mut_preload.mjs" bash c16/up.sh node
C16_NODE_OPTIONS="--import $POC/c16/mut_preload.mjs" node c16/mutate.mjs
