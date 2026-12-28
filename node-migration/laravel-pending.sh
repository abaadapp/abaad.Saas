#!/bin/bash
# طلباتُ Laravel التي راجعها C13 ولم تُدمج بعد: تُجمع محلّيًّا في فرعٍ لا يُدفع، فيُقارَن بها نصفُ Node ويُولَّد منها.
#   bash node-migration/laravel-pending.sh [اسمُ الفرع المحلّيّ]      بعد دمجها في main ومنه إلى فرع التكامل: لا يفعل شيئًا
# والتعارضُ المعروف يحلّه laravel-pending-resolve.py، وأيُّ تعارضٍ غيره يوقف.
set -euo pipefail
cd "$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"; B="${1:-local/next}"
# بترتيب الدمج في progress/MERGE-PLAN.md: 509 505 503 504 508 511 506 507 510 512 513
HEADS="326cbb3d8 6127183ec ae1f3e283 e867641a0 44e2c2ce1 a5b06fb45 01f0ebfdc 077b58a49 c4b246ae8 f515f0ace 58d5dc363"
resolve() { # شجرةٌ بعلاماتها، ثمّ الملفّاتُ المتعارضة
  local tree=$1 f blob; shift; export GIT_INDEX_FILE; GIT_INDEX_FILE=$(mktemp -u); git read-tree "$tree"
  for f in "$@"; do blob=$(git show "$tree:$f" | python3 node-migration/laravel-pending-resolve.py "$f" | git hash-object -w --stdin) || return 1; git update-index --cacheinfo "100644,$blob,$f"; done
  git write-tree; rm -f "$GIT_INDEX_FILE"
}
C=$(git rev-parse HEAD); git fetch -q origin
for h in $HEADS; do
  git merge-base --is-ancestor $h $C && continue
  T=$(git merge-tree --write-tree --name-only --no-messages $C $h) || { mapfile -t P <<< "$T"; T=$(resolve "${P[@]}") || { echo "تعارضٌ عند $h: ${P[*]:1}"; exit 1; }; }
  C=$(git -c user.name=C13 -c user.email=c13@localhost commit-tree "$T" -p $C -p $h -m "local only: $h")
done
git branch -f "$B" $C; echo "$B = $(git rev-parse --short $C)  ($(git diff --name-only HEAD $C | wc -l) ملفًّا فوق HEAD)"
