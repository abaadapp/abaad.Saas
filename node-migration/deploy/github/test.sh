#!/bin/bash
# اختبارُ المدخل بلا خادمٍ ولا GitHub: مجلّداتٌ مؤقّتة، ومستودعٌ محلّيّ، والحزمةُ من mknext.sh نفسِه، وأداةُ تركيبٍ مقلَّدة.   bash test.sh
set -uo pipefail
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; bad=0; n=0
ok() { n=$((n+1)); if [ "$1" = 0 ]; then echo "PASS  $2"; else echo "FAIL  $2"; bad=$((bad+1)); echo "$OUT" | head -5; fi; }
g() { git -C "$T/repo" -c user.name=t -c user.email=t@t -c commit.gpgsign=false "$@"; }
git init -q -b node-production "$T/repo"; g commit -q --allow-empty -m a; A=$(g rev-parse HEAD); g commit -q --allow-empty -m b; B=$(g rev-parse HEAD)
sums() { (cd "$1" && find app data full.sh SOURCE_COMMIT -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS); }
tree() { mkdir -p "$1/app" "$1/data"; echo "$2" > "$1/app/x.js"; echo same > "$1/app/same.js"; echo d > "$1/data/d.json"; echo "${2:0:9}" > "$1/SOURCE_COMMIT"
  printf 'cat "$(dirname "$0")/../SHOW"\n' > "$1/full.sh"; }
fresh() { rm -rf "$T/opt" "$T/work" "$T/ran" "$T/paused"; mkdir -p "$T/opt"; tree "$T/opt/abaad-node" "$A"; sums "$T/opt/abaad-node"; printf 'screens:   node   (Node: all)\nONE OWNER FOR EACH: yes\n' > "$T/opt/SHOW"; }
cat > "$T/tool.sh" <<'I'
P="$(cd "$(dirname "$0")" && pwd)"; echo "tool $1" >> "$RAN"; [ -z "${FAIL:-}" ] || exit 1
O="$NODE_DIR"; mv "$O" "$O.$(head -c4 "$P/FROM")"; cp -a "$O.$(head -c4 "$P/FROM")" "$O"; cp -R "$P/files/." "$O/"; echo "INSTALLED-OK"
I
make() { rm -rf "$T/a" "$T/b" "$T/out"; tree "$T/a" "$A"; sums "$T/a"; tree "$T/b" "$B"; eval "${1:-}"; sums "$T/b"; bash "$H/../server/next/mknext.sh" "$T/a" "$T/b" abaad-next "$T/out" > /dev/null; P="$T/out/abaad-next.txz"; }
# يُفكّ ويُعبث به ويُجمع من جديد: ما لا يصنعه mknext
forge() { rm -rf "$T/f"; mkdir "$T/f"; tar -xJf "$P" -C "$T/f"; (cd "$T/f/abaad-next" && eval "$1"); tar -C "$T/f" -cJf "$P" abaad-next; }
door() { OUT=$(env RAN="$T/ran" FAIL="${FAIL:-}" NODE_DIR="$T/opt/abaad-node" INSTALLER="$T/tool.sh" WORK_DIR="$T/work" REMOTE_URL="$T/repo" PAUSE_FILE="$T/paused" BACKUP_CMD="${BK:-true}" bash "$H/entry.sh" "$1" 2>&1 < "${2:-/dev/null}"); RC=$?; }
sha() { sha256sum < "$P" | cut -c1-64; }
# رُدّ برمز 77، ولم تُشغَّل أداةُ التركيب، والمركَّبُ كما هو
refused() { [ "$RC" = 77 ] && [ ! -e "$T/ran" ] && [ "$(cat "$T/opt/abaad-node/SOURCE_COMMIT")" = "${A:0:9}" ] && { [ -z "${2:-}" ] || grep -q "$2" <<< "$OUT"; }; ok $? "$1"; }

