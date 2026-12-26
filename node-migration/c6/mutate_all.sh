#!/bin/bash
# C6 — يستبدل server/app/invoices بنسخةٍ مُطفَّرة في هذه النسخة من المجلّد ويعيدها عند الانتهاء مهما حدث.   bash c6/mutate_all.sh [section|public|register|lab] [k/n]      C6_REACH=1: ما يُبلغ وحده
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; G=server/app/invoices; K=c6/results/invoices.keep; mkdir -p c6/results
[ -d $K ] && { rm -rf $G; mv $K $G; } # بقيت من تشغيلٍ قُتل
lab() { [ "${1:-}" != lab ] || python3 c6/policies_lab.py "$2" | tail -1; }; lab "${1:-}" off; lab "${1:-}" on # ما خلف السياسات: يُفتح في هذه النسخة وحدها ويُغلق عند الانتهاء
S="${1:-}"; bash c6/servers.sh start | tail -1
cp -r $G $K; back() { rm -rf $G; mv $K $G; unset NODE_OPTIONS; lab "$S" off; bash c6/servers.sh start > /dev/null; }; trap back EXIT
php c6/transpile.php --mutants > c6/results/mutgen.log 2>&1 || { tail -5 c6/results/mutgen.log; exit 1; }
node c6/instrument.mjs || exit 1
export C6_MUT_PORT=$((ABAAD_NODE_PORT + 7600)) ABAAD_PAYMOB_BASE="http://127.0.0.1:$((ABAAD_NODE_PORT + 1000))"
if [ "$S" = store ]; then rm -f c6/results/all-store-0.jsonl; node c6/store_intents.mjs --each; else node c6/mutate_all.mjs "$@"; fi
