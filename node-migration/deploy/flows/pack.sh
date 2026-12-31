#!/bin/bash
# حزمةُ أتمتة الأحداث: الكودُ وجداولُه معًا، لتركيبٍ بيد المالك (باب GitHub يردّ ما يبدّل شكل القاعدة).
#   bash pack.sh <إيداعُ المركَّبة على الخادم> <الخرج>          من شجرةٍ مودَعة، بـNode 24
# يبني النسختين هنا من جديد: بناءُ المستودع يخرج مطابقًا حرفًا (deploy/github/README.md). ولا يُصدَّق ذلك على الخادم: update.sh يطابق المركَّبةَ عليه بـwas.sums قبل أن يمسّ شيئًا.
set -euo pipefail
F=$(git rev-parse --verify "$1^{commit}"); mkdir -p "$2"; OUT="$(cd "$2" && pwd)"; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="$(cd "$HERE/../../.." && pwd)"; T=$(git -C "$R" rev-parse HEAD)
stop() { echo "STOP  $*" >&2; exit 1; }
[ -z "$(git -C "$R" status --porcelain)" ] || stop "commit first: the package is of a commit"; [[ "$(node -v)" = v24.* ]] || stop "node 24"
git -C "$R" merge-base --is-ancestor "$F" "$T" || stop "the installed one is not inside this one: something of it would be lost"
# ما لا تحمله هذه الحزمة: المكتباتُ وما يشغّله root
git -C "$R" diff --quiet "$F" "$T" -- node-migration/server/package-lock.json package-lock.json node-migration/deploy/production node-migration/deploy/live/live.sh node-migration/deploy/live/web.sh node-migration/deploy/live/worker.sh node-migration/deploy/live/units || stop "the libraries or what runs the server changed too"
# بعد التركيب يقارن بابُ GitHub كلَّ دمجٍ بهذا الإيداع: فيجب أن يكون في المستودع
[ -n "$(git -C "$R" branch -r --contains "$T")" ] || stop "push first: GitHub must know this commit"
# ما ينتظر كلمةَ المالك، وتبديلٌ في القاعدة ليس من هذه الجداول الثلاثة: لا تحمله db/ هنا
held=$(cd "$R/node-migration/deploy" && ls -d */HOLD 2> /dev/null || true); [ -z "$held" ] || stop "held for the owner: $held"
shape() { git -C "$R" show "$1:node-migration/tests/world/schema.sql" | perl -00 -ne 's/\n+\z//; s/\n/\\n/g; print "$_\n" unless /\bpublic\.whatsapp_flow/'; }
[ "$(shape "$F" | sha256sum)" = "$(shape "$T" | sha256sum)" ] || stop "the database changed beyond the three tables: this package does not carry it"
W=$(mktemp -d); trap 'git -C "$R" worktree prune; rm -rf "$W"' EXIT
# build <إيداع> <مجلّد>: ما يبنيه package.sh نفسُه، بأدوات ذلك الإيداع
build() {
  local t="$W/tree-$2" b="$W/$2" v; git -C "$R" worktree add -q --detach "$t" "$1"; v="$t/node-migration/server"
  cp -al "$R/node_modules" "$t/node_modules"; cp -al "$R/node-migration/server/node_modules" "$v/node_modules"; cd "$v"
  node node_modules/vite/bin/vite.js build > "$W/$2.log" 2>&1 && { node scripts/prepare-lang.mjs && node scripts/prepare-manifest.mjs && node ace build; } >> "$W/$2.log" 2>&1 || { tail -30 "$W/$2.log"; stop "the build of $1"; }
  mkdir "$b"; cp -R build "$b/app"; rm -rf "$b/app/public" "$b/app/node_modules" "$b/app/tmp"; cp -RL public "$b/app/public"; cp package-lock.json "$b/app/"; cp -R "$t/node-migration/deploy/github/data" "$b/data"
  node "$t/node-migration/deploy/github/ziggy.mjs" "$b/data/t4/data/ziggy.json" "$t/node-migration/manifest/routes.json"; node scripts/check-ziggy.mjs "$b/data/t4/data/ziggy.json" "$v/app"; echo "$1" > "$b/SOURCE_COMMIT"
  (cd "$b" && find . -type f -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum) > "$W/$2.sums"; cd "$R"; git -C "$R" worktree remove --force "$t"; }
build "$F" was; build "$T" new
if grep -rlE 'poc\.test' "$W/new/data"; then stop "test data in the package"; fi; if find "$W/new" \( -name '.env' -o -name '*.pem' -o -name '*password*.txt' \) | grep .; then stop "a file that must not leave"; fi
U="$W/pack/abaad-node-update"; mkdir -p "$U/files" "$U/db"; LC_ALL=C sort "$W/was.sums" > "$U/was.sums"; LC_ALL=C sort "$W/new.sums" > "$U/now.sums"
LC_ALL=C comm -13 "$U/was.sums" "$U/now.sums" > "$U/new.sums"; LC_ALL=C comm -23 <(cut -c67- "$U/was.sums" | LC_ALL=C sort) <(cut -c67- "$U/now.sums" | LC_ALL=C sort) > "$U/gone"
cut -c67- "$U/new.sums" | tar -C "$W/new" -cf - -T - | tar -C "$U/files" -xf -; echo "$F" > "$U/FROM"; for f in up back done facts may_return; do cp "$HERE/$f.sql" "$U/db/"; done
tar --owner=0 --group=0 --sort=name --mtime="@$(git -C "$R" show -s --format=%ct "$T")" -C "$W/pack" -cJf "$OUT/flows.txz" abaad-node-update; cp "$HERE/update.sh" "$OUT/"; (cd "$OUT" && sha256sum flows.txz update.sh > SUMS)
echo "PACKAGE ${F:0:9} -> ${T:0:9}: $(wc -l < "$U/new.sums") files, $(wc -l < "$U/gone") gone, $(du -h "$OUT/flows.txz" | cut -f1)"