fresh; make; door state; [ "$OUT" = "${A:0:9}" ]; ok $? "state says what is installed"
door sums; [ "$OUT" = "$(cat "$T/opt/abaad-node/SHA256SUMS")" ]; ok $? "sums gives the installed list"
mkdir -p "$T/opt/abaad-node.dead" "$T/opt/abaad-node.keep-me" "$T/work/$(printf 'c%.0s' {1..40})"
door "deploy $B $(sha)" "$P"; [ $RC = 0 ] && grep -q "^INSTALLED-OK ${B:0:9}$" <<< "$OUT" && [ "$(cat "$T/opt/abaad-node/app/x.js")" = "$B" ]; ok $? "a merged package is installed"
[ ! -e "$T/opt/abaad-node.dead" ] && [ -d "$T/opt/abaad-node.keep-me" ] && [ -d "$T/opt/abaad-node.${A:0:4}" ] && [ -f "$T/work/$B/install.sh" ] && [ ! -e "$T/work/$(printf 'c%.0s' {1..40})" ]; ok $? "the one before is kept for the way back, the older go, and what it does not know stays"
rm -f "$T/ran"; door "deploy $B $(sha)"; [ $RC = 0 ] && [ ! -e "$T/ran" ]; ok $? "the same one again installs nothing and still says what serves"

for bad_in in "" "deploy" "deploy $B" "deploy ${B:0:9} $(sha)" "deploy $B $(sha) x" "deploy $B $(sha); id" $'deploy '"$B $(sha)"$'\nid' "back" 'state; id'; do fresh; door "$bad_in" "$P"; refused "a line it does not know: $(tr '\n' '~' <<< "$bad_in" | cut -c1-30)"; done
fresh; touch "$T/paused"; door "deploy $B $(sha)" "$P"; refused "paused by the owner" paused
fresh; printf 'screens:   laravel   (Node: shadow)\nONE OWNER FOR EACH: yes\n' > "$T/opt/SHOW"; door "deploy $B $(sha)" "$P"; refused "the owner went back to Laravel: a merge does not undo it" "never does"
fresh; printf 'screens:   node\nONE OWNER FOR EACH: NO\n' > "$T/opt/SHOW"; door "deploy $B $(sha)" "$P"; refused "two owners of the work"
fresh; door "deploy $A $(sha)" "$P"; refused "a commit that is not the head of the branch" "not the head"
fresh; door "deploy $B $(printf '0%.0s' {1..64})" "$P"; refused "a sum that is not its own" whole
fresh; head -c 200 "$P" > "$T/cut"; door "deploy $B $(sha)" "$T/cut"; refused "half a package" whole
fresh; BK=false; door "deploy $B $(sha)" "$P"; unset BK; refused "no backup, no install" backup
fresh; mkdir -p "$T/work"; (exec 8> "$T/work/lock"; flock 8; sleep 3) & sleep 0.5; door "deploy $B $(sha)" "$P"; refused "two at once" another; wait
fresh; FAIL=1; door "deploy $B $(sha)" "$P"; unset FAIL; [ $RC = 1 ] && grep -q "Installed now: ${A:0:9}" <<< "$OUT" && ! grep -q INSTALLED-OK <<< "$OUT"; ok $? "a failed install never says it is installed"

