#!/bin/bash
# C13 — one round of merges: every worker branch that moved, one commit each. Documents keep both sides; a code conflict stops the script and names the files.
cd "$(git rev-parse --show-toplevel)" || exit 1; git fetch -q origin
git ls-files -u | grep -q . && { echo "an earlier merge is not finished: resolve or abort it first"; exit 1; }
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "uncommitted changes: commit them before merging"; exit 1; }
for b in nodejs foundation c16-whatsapp t12-platform c1-validation c2-reports c3-console c4-settings c5-pos c6-invoices c7-finance c8-orders c9-website c10-auth-shell c11-purchases c12-platform-accounts c14-products c15-pdf ${EXTRA:-}; do
  r=origin/migration/$b; n=$(git rev-list --count HEAD..$r); [ "$n" = 0 ] && continue
  [[ " ${SKIP:-} " == *" $b "* ]] && { echo "$b LEFT OUT (+$n)"; continue; }
  git merge --no-ff --no-commit $r > /dev/null 2>&1; u=$(git diff --name-only --diff-filter=U)
  d=$(echo "$u" | grep -E '\.md$|\.gitignore$'); [ -n "$d" ] && python3 node-migration/c13/union.py $d && git add $d
  o=$(echo "$u" | grep -vE '\.md$|\.gitignore$' | grep .); [ -n "$o" ] && { echo "$b +$n CODE CONFLICT:"; echo "$o"; exit 1; }
  # Laravel's own code reaches this branch only from main. A worker's branch can carry an unmerged Laravel fix (C5's did on 2026-12-24): stop and say which files.
  l=$(git log --no-merges --format='%h %s' HEAD..$r --not origin/main -- . ':!node-migration' ':!.github' | cut -c1-120)
  [ -n "$l" ] && { echo "$b +$n CARRIES LARAVEL CHANGES THAT ARE NOT IN MAIN:"; echo "$l"; git merge --abort; exit 1; }
  git grep -qE '^(<<<<<<<|>>>>>>>) ' -- node-migration && { echo "$b: conflict markers left"; exit 1; }
  git commit -qm "C13: merge migration/$b ($(git rev-parse --short $r))" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"; echo "$b +$n $(git rev-parse --short $r)"
done
