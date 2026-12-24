#!/bin/bash
# C14 — طفراتُ شيفرة المحادثات المولَّدة على خادم Node حيّ، بأداة C16 (المولَّدُ المطفَّر ومنفذُ التحكّم) وبسيناريوهات C14. يعيد المولَّدَ كما كان مهما حدث.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/env.sh" || exit 1
cd "$POC"; G=server/app/t11/gen/generated; K=c14/results/generated.keep; mkdir -p c14/results
[ -d $K ] || cp -r $G $K
back() { rm -rf $G; mv $K $G; unset NODE_OPTIONS; bash c16/up.sh node; }
trap back EXIT
bash c16/gen/generate.sh --mutants "$POC/$G" > c14/results/mutgen.log 2>&1
[ -s $G/mutants.json ] || { tail -5 c14/results/mutgen.log; exit 1; }
export C16_MUT_PORT="${C16_MUT_PORT:-8991}" T11_STUB_PORT="${T11_STUB_PORT:-8981}" C9_STUB_PORT="${C9_STUB_PORT:-8980}"
NODE_OPTIONS="--import $POC/c16/mut_preload.mjs" bash c16/up.sh node
node c14/conversations/mutate.mjs "$@"
