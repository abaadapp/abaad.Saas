#!/bin/bash
# طلباتُ Laravel التي راجعها C13 ولم تُدمج بعد: تُجمع محلّيًّا في فرعٍ لا يُدفع، فيُقارَن بها نصفُ Node ويُولَّد منها.
#   bash node-migration/laravel-pending.sh [اسمُ الفرع المحلّيّ]      بعد دمجها في main ومنه إلى فرع التكامل: لا يفعل شيئًا
set -euo pipefail
cd "$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"; B="${1:-local/next}"
# بترتيب الدمج في progress/MERGE-PLAN.md: 509 505 503 504 508 511 506 507 510 512
HEADS="326cbb3d8 6127183ec ae1f3e283 e867641a0 44e2c2ce1 a5b06fb45 01f0ebfdc 077b58a49 c4b246ae8 f515f0ace"
resolve() {
  local f=app/Http/Controllers/Admin/InstagramController.php x; x=$(mktemp -u)
  local blob; blob=$(git show "$1:$f" | python3 -c '
import re, sys
t = sys.stdin.read()
def pick(m):
    a, b = m.group(1), m.group(2)
    assert "$open && InstagramAutomations::available" in a and "AutomationAccounts::counts" in b, "غيرُ التعارض المعروف"
    return "                \x27can_link\x27 => $open,\n" + b.replace("=> InstagramAutomations::available", "=> $open && InstagramAutomations::available")
sys.stdout.write(re.sub(r"<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n", pick, t, flags=re.S))' | git hash-object -w --stdin)
  GIT_INDEX_FILE=$x git read-tree "$1"; GIT_INDEX_FILE=$x git update-index --cacheinfo "100644,$blob,$f"; GIT_INDEX_FILE=$x git write-tree; rm -f "$x"
}
C=$(git rev-parse HEAD); git fetch -q origin
for h in $HEADS; do
  git merge-base --is-ancestor $h $C && continue
  # #512 و#508 يكتبان السطرَ نفسَه من InstagramController::show: يبقى شرطُ #508 ومعه عدُّ #512. وأيُّ تعارضٍ غيره يوقف
  T=$(git merge-tree --write-tree --name-only $C $h) || { [ "$(sed -n '2,/^$/p' <<< "$T" | sed '/^$/d')" = app/Http/Controllers/Admin/InstagramController.php ] && T=$(resolve "${T%%$'\n'*}") || { echo "تعارضٌ عند $h"; exit 1; }; }
  C=$(git -c user.name=C13 -c user.email=c13@localhost commit-tree "$T" -p $C -p $h -m "local only: $h")
done
git branch -f "$B" $C; echo "$B = $(git rev-parse --short $C)  ($(git diff --name-only HEAD $C | wc -l) ملفًّا فوق HEAD)"
