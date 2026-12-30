#!/bin/bash
# حزمةُ الفرق من هذا المستودع فوق المركَّبة، على جهازٍ نظيف: بلا Laravel ولا PHP ولا قاعدة ولا نسخةٍ من المركَّبة، بل بصماتُها وحدها.
#   bash package.sh <مجلّدٌ فيه SOURCE_COMMIT وSHA256SUMS للمركَّبة> <مجلّدُ الخرج>
# يُبنى من جديد كودُ الخادم والشاشاتُ والترجمة. والمكتباتُ وNode والمتصفّحُ لا تُنقل: فإن تبدّل package-lock.json أو ما يشغّله root سقط هنا وبقي للمالك.
set -euo pipefail
I="$(cd "$1" && pwd)"; mkdir -p "$2"; OUT="$(cd "$2" && pwd)"; H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="$(cd "$H/../../.." && pwd)"; V="$R/node-migration/server"; C=$(git -C "$R" rev-parse HEAD); W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; B="$W/new"; L="$I/SHA256SUMS"
stop() { echo "STOP  $*" >&2; exit 1; }
sum() { grep -F "  $1" "$L" | awk -v f="$1" 'substr($0,67)==f{print $1}'; }
[ -s "$L" ] && [ -s "$I/SOURCE_COMMIT" ] || stop "no sums of the installed package"
# ما ينتظر كلمةَ المالك، وكودٌ يحتاج أعمدةً لم تُركَّب: القاعدةُ يركّبها هو بحزمتها، ثمّ يكون المركَّبُ هو ما فيها
held=$(cd "$R/node-migration/deploy" && ls -d */HOLD 2> /dev/null || true); [ -z "$held" ] || stop "held for the owner: $held"
S=node-migration/tests/world/schema.sql; F=$(cat "$I/SOURCE_COMMIT"); git -C "$R" cat-file -e "$F^{commit}" 2> /dev/null || stop "the installed commit $F is not in this repository"
git -C "$R" diff --quiet "$F" HEAD -- "$S" || stop "the shape of the database changed since the installed one ($S): by the owner's hand"
# ما ليس للحزمة الآليّة، وتبدّل في المستودع
[ "$(sum app/package-lock.json)" = "$(sha256sum < "$V/package-lock.json" | cut -c1-64)" ] || stop "the libraries changed (server/package-lock.json): by the owner's hand"
P="$R/node-migration/deploy/production"; while read -r f; do case "$f" in build.sh) continue ;; esac; n=$f; [ "$(sum "$n")" = "$(sha256sum < "$P/$f" | cut -c1-64)" ] || stop "what runs the server changed ($f): by the owner's hand"; done < <(cd "$P" && find . -type f -printf '%P\n')
command -v node > /dev/null && [[ "$(node -v)" = v24.* ]] || stop "node 24"
[ -d "$R/node_modules" ] || (cd "$R" && npm ci --no-audit --no-fund --silent) & a=$!; [ -d "$V/node_modules" ] || (cd "$V" && npm ci --no-audit --no-fund --silent) & b=$!; wait $a; wait $b
cd "$V"; rm -rf build public/assets; node node_modules/vite/bin/vite.js build > "$W/vite.log" 2>&1 || { tail -20 "$W/vite.log"; stop "the screens"; }
{ node scripts/prepare-lang.mjs && node scripts/prepare-manifest.mjs && node ace build; } > "$W/app.log" 2>&1 || { tail -30 "$W/app.log"; stop "the server"; }
mkdir "$B"; cp -R build "$B/app"; rm -rf "$B/app/public" "$B/app/node_modules" "$B/app/tmp"; cp -RL public "$B/app/public"; cp package-lock.json "$B/app/"; cp -R "$H/data" "$B/data"
node "$H/ziggy.mjs" "$B/data/t4/data/ziggy.json" "$R/node-migration/manifest/routes.json"; node scripts/check-ziggy.mjs "$B/data/t4/data/ziggy.json" "$V/app"; echo "$C" > "$B/SOURCE_COMMIT"
(cd "$B" && find . -type f -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum) > "$W/built"
# ما لا يُبنى هنا يبقى ببصمته: المكتباتُ وNode والمتصفّحُ وأدواتُ التشغيل. وما يُبنى ولم يعد يُحذف
awk 'substr($0,67) ~ /^(app\/node_modules\/|runtime\/|chromium\/|tools\/|nginx\/|[^\/]+$)/ && substr($0,67) != "SOURCE_COMMIT"' "$L" > "$W/kept"; [ "$(wc -l < "$W/kept")" -gt 1000 ] || stop "the installed list is not as expected"
grep -qF '  app/public/robots.txt' "$W/built" || grep -F '  app/public/robots.txt' "$L" >> "$W/kept"
sort "$W/kept" "$W/built" > "$W/all"; [ "$(cut -c67- "$W/all" | sort | uniq -d | wc -l)" = 0 ] || stop "a file twice"
if grep -rlE 'poc\.test' "$B/data"; then stop "test data in the package"; fi; if find "$B" \( -name '.env' -o -name '*.pem' -o -name '*password*.txt' \) | grep .; then stop "a file that must not leave"; fi
U="$W/pack/abaad-node-update"; mkdir -p "$U/files"; sort "$L" > "$W/was"; comm -13 "$W/was" "$W/all" > "$U/new.sums"; comm -23 <(cut -c67- "$W/was" | sort) <(cut -c67- "$W/all" | sort) > "$U/gone"
[ "$(cut -c67- "$U/new.sums")" != SOURCE_COMMIT ] || [ -s "$U/gone" ] || { echo "NOTHING-CHANGED: the same code as the installed one"; touch "$OUT/nothing-changed"; }
cut -c67- "$U/new.sums" | tar -C "$B" -cf - -T - | tar -C "$U/files" -xf -; LC_ALL=C sort "$W/all" | sha256sum | cut -c1-64 > "$U/all.sum"; cp "$I/SOURCE_COMMIT" "$U/FROM"; cp "$H/../server/next/install.sh" "$U/"
tar --owner=0 --group=0 --sort=name --mtime="@$(git -C "$R" show -s --format=%ct HEAD)" -C "$W/pack" -cJf "$OUT/abaad-node-update.txz" abaad-node-update; echo "PACKAGE $(cut -c1-9 "$U/FROM") -> ${C:0:9}: $(wc -l < "$U/new.sums") files, $(wc -l < "$U/gone") gone, $(du -h "$OUT/abaad-node-update.txz" | cut -f1)"
