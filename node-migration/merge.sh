#!/usr/bin/env bash
# Every session merges its own work into Node, in turn, without waiting for another session (owner, 2026-12-30, DEC-007).
#
#   bash node-migration/merge.sh            merges the branch you stand on, already pushed
#   bash node-migration/merge.sh --dry      the same checks, no merge
#
# Merges into migration/integration ONLY. That changes nothing for the shops: what they use changes when the owner
# installs a package. In turn: who finishes first goes in first. When somebody went in meanwhile, the work is put on top
# of theirs, checked again and sent again, by itself. Five minutes at most for the checks of one turn: about one as a
# rule, about four when a file changed that every screen reads.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"; TARGET=migration/integration; DRY=${1:-}; LIMIT=300
B=$(git branch --show-current); say() { echo "[merge] $*"; }; stop() { echo "[merge] STOPPED: $*" >&2; exit 1; }
case "$B" in '' | main | "$TARGET") stop "stand on your own branch, not on '${B:-no branch}'" ;; esac
[ -x /opt/abaad-harness/node/bin/node ] && export PATH="/opt/abaad-harness/node/bin:$PATH"
# Work that waits for the owner: a HOLD file beside its package names him and the reason. Checked as often as wanted, never sent
held=$(git ls-files "node-migration/deploy/*/HOLD"); [ -z "$held" ] || [ "$DRY" = --dry ] || stop "held for the owner: $held. $(head -1 $held)"
git diff --quiet HEAD -- || stop "there are changes that are not committed"
git fetch -q origin "+refs/heads/$B:refs/remotes/origin/$B" "+refs/heads/$TARGET:refs/remotes/origin/$TARGET" || stop "push the branch first: git push -u origin $B"
[ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$B")" ] || stop "origin/$B is not what stands here: push first"

ROOT=$PWD; W=$(mktemp -d "${TMPDIR:-/tmp}/abaad-merge-XXXX"); L=$W.log; mkdir -p "$L"; pids=()
clean() { for p in "${pids[@]:-}"; do [ -n "$p" ] && kill "$p" 2> /dev/null || true; done; rm -f "$W/node_modules" "$W/node-migration/server/node_modules" 2> /dev/null || true; git worktree remove --force "$W" 2> /dev/null || true; rm -rf "$W" "$L"; }
trap clean EXIT; trap 'exit 130' INT TERM
git worktree add -q --detach "$W" "origin/$TARGET"

# The packages: those that are here already when the list is the same, otherwise installed
packages() { # <folder>
  local d=$1; rm -rf "$W/$d/node_modules"
  if [ -d "$ROOT/$d/node_modules" ] && cmp -s "$ROOT/$d/package-lock.json" "$W/$d/package-lock.json"; then ln -s "$ROOT/$d/node_modules" "$W/$d/node_modules"; else (cd "$W/$d" && npm ci --no-audit --no-fund --silent); fi; }
# A check is known by its name and by everything it reads: passed once on the same files, it is not run again in the next turn
declare -A passed; key() { local n=$1; shift; echo "$n $(for p in "$@"; do git -C "$W" rev-parse "HEAD:$p" 2> /dev/null || echo -; done | tr '\n' ' ')"; }
start() { local n=$1 k=$2; shift 2; [ -n "${passed[$k]:-}" ] && { say "  same  $n: passed in the turn before, nothing it reads has changed"; return; }; keys+=("$k"); (cd "$W/${DIR:-.}" && exec timeout -k 5 $((LIMIT - SECONDS + T0)) "$@") > "$L/$n" 2>&1 & pids+=($!); names+=("$n"); }
wait_all() { local bad=0 i r; for i in "${!pids[@]}"; do r=0; wait "${pids[$i]}" || r=$?
    if [ $r = 0 ]; then say "  ok    ${names[$i]}"; passed[${keys[$i]}]=1; elif [ $r = 124 ]; then say "  TIME  ${names[$i]}: not finished in five minutes, so not passed"; bad=1; else say "  FAIL  ${names[$i]}"; grep -E '^ *(✖|×|FAIL)|error TS' "$L/${names[$i]}" | head -15 | cut -c1-240; bad=1; fi; done; pids=(); names=(); keys=(); return $bad; }

for turn in 1 2 3 4 5 6; do
  git fetch -q origin "+refs/heads/$TARGET:refs/remotes/origin/$TARGET"; base=$(git rev-parse "origin/$TARGET")
  git merge-base --is-ancestor HEAD "$base" && { say "already in Node: $B"; exit 0; }
  git -C "$W" checkout -q --detach -f "$base"; T0=$SECONDS; names=(); keys=()
  say "turn $turn: $B on top of $(git log -1 --format='%h %s' "$base" | cut -c1-90)"
  git -C "$W" merge -q --no-ff -m "Merge $B into Node" "$(git rev-parse HEAD)" > "$L/merge" 2>&1 || { git -C "$W" diff --name-only --diff-filter=U | sed 's/^/          /'; stop "the same lines were changed by somebody before you. In your branch: git merge origin/$TARGET, solve these files with both meanings kept, push, run this again"; }
  changed=$(git -C "$W" diff --name-only "$base" HEAD)
  if grep -qE '^database/migrations/|/up\.sql$' <<< "$changed" && ! grep -qx 'node-migration/tests/world/schema.sql' <<< "$changed"; then stop "the shape of the database changes and node-migration/tests/world/schema.sql does not: bring it up to date"; fi
  packages .; packages node-migration/server
  DIR=. start 'selling, money, permissions, isolation' "$(key server node-migration lang resources)" node node-migration/tests/run.mjs
  DIR=. start 'types of the server' "$(key types node-migration resources)" bash node-migration/tests/types.sh
  DIR=. start 'types of the screens' "$(key screens-types resources package-lock.json tsconfig.json)" npx tsc --noEmit
  good=1; wait_all || good=0
  ui=$(git -C "$W" diff --name-only --diff-filter=d "$base" HEAD -- resources/js tests/js | grep -E '\.(ts|tsx)$' || true)
  if [ $good = 1 ] && [ -n "$ui" ]; then DIR=. start 'the screens that changed' "$(key "screens $(sha1sum <<< "$ui")" resources tests/js lang package-lock.json vitest.config.ts)" npx vitest related --run --passWithNoTests --maxWorkers="$(nproc)" $ui; wait_all || good=0; fi
  [ $good = 1 ] || stop "not merged. Nothing was sent"
  say "checked in $((SECONDS - T0))s"
  [ "$DRY" = --dry ] && { say "dry: not sent"; exit 0; }
  if git -C "$W" push -q origin "HEAD:refs/heads/$TARGET" 2> "$L/push"; then say "MERGED into Node: $(git -C "$W" log -1 --format='%h %s')"; exit 0; fi
  git fetch -q origin "+refs/heads/$TARGET:refs/remotes/origin/$TARGET"
  [ "$(git rev-parse "origin/$TARGET")" != "$base" ] || { cat "$L/push" >&2; stop "the push was refused, and nobody went in meanwhile"; }
  say "somebody went in first: again, on top of their work"
done
stop "six turns and somebody was always first: run it again"