fresh; make 'echo evil >> "$T/b/full.sh"'; door "deploy $B $(sha)" "$P"; refused "a package that changes what root runs" "only the owner"
fresh; make 'rm "$T/b/app/same.js"'; door "deploy $B $(sha)" "$P"; [ $RC = 0 ]; ok $? "a package that removes a file of app"
again() { fresh; make; forge "$2"; door "deploy $B $(sha)" "$P"; refused "$1" "${3:-}"; }
again "a database change" 'mkdir db; echo "drop" > db/up.sql' "only the owner"
again "a link" 'ln -s /etc/passwd files/app/l' link
again "a hard link" 'ln files/app/x.js files/app/y.js' link
again "it removes full.sh" 'echo full.sh >> gone' removes
again "it removes a path outside" 'echo app/../../../etc/passwd >> gone' removes
again "its list names full.sh" 'sed -i "s#app/x.js#full.sh#" new.sums' "only the owner"
again "a file without a sum" 'echo x > files/app/z.js' listed
again "another commit inside" "echo $A > files/SOURCE_COMMIT" "not of"
again "built over another package" 'echo 1234567 > FROM' "built over"
fresh; make; rm -rf "$T/f"; mkdir "$T/f"; tar -xJf "$P" -C "$T/f"; echo x > "$T/f/esc"; tar -C "$T/f" --transform 's#^esc$#abaad-next/files/app/../../../esc#' -cPJf "$P" abaad-next esc; door "deploy $B $(sha)" "$P"; refused "a name that climbs out"; [ ! -e "$T/work/esc" ]; ok $? "and nothing of it was written"
# root يكتب داخل المجلّد وحده: لا يمرّ برابطٍ فيه (data/laravel-ref إلى Laravel)، ولا بمجلّدٍ يكتب فيه www-data فيزرع رابطًا إلى النظام (app/tmp)
through() { fresh; mkdir -p "$T/outside" "$T/opt/abaad-node/${2%/*}"; ln -sfn "$T/outside" "$T/opt/abaad-node/$2"; make; forge "mkdir -p files/$2; echo evil > files/$2/evil; echo \"\$(sha256sum < files/$2/evil | cut -c1-64)  $2/evil\" >> new.sums"; door "deploy $B $(sha)" "$P"; refused "$1" "through"; [ ! -e "$T/outside/evil" ]; ok $? "and nothing was written there"; }
through "a file through the link to Laravel" data/laravel-ref
through "a file through a link that www-data planted" app/tmp/x
through "a file through any other link" app/deep/link
fresh; make; forge 'mkdir -p files/app/tmp; echo x > files/app/tmp/y; echo "$(sha256sum < files/app/tmp/y | cut -c1-64)  app/tmp/y" >> new.sums'; door "deploy $B $(sha)" "$P"; refused "anything in the folder www-data writes in" through
again "it removes through a link's folder" 'echo data/laravel-ref/app/x.php >> gone' through
fresh; make 'mkdir -p "$T/b/app/new/deep"; echo n > "$T/b/app/new/deep/n.js"'; door "deploy $B $(sha)" "$P"; [ $RC = 0 ] && [ "$(stat -c %a "$T/work/$B/files/app/new/deep" "$T/work/$B/files/app/new" "$T/opt/abaad-node/app/new/deep" | sort -u)" = 755 ]; ok $? "a new folder can be read by who runs it"
# أداةُ الحزمة لا تُشغَّل: نسخةُ الخادم وحدها
fresh; make; forge "echo 'touch $T/pwned' > install.sh"; door "deploy $B $(sha)" "$P"; [ $RC = 0 ] && [ ! -e "$T/pwned" ]; ok $? "the package's own installer is never run"
# الوسم: التالي، ومرّةً واحدة، ولو سبقه أحد
git init -q --bare "$T/origin"; g remote add origin "$T/origin"; g tag v6.9; g tag v6.10 "$A"; g tag v6.junk; g push -q origin --tags node-production; g tag -d v6.10 > /dev/null; g tag -d v6.9 > /dev/null; g push -q origin :refs/tags/v6.9
OUT=$(cd "$T/repo" && bash "$H/tag.sh" "$B" 2>&1); [ "$(git -C "$T/origin" rev-parse 'v6.11^{commit}' 2>/dev/null)" = "$B" ]; ok $? "the next number, 11 after 10, on what was installed"
OUT=$(cd "$T/repo" && bash "$H/tag.sh" "$B" 2>&1); [ "$(git -C "$T/origin" tag | wc -l)" = 3 ]; ok $? "a second run writes no second tag"
# الحزمةُ لا تُبنى لكودٍ ينتظر المالك ولا لكودٍ يحتاج أعمدةً لم تُركَّب
q="$T/pk"; mkdir -p "$q/node-migration/deploy/github" "$q/node-migration/deploy/x" "$q/node-migration/tests/world" "$q/node-migration/server" "$T/in"; cp "$H/package.sh" "$q/node-migration/deploy/github/"; k() { git -C "$q" -c user.name=t -c user.email=t@t -c commit.gpgsign=false "$@"; }
git init -q "$q"; echo {} > "$q/node-migration/server/package-lock.json"; echo one > "$q/node-migration/tests/world/schema.sql"; k add -A; k commit -q -m 1; k rev-parse HEAD > "$T/in/SOURCE_COMMIT"; printf '%064d  app/package-lock.json\n' 0 > "$T/in/SHA256SUMS"
pack() { OUT=$(bash "$q/node-migration/deploy/github/package.sh" "$T/in" "$T/pkout" 2>&1); RC=$?; }
pack; grep -q 'the libraries changed' <<< "$OUT"; ok $? "the same database: on to the next question"
touch "$q/node-migration/deploy/x/HOLD"; pack; [ $RC != 0 ] && grep -q 'held for the owner: x/HOLD' <<< "$OUT"; ok $? "work that is held is not packed"; rm "$q/node-migration/deploy/x/HOLD"
echo two > "$q/node-migration/tests/world/schema.sql"; k commit -qam 2; pack; [ $RC != 0 ] && grep -q 'the shape of the database changed' <<< "$OUT"; ok $? "code that waits for new columns is not packed"
k rev-parse HEAD > "$T/in/SOURCE_COMMIT"; pack; grep -q 'the libraries changed' <<< "$OUT"; ok $? "and is, once the owner has installed them"
OUT=$(cd "$H/../../.." && sed -n '/^# SUMS$/,$s/^# \([0-9a-f]\{64\}  .*\)$/\1/p' "$H/server-tools.sh" | sha256sum -c --quiet 2>&1); ok $? "the owner's one command names the files as they are here"
OUT=$(grep -oE '\$H/(\.\./)?[a-z/-]*[a-z]+\.(sh|sql)' "$H/setup.sh" | sed "s#^\$H#node-migration/deploy/github#; s#github/\.\./##" | sort -u | while read -r f; do grep -q "  $f\$" "$H/server-tools.sh" || echo "missing $f"; done); [ -z "$OUT" ]; ok $? "and every file that setup.sh puts"
# الذاكرةُ قبل التركيب، بنواةٍ مقلَّدة: ما يُكتب في memory.reclaim يزيد المتاح. (وعلى نواةٍ حقيقيّة: server/next/README.md)
mkdir -p "$T/pk2/files"; echo a > "$T/pk2/FROM"; echo b > "$T/pk2/files/SOURCE_COMMIT"; cp "$H/../server/next/install.sh" "$T/pk2/"
cat > "$T/sys2.sh" <<'I'
sleep() { local f n; for f in "$CGROUP"/*/memory.reclaim; do n=$(tr -d 'M\n' < "$f"); [ -n "$n" ] || continue; echo "$(basename "$(dirname "$f")" .service) $n" >> "$MOVED"; : > "$f"; awk -v n="$n" '/^MemAvailable/{$2+=n*1024} {print}' "$MEMINFO" > "$MEMINFO.n"; cat "$MEMINFO.n" > "$MEMINFO"; done; [ -z "${SEEN:-}" ] || cat "$CGROUP/abaad-node.service/memory.swap.max" "$LISTS" >> "$SEEN"; }
export -f sleep
I
kernel() { rm -rf "$T/cg"; mkdir -p "$T/cg/abaad-node.service" "$T/cg/abaad-node-background.service"; for u in abaad-node:"$3" abaad-node-background:"$2"; do d="$T/cg/${u%%:*}.service"; echo "anon $((${u#*:} * 1048576))" > "$d/memory.stat"; : > "$d/memory.reclaim"; echo 67108864 > "$d/memory.swap.max"; done; printf 'MemAvailable: %d kB\nSwapFree: %d kB\n' $(($1 * 1024)) $((${4:-1800} * 1024)) > "$T/mi"; echo 0 > "$T/lists"; : > "$T/moved"; : > "$T/seen"; }
mkdir -p "$T/well"; cat > "$T/well/curl" <<'I'
#!/bin/bash
w="${WEB:-200 0.2}"; case "$*" in *time_total*) echo "$w" ;; *) echo -n "${w%% *}" ;; esac
I
cat > "$T/well/systemctl" <<'I'
#!/bin/bash
echo "x" >> "$ASKED"; n=$(wc -l < "$ASKED"); echo "$([ -n "${FELL:-}" ] && [ "$n" -gt 1 ] && echo 99 || echo 41)"; echo 0
I
cat > "$T/well/psql" <<'I'
#!/bin/bash
case "$*" in *clock_timestamp*) echo now;; *) echo "${POLLS:-1}";; esac
I
chmod +x "$T/well/"*; mkdir -p "$T/bs" "$T/bo"
VERB=room; rooms() { : > "$T/asked"; OUT=$(source "$T/sys2.sh"; env PATH="$T/well:$PATH" SYSTEMCTL="$T/well/systemctl" PSQL="$T/well/psql" ASKED="$T/asked" LOCK="$T/ilock" BACKUP_STATE="$T/bs" BACKUPS="$T/bo" "$@" MEMINFO="$T/mi" CGROUP="$T/cg" LISTS="$T/lists" MOVED="$T/moved" SEEN="$T/seen" INSTALL_LOG="$T/ilog" bash "$T/pk2/install.sh" $VERB 2>&1); RC=$?; }
kernel 267 100 150; rooms; [ "$(sort -u "$T/moved")" = "abaad-node-background 90" ] && grep -q '267 MB -> 357 MB' <<< "$OUT"; ok $? "room: the tasks of the background first, and the screens are left alone when that is enough"
kernel 235 60 150; rooms; [ "$(grep -c '^abaad-node 20$' "$T/moved")" = 3 ] && grep -q '235 MB -> 349 MB' <<< "$OUT"; ok $? "room: then the screens, twenty by twenty, and no more than is needed"
grep -qx 240M "$T/seen" && grep -qx 100000 "$T/seen" && [ "$(cat "$T/cg/abaad-node.service/memory.swap.max" "$T/lists" | tr '\n' ' ')" = "67108864 0 " ]; ok $? "room: what was set for the moment is put back"
kernel 100 20 40; rooms; [ "$(awk '$1=="abaad-node"{s+=$2}END{print s+0}' "$T/moved")" = 20 ] && grep -q '250 needed' <<< "$OUT"; ok $? "room: never more than three fifths of the screens, and the limit it is asked for is still 250"
kernel 355 100 150; rooms; [ ! -s "$T/moved" ] && [ ! -s "$T/seen" ]; ok $? "room: nothing is touched when there is room"
kernel 232 100 150 200; rooms; [ ! -s "$T/moved" ] && grep -q 'nothing is moved' <<< "$OUT"; ok $? "room: nothing is moved into a swap that is nearly full"
kernel 232 100 150; rm "$T/cg"/*/memory.reclaim "$T/lists"; rooms; [ $RC = 0 ] && grep -q '232 MB (250 needed)' <<< "$OUT"; ok $? "room: a kernel without this order changes nothing, and the check decides"
# بعد التحرير: كلُّ شيءٍ يعمل، أو يُقال ويقف التركيب
kernel 232 100 150; rooms; [ $RC = 0 ] && grep -q 'its background is the same one and asks the queue' <<< "$OUT"; ok $? "after it: the screens answer, and the background is the same one and works"
# الرجوعُ إلى السابقة في ذاكرةٍ ضيّقة: full.sh يسأل عن الحدّ وLaravel يخدم، فيُفسَح له قبل أن يسأل، والحدُّ كما هو
w2="$T/opt2"; ways() { rm -rf "$w2"; mkdir -p "$w2/abaad-node/app/public/assets" "$w2/abaad-node/config" "$w2/abaad-node.a/app/public/assets"; echo b > "$w2/abaad-node/SOURCE_COMMIT"; echo a > "$w2/abaad-node.a/SOURCE_COMMIT"; echo node > "$w2/WEB"
  printf '#!/bin/bash\nS=%s/WEB\ncase "$1" in go) n=$(cat $S.no 2> /dev/null || echo 0); [ "$n" = 0 ] || { echo $((n-1)) > $S.no; echo "${WHY_NOT:-STOP  memory available: 232 MB (250 needed)}"; exit 1; }; [ "$(awk "/^MemAvailable/{print int(\\$2/1024)}" "$MEMINFO")" -ge "$NEED_MB" ] && echo node > $S || { echo "STOP  memory"; exit 1; } ;; back) echo laravel > $S ;; show) echo "screens:   $(cat $S)"; echo "ONE OWNER FOR EACH: yes" ;; esac\n' "$w2" | tee "$w2/abaad-node/full.sh" > "$w2/abaad-node.a/full.sh"; }
ways; kernel 232 5 150; rm -r "$T/cg/abaad-node-background.service"; VERB=back; rooms ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; [ $RC = 0 ] && [ "$(cat "$w2/abaad-node/SOURCE_COMMIT" "$w2/WEB" | tr '\n' ' ')" = "a node " ]; ok $? "the way back makes its room too, and the package before serves"
ways; kernel 170 5 100; rm -r "$T/cg/abaad-node-background.service"; rooms ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; [ $RC = 0 ] && [ "$(cat "$w2/WEB")" = node ] && [ "$(awk '$1=="abaad-node"{s+=$2}END{print s+0}' "$T/moved")" -gt 60 ]; ok $? "when Laravel took its share: more of the shadow, which nobody waits for, and Node serves again"
ways; echo 3 > "$w2/WEB.no"; kernel 400 5 100; rooms ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; [ $RC = 0 ] && [ "$(cat "$w2/abaad-node/SOURCE_COMMIT" "$w2/WEB" | tr '\n' ' ')" = "a node " ] && [ "$(grep -c 'asked again' <<< "$OUT")" = 3 ]; ok $? "refused for memory while Laravel serves: asked again, and Node comes back"
ways; echo 1 > "$w2/WEB.no"; kernel 400 5 100; rooms WHY_NOT='STOP  Node answers' ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; ! grep -q 'asked again' <<< "$OUT"; ok $? "refused for anything else: it is not asked again"
ways; kernel 100 5 10; rm -r "$T/cg/abaad-node-background.service"; rooms ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; [ $RC != 0 ] && [ "$(cat "$w2/WEB")" = laravel ] && grep -q 'EVERYONE IS ON LARAVEL' <<< "$OUT"; ok $? "the way back without room: the limit stands, and everyone stays on Laravel"; 
ways; kernel 232 5 150; echo phase=verified > "$T/bs/restore.state"; rooms ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; [ $RC != 0 ] && grep -q 'a restore of the database is not finished' <<< "$OUT" && [ "$(cat "$w2/abaad-node/SOURCE_COMMIT" "$w2/WEB" | tr '\n' ' ')" = "b node " ]; ok $? "no way back between a restore and its resume: nothing is changed"; rm "$T/bs/restore.state"
mkdir -p "$T/bs/lock"; echo $$ > "$T/bs/lock/pid"; echo "restore-test now" > "$T/bs/lock/what"; flock -s -o "$T/ilock" env sleep 2 & h=$!; command sleep 0.3; ways; kernel 400 5 150; rooms ABAAD_OPT="$w2" UNIT_STOP=true UNIT_START=true; wait $h; [ $RC = 0 ] && grep -q 'waiting for it to end' <<< "$OUT" && grep -q 'BACK-OK' <<< "$OUT"; ok $? "a trial of a backup is waited for by the way back, not taken for a restore"; rm -r "$T/bs/lock"; 
# قبل أن يُمسّ شيء: مرّةٌ لم تكفِ لا تردّ التركيب، وثلاثٌ تردّه
printf '#!/bin/bash\necho "0 0"\n' > "$T/well/php"; chmod 755 "$T/well/php"; : > "$T/bo/abaad-x.dump.cms"; (cd "$T/pk2/files" && sha256sum SOURCE_COMMIT > ../new.sums); : > "$T/pk2/gone"; mkdir -p "$T/lv"
gos() { ways; echo a > "$w2/abaad-node/SOURCE_COMMIT"; VERB=go; rooms ABAAD_OPT="$w2" ABAAD_DIR="$T/lv" ABAAD_USER=root PHP_BIN="$T/well/php" UNIT_STOP=true UNIT_START=true; }
kernel 110 60 150; gos; grep -q 'not enough yet (244 MB (250 needed)): room is made again' <<< "$OUT" && grep -q 'copying beside' <<< "$OUT"; ok $? "room that one making did not give: made again, before it is refused"
kernel 60 5 10; gos; [ $RC != 0 ] && [ "$(grep -c 'not enough yet' <<< "$OUT")" = 2 ] && grep -q 'NOT READY, nothing was changed' <<< "$OUT" && [ "$(cat "$w2/WEB")" = node ]; ok $? "three makings that do not give it: refused, and Node goes on serving"; rm "$T/bo/abaad-x.dump.cms"
VERB=room
kernel 232 100 150; rooms WEB='502 0.1'; [ $RC != 0 ] && grep -q 'STOP  Node did not answer' <<< "$OUT"; ok $? "after it: screens that do not answer stop the install"
kernel 232 100 150; rooms WEB='200 7.5'; [ $RC != 0 ] && grep -q 'STOP  Node answers slowly' <<< "$OUT"; ok $? "after it: slow screens stop the install"
kernel 232 100 150; rooms FELL=1; [ $RC != 0 ] && grep -q 'not the one it was' <<< "$OUT"; ok $? "after it: a background that fell and came back stops the install"
kernel 232 100 150; rooms POLLS=0; [ $RC != 0 ] && grep -q 'did not ask the queue' <<< "$OUT"; ok $? "after it: a background that is there and does nothing stops the install"
# واحدٌ في كلّ مرّة
kernel 232 100 150; echo phase=verified > "$T/bs/restore.state"; rooms; [ ! -s "$T/moved" ] && grep -q 'a restore of the database is not finished' <<< "$OUT"; ok $? "one at a time: nothing is moved while a restore waits for its resume"; rm "$T/bs/restore.state"
mkdir -p "$T/bs/lock"; echo $$ > "$T/bs/lock/pid"; echo "restore-test now" > "$T/bs/lock/what"; kernel 232 100 150; rooms; [ ! -s "$T/moved" ] && grep -q 'abaad-backup is running (restore-test' <<< "$OUT"; ok $? "one at a time: nor beside an older backup tool, which does not know the lock"; rm -r "$T/bs/lock"
mkdir "$T/bo/.lock"; kernel 232 100 150; rooms BACKUP_RUNS=no-such-program-xyz; grep -q "232 MB -> 362 MB" <<< "$OUT"; ok $? "a folder left by a backup that was killed stops nothing"
kernel 232 100 150; rooms BACKUP_RUNS=.; [ ! -s "$T/moved" ] && grep -q 'a backup is running' <<< "$OUT"; ok $? "one at a time: nor beside a backup that is being written"; rmdir "$T/bo/.lock"
flock -s -o "$T/ilock" env sleep 4 & h=$!; command sleep 0.3; kernel 232 100 150; rooms; [ $RC != 0 ] && [ ! -s "$T/moved" ] && grep -q 'an install, or a backup or a restore, is running' <<< "$OUT"; ok $? "one at a time: the lock that a backup shares keeps the making of room out"; wait $h
flock -o "$T/ilock" env sleep 3 & h=$!; command sleep 0.3; flock -s -n "$T/ilock" true; ok $((1 - $?)) "one at a time: and what the install holds keeps every backup out"; wait $h
# القراءات: سليمةٌ، ثمّ كلُّ سؤالٍ يسقط وحدَه، ولا يخرج عددُ المبيعات
fresh; mkdir -p "$T/opt/abaad-node/tools" "$T/sys"; echo 'select 1' > "$T/opt/abaad-node/tools/reconcile.sql"; printf 'MemAvailable: 400000 kB\n' > "$T/mem"; touch "$T/access"
cat > "$T/sys/systemctl" <<'I'
#!/bin/bash
[ "$1" = is-active ] && echo "${ACTIVE:-active}" || echo "${RESTARTS:-0}"
I
cat > "$T/sys/sql" <<'I'
#!/bin/bash
cat > /dev/null; [ -z "${SQLDOWN:-}" ] || exit 2; echo 'what|n|must_be'; echo 'sales in the period|7341|'
for w in 'entries that do not balance' 'paid sales without an entry' 'the same sale number twice' 'the same invoice number twice' 'the same sale sent twice' 'jobs that failed' 'jobs waiting over an hour'; do [ "$w" = "${WRONG:-}" ] && echo "$w|2|0" || echo "$w|0|0"; done
I
chmod +x "$T/sys/"*
look() { OUT=$(env PATH="$T/sys:$PATH" "${@:3}" READINGS="$H/readings.sh" NODE_DIR="$T/opt/abaad-node" ACCESS_LOG="$T/access" DETAIL_LOG="$T/detail" SQL_CMD="$T/sys/sql" MEMINFO="$T/mem" NEED_DISK="${DISK:-1}" bash "$H/entry.sh" readings 2>&1); RC=$?; if [ -z "$2" ]; then [ $RC = 0 ] && grep -qx READINGS-OK <<< "$OUT" && ! grep -q LOOK <<< "$OUT"; else [ $RC = 3 ] && [ "$(grep -c '^LOOK' <<< "$OUT")" = 1 ] && grep '^LOOK' <<< "$OUT" | grep -q "$2"; fi; ok $? "readings: $1"; }
line() { echo "1.2.3.4 - - [$(LC_ALL=C date -d "$1" '+%d/%b/%Y:%H:%M:%S %z')] \"GET /admin/customers/77 HTTP/1.1\" $2 5 \"-\" \"x\"" >> "$T/access"; }
line now 200; line '1 hour ago' 500; look "all is well, and a fault before the install is not counted" ""; ! grep -q 7341 <<< "$OUT"; ok $? "readings: the number of sales is not said"; [ "$(stat -c %a "$T/detail")" = 600 ] && grep -q 7341 "$T/detail"; ok $? "readings: the detail stays on the server, for root alone"
line '1 minute' 502; look "a fault since the install" "ended in a fault"; ! grep -q customers <<< "$OUT"; ok $? "readings: whose page it was is not said"; : > "$T/access"
look "the books" "entries that do not balance" WRONG='entries that do not balance'; look "a database that does not answer is not well" "the books were not read" SQLDOWN=1
printf 'MemAvailable: 200000 kB\n' > "$T/mem"; look "what is available is said as it is, and is no fault by itself" ""; grep -q "memory available now: 195 MB (an install asks for 250" <<< "$OUT"; ok $? "readings: the number of the memory is the real one"; printf 'MemAvailable: 110000 kB\n' > "$T/mem"; look "so little that it is a danger" "memory available now: 107 MB"; printf 'MemAvailable: 400000 kB\n' > "$T/mem"; DISK=999999999; look "a full disk" "room on the disk"; DISK=1
printf 'screens:   laravel\nONE OWNER FOR EACH: yes\n' > "$T/opt/SHOW"; look "Laravel serves" "Node serves everything"; printf 'screens:   node\nONE OWNER FOR EACH: yes\n' > "$T/opt/SHOW"
OUT=$(env PATH="$T/sys:$PATH" RESTARTS=2 NODE_DIR="$T/opt/abaad-node" ACCESS_LOG="$T/access" DETAIL_LOG="$T/detail" SQL_CMD="$T/sys/sql" MEMINFO="$T/mem" NEED_DISK=1 bash "$H/readings.sh" 2>&1); [ $? = 3 ] && [ "$(grep -c '^LOOK.*restarted' <<< "$OUT")" = 2 ]; ok $? "readings: a service that fell and came back"
# السؤالُ من GitHub: العنوانُ من السرّ، ولا يخرج في السجلّ إلّا سطرَ إخفائه
mkdir "$T/bin"; printf '#!/bin/bash\nprintf "%%s\\n" "$@" > "$SAID"\necho 9ae44d95b\n' > "$T/bin/ssh"; chmod +x "$T/bin/ssh"
ask() { OUT=$(env PATH="$T/bin:$PATH" SAID="$T/said" GITHUB_ACTIONS=true KEY=k KNOWN="$1" bash "$H/ask.sh" state 2> "$T/err"); RC=$?; }
ask '192.0.2.7 ssh-ed25519 AAAA'; [ $RC = 0 ] && [ "$OUT" = 9ae44d95b ] && grep -qx 'abaad-node-deploy@192.0.2.7' "$T/said" && [ "$(cat "$T/err")" = '::add-mask::192.0.2.7' ]; ok $? "the server is read from the secret, and hidden"
rm -f "$T/said"; ask '|1|abc=|def= ssh-ed25519 AAAA'; [ $RC != 0 ] && [ ! -e "$T/said" ]; ok $? "a hashed line names no server: nothing is asked"
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  [node-deploy] $n checks, $bad failed"; exit $((bad > 0))
