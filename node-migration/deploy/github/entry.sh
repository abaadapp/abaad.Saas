#!/bin/bash
# مدخلُ نشر Node من GitHub. يركّبه المالكُ مرّةً (setup.sh) في /usr/local/sbin/abaad-node-deploy بملك root، ولا تغيّره حزمة.
# يناديه المفتاحُ المقيَّد وحده (command= ← sudo) بوسيطٍ واحد هو سطرُ SSH:
#   state                      ما المركَّبُ الآن (رقمُ إيداعه)
#   sums                       بصماتُ ملفّاته: تُبنى منها حزمةُ الفرق
#   readings                   قراءاتُ ما بعد التركيب: OK أو LOOK، بلا رقمٍ من أرقام المتاجر
#   deploy <إيداع> <sha256>    والحزمةُ على stdin
#
# ═══ ما لا يبلغه من يدفع إلى الفرع ═══
# حزمةُ الشاشات والكود: app/ وdata/ وSOURCE_COMMIT، وهذه تجري بـwww-data. وما يشغّله root (install.sh وfull.sh وnginx
# ووحداتُ systemd وruntime) وما يُزاد على القاعدة يُردّ هنا، ويبقى بيد المالك. وأداةُ التركيب نسخةُ الخادم لا نسخةُ الحزمة.
# ولا يعيد أحدًا إلى Node: إن رجع المالكُ إلى Laravel (full.sh back) رُدّ كلُّ نشرٍ حتى يعود هو.
set -uo pipefail
umask 077
O="${NODE_DIR:-/opt/abaad-node}"; R="${O%/*}"; TOOL="${INSTALLER:-/usr/local/lib/abaad-node/install.sh}"; READ="${READINGS:-/usr/local/lib/abaad-node/readings.sh}"; WORK="${WORK_DIR:-/root/abaad-node-deploy}"
REMOTE="${REMOTE_URL:-https://github.com/abaadapp/abaad.saas.git}"; BRANCH="${DEPLOY_BRANCH:-node-production}"; PAUSED="${PAUSE_FILE:-/etc/abaad/node-deploy-paused}"
BACKUP="${BACKUP_CMD:-/usr/local/sbin/abaad-backup create}"; MAX=$((64 * 1024 * 1024)); MAX_OUT=$((512 * 1024 * 1024))
# بعد التحويل إلى Node وحده (deploy/live) الحيُّ في /opt/abaad/current، وأداتُه live.sh: لا full.sh ولا Laravel
LT="${LIVE_TOOL:-/usr/local/lib/abaad-node/live.sh}"; LIVE=""; if [ -z "${NODE_DIR:-}" ] && [ -L "${LIVE_HOME:-/opt/abaad}/current" ]; then LIVE=1; O="${LIVE_HOME:-/opt/abaad}/current"; TOOL="$LT"; fi
shown() { if [ -n "$LIVE" ]; then bash "$LT" show; else bash "$O/full.sh" show; fi 2>/dev/null; }
die() { echo "REFUSED  $*" >&2; exit 77; }
IN="${1:-}"; [ $# = 1 ] || die "one argument"
installed() { local s; s=$(cat "$O/SOURCE_COMMIT" 2>/dev/null); [[ "$s" =~ ^[0-9a-f]{7,40}$ ]] && echo "$s"; }
case "$IN" in
  state) installed || die "nothing installed"; exit 0 ;;
  sums) cat "$O/SHA256SUMS" || die "no sums"; exit 0 ;;
  readings) [ -f "$READ" ] || die "the readings are not on the server"; exec timeout 120 bash "$READ" < /dev/null ;;
esac
[[ "$IN" =~ ^deploy\ ([0-9a-f]{40})\ ([0-9a-f]{64})$ ]] || die "not a request this door knows"
SHA="${BASH_REMATCH[1]}"; SUM="${BASH_REMATCH[2]}"
[ ! -e "$PAUSED" ] || die "paused by the owner ($PAUSED)"
[ -f "$TOOL" ] || die "the installer is not on the server ($TOOL)"
mkdir -p "$WORK" || die "no work folder"
exec 9> "$WORK/lock"; flock -n 9 || die "another deploy is running"
NOW=$(installed) || die "nothing installed"
S=$(shown)
[ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$S")" = 2 ] || die "Node does not serve everything now. The owner brings it back first; a merge never does"
# رأسُ الفرع المحميّ عند GitHub، لا ما قاله المفتاح. ودمجٌ تلاه غيرُه يُترك للأحدث
HEAD=$(timeout 60 git ls-remote "$REMOTE" "refs/heads/$BRANCH" 2>/dev/null | cut -f1)
[ "$HEAD" = "$SHA" ] || die "$SHA is not the head of $BRANCH now (${HEAD:-unknown})"
[[ "$SHA" != "$NOW"* ]] || { echo "INSTALLED-OK $NOW"; exit 0; }
T=$(mktemp -d "$WORK/in.XXXXXX") || die "no work folder"; trap 'rm -rf "$T"' EXIT
timeout 600 head -c $((MAX + 1)) > "$T/p.txz"; [ "$(stat -c %s "$T/p.txz")" -le "$MAX" ] || die "the package is too large"
[ "$(sha256sum < "$T/p.txz" | cut -c1-64)" = "$SUM" ] || die "the package did not arrive whole"
xz -dc -- "$T/p.txz" 2>/dev/null | head -c $((MAX_OUT + 1)) > "$T/p.tar"; [ "$(stat -c %s "$T/p.tar")" -le "$MAX_OUT" ] || die "the package is too large"
# الأسماءُ قبل الفكّ: ملفّاتٌ ومجلّداتٌ عاديّةٌ وحدها، بلا رابطٍ ولا «..» ولا مسارٍ مطلق، ولا سطرَ في اسم
tar --quoting-style=c -tvf "$T/p.tar" > "$T/list" 2>/dev/null || die "the package is not readable"
! grep -qv '^[-d]' "$T/list" || die "a link or a device in the package"
tar --quoting-style=c -tf "$T/p.tar" > "$T/names"; NAME=$(sed -n '1s#^"\([a-z0-9-]*\)/.*#\1#p' "$T/names"); [ -n "$NAME" ] || die "no folder in the package"
! grep -qvE "^\"$NAME/((FROM|gone|new\\.sums|all\\.sum|install\\.sh)|files/((app|data)/[^\"\\\\]*|SOURCE_COMMIT)?)?\"\$" "$T/names" \
  || die "only the owner installs this one: $(grep -vE "^\"$NAME/((FROM|gone|new\\.sums|all\\.sum|install\\.sh)|files/((app|data)/[^\"\\\\]*|SOURCE_COMMIT)?)?\"\$" "$T/names" | head -3 | tr '\n' ' ')"
