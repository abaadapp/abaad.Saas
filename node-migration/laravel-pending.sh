#!/bin/bash
# طلباتُ Laravel التي راجعها C13 ولم تُدمج بعد: تُجمع محلّيًّا في فرعٍ لا يُدفع، فيُقارَن بها نصفُ Node ويُولَّد منها.
#   bash node-migration/laravel-pending.sh [اسمُ الفرع المحلّيّ]      بعد دمجها في main ومنه إلى فرع التكامل: لا يفعل شيئًا
set -euo pipefail
cd "$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"; B="${1:-local/next}"
# بترتيب الدمج في progress/MERGE-PLAN.md: 509 505 503 504 508 511 506 507 510
HEADS="326cbb3d8 6127183ec ae1f3e283 e867641a0 44e2c2ce1 a5b06fb45 01f0ebfdc 077b58a49 c4b246ae8"
C=$(git rev-parse HEAD); git fetch -q origin
for h in $HEADS; do
  git merge-base --is-ancestor $h $C && continue
  T=$(git merge-tree --write-tree $C $h) || { echo "تعارضٌ عند $h"; exit 1; }
  C=$(git -c user.name=C13 -c user.email=c13@localhost commit-tree "$T" -p $C -p $h -m "local only: $h")
done
git branch -f "$B" $C; echo "$B = $(git rev-parse --short $C)  ($(git diff --name-only HEAD $C | wc -l) ملفًّا فوق HEAD)"