! grep -qE '(^|["/])\.\.(/|"$)' "$T/names" || die "a path that leaves the folder"
mkdir "$T/x" && tar --no-same-owner --no-same-permissions -xf "$T/p.tar" -C "$T/x" || die "the package is not readable"; X="$T/x/$NAME"
for f in FROM gone new.sums all.sum files/SOURCE_COMMIT; do [ -f "$X/$f" ] || die "the package has no $f"; done
TO=$(cat "$X/files/SOURCE_COMMIT"); [[ "$TO" =~ ^[0-9a-f]{7,40}$ ]] && [[ "$SHA" == "$TO"* ]] || die "the package is not of $SHA"
[ "$(cat "$X/FROM")" = "$NOW" ] || die "the package is built over $(head -c 40 "$X/FROM"), and $NOW is installed. Run the deploy again"
OKP='(app|data)/[^[:cntrl:]\\]+'
! grep -qvE "^$OKP\$" "$X/gone" && ! grep -qE '(^|/)\.\.(/|$)' "$X/gone" || die "it removes what only the owner removes"
! grep -qvE "^[0-9a-f]{64}  ($OKP|SOURCE_COMMIT)\$" "$X/new.sums" || die "its list names what only the owner installs"
# ولا ملفَّ بلا بصمةٍ في القائمة، ولا بصمةَ بلا ملفّ
cmp -s <(cut -c67- "$X/new.sums" | LC_ALL=C sort) <(cd "$X/files" && find . -type f -printf '%P\n' | LC_ALL=C sort) || die "the files are not the listed ones"
# root يكتب ويمحو داخل المجلّد وحده. app/tmp يكتب فيه www-data، فيستطيع أن يزرع فيه رابطًا إلى النظام؛ وdata/laravel-ref رابطٌ إلى Laravel: لا شيءَ
# في حزمةٍ يمرّ بهما، ولا بأيّ رابطٍ في المركَّبة. («rm» في build يتبع رابطَ المجلّد، ولا يتبعه cp)
{ cut -c67- "$X/new.sums"; cat "$X/gone"; } | sed 's#/*$#/#' > "$T/paths"
! grep -qE '^(app/tmp|data/laravel-ref)/' "$T/paths" || die "it goes through a folder that is not its own: $(grep -m1 -E '^(app/tmp|data/laravel-ref)/' "$T/paths")"
while read -r d; do p="$O"; while [ -n "$d" ]; do p="$p/${d%%/*}"; d="${d#*/}"; [ ! -L "$p" ] || die "it goes through a link: $p"; done; done < <(sed 's#[^/]*/$##' "$T/paths" | grep . | sort -u)
[[ "$(cat "$X/all.sum")" =~ ^[0-9a-f]{64}$ ]] || die "no whole sum"
P="$WORK/$SHA"; rm -rf "$P"; chmod -R u=rwX,go=rX "$X" && mv "$X" "$P" && install -m 700 "$TOOL" "$P/install.sh" || die "no work folder"
echo "PACKAGE-OK $NOW -> $TO"
$BACKUP > "$WORK/backup.log" 2>&1 < /dev/null || die "no backup, so no install: see $WORK/backup.log"
echo "BACKUP-OK"
# مجلّدٌ جديدٌ في الحزمة يقرؤه www-data: من هنا فصاعدًا كصلاحيّات التركيب بيد المالك
umask 022
# لا يرث قفلَ المدخل ما يشغّله التركيب
if [ -n "$LIVE" ]; then bash "$LT" go "$P" < /dev/null 9>&-; r=$?; else bash "$P/install.sh" go < /dev/null 9>&-; r=$?; fi
[ $r = 0 ] && [ "$(installed)" = "$TO" ] || { echo "NOT-INSTALLED (code $r). Installed now: $(installed)"; shown; exit 1; }
# يبقى القائمُ والذي قبله (إليه يرجع install.sh back). وما قبلهما يُمحى: كلُّ نسخةٍ نحو 0.85GB
[ -n "$LIVE" ] || for d in "$R"/abaad-node.*; do [[ "${d##*/}" =~ ^abaad-node\.[0-9a-f]{4}$ ]] && [ -d "$d" ] && [ ! -L "$d" ] && [ "$d" != "$R/abaad-node.${NOW:0:4}" ] && rm -rf "$d"; done
for d in "$WORK"/*; do [[ "${d##*/}" =~ ^[0-9a-f]{40}$ ]] && [ "$d" != "$P" ] && [[ "${d##*/}" != "$NOW"* ]] && rm -rf "$d"; done
echo "INSTALLED-OK $TO"
