#!/bin/bash
#
# مدخلُ النشر بيد root — يُركَّب مرّةً بموافقة المالك المنفصلة (DEPLOYMENT.md «المدخلُ الثابت»):
#   install -o root -g root -m 0755 … /usr/local/sbin/abaad-deploy-entry
# و`command="/usr/local/sbin/abaad-deploy-entry"` في ملفّ مفاتيح يملكه root (AuthorizedKeysFile).
#
# ═══ لماذا ═══
# حسابُ النشر يملك الشجرة: نشرٌ خبيثٌ مرّةً يستطيع أن يغيّر scripts/deploy.sh في الشجرة فيجري
# بلا حرّاسه في النشر التالي. هذا المدخلُ لا يشغّل ما في الشجرة: يجلب main من GitHub، ويقرأ
# scripts/deploy.sh **من الإيداع الذي فحصته CI** بعينه — كائنًا كائنًا يُعاد حسابُ بصمته
# (الإيداع → الشجرة → scripts → الملفّ) فلا يُقبل كائنٌ عُبث به في .git — ثمّ يشغّله نصًّا
# (`bash -c`) لا ملفًّا. فتغييرُ deploy.sh يمرّ بالطلب وCI كأيّ كود، والمدخلُ نفسُه لا يتغيّر.
#
# ═══ وما لا يحرسه ═══
# عمليّةٌ حيّةٌ بحساب النشر نفسه (لا ملفٌّ مزروع) تملك ما يملكه هذا المدخل وهو يجري بحسابه.
#
# الوضعان:
#   عبر SSH (command=): SSH_ORIGINAL_COMMAND = بصمةٌ من ٤٠ خانة صغيرة، لا غير → النشر.
#   محلّيًّا بيد root:  sudo -u abaad-deploy -H /usr/local/sbin/abaad-deploy-entry rollback <إيداع>
#     → rollback-code.sh من رأس main على GitHub (بعد التحقّق نفسه). ولا يُقبل الرجوعُ عبر SSH:
#     command= لا يمرّر وسائط، فمفتاحُ CI لا يُرجع الكود.
set -euo pipefail

# ثوابتُ حرفيّة — لا تُقرأ من البيئة
readonly APP_DIR=/var/www/abaad
readonly BRANCH=main
readonly ENTRY_ENV=(PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8)

die() { printf '✗ %s\n' "$*" >&2; exit 1; }

# بيئةٌ نظيفة: لا BASH_ENV ولا GIT_* ولا ما سواها ممّا قد يصل. يبقى HOME (مخبأ npm) والبصمة
if [[ "${ABAAD_ENTRY_CLEAN:-}" != 1 ]]; then
    exec /usr/bin/env -i ABAAD_ENTRY_CLEAN=1 "${ENTRY_ENV[@]}" HOME="${HOME:-/nonexistent}" \
        USER="$(id -un)" LOGNAME="$(id -un)" SSH_ORIGINAL_COMMAND="${SSH_ORIGINAL_COMMAND:-}" \
        /bin/bash "$0" "$@"
fi
unset ABAAD_ENTRY_CLEAN
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_COUNT=2 \
       GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=/dev/null \
       GIT_CONFIG_KEY_1=core.fsmonitor GIT_CONFIG_VALUE_1=false

[[ "$(id -u)" != 0 ]] || die "لا يجري بحساب root — بحساب النشر (sudo -u abaad-deploy -H …)"

MODE=deploy
if (( $# > 0 )); then
    [[ $# -eq 2 && "$1" == rollback && "$2" =~ ^[0-9a-f]{7,40}$ ]] || die "الاستعمال: abaad-deploy-entry rollback <إيداع>"
    [[ -z "$SSH_ORIGINAL_COMMAND" ]] || die "الرجوعُ محلّيٌّ بيد root، لا عبر SSH"
    MODE=rollback; TARGET="$2"
else
    SHA="$SSH_ORIGINAL_COMMAND"
    [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die "ما أُرسل ليس بصمةَ إيداعٍ كاملة (٤٠ خانة ستّ‌عشريّة صغيرة) — لم يُلمس شيء"
fi

cd "$APP_DIR"
[[ -d .git && ! -L .git && -O .git ]] || die "$APP_DIR/.git ليس مجلّدًا يملكه حسابُ النشر"

# ‏.git نظيفٌ قبل الجلب — الفحصُ نفسُه في deploy.sh (لا insteadOf ولا sshCommand ولا include يوجّه الجلب)
git_tree_clean() {
    local g="$1" x hook keys k
    [[ -d "$g" && ! -L "$g" ]] || { echo "$g ليس مجلّدًا حقيقيًّا (رابطٌ أو gitfile)"; return 1; }
    for x in commondir config.worktree info/attributes; do
        [[ ! -e "$g/$x" && ! -L "$g/$x" ]] || { echo ".git/$x موجود — يُحيل git إلى إعدادٍ أو سماتٍ تُجري كودًا"; return 1; }
    done
    for x in hooks info config; do
        [[ ! -L "$g/$x" ]] || { echo ".git/$x رابطٌ رمزيّ"; return 1; }
    done
    hook="$(find "$g/hooks" -mindepth 1 ! -name '*.sample' -print -quit 2> /dev/null || true)"
    [[ -z "$hook" ]] || { echo "خطّافٌ في .git/hooks (${hook##*/})"; return 1; }
    keys="$(git config --file "$g/config" --list --name-only 2> /dev/null)" || { echo ".git/config لا يُقرأ"; return 1; }
    while IFS= read -r k; do
        case "$k" in
            ''|core.repositoryformatversion|core.filemode|core.bare|core.logallrefupdates|core.ignorecase|core.precomposeunicode) ;;
            remote.origin.url|remote.origin.fetch|"branch.$BRANCH.remote"|"branch.$BRANCH.merge") ;;
            *) echo "إعدادٌ غيرُ متوقَّع في .git/config ($k)"; return 1 ;;
        esac
    done <<<"$keys"
}
WHY="$(git_tree_clean "$APP_DIR/.git")" || die "$WHY — نظّف .git بحساب root. لم يُلمس شيء"

# الجلبُ بمواصفةٍ صريحة لا بإعداد .git: origin/main = main على GitHub، ولو عُبث بالمرجع المحلّيّ
git fetch --quiet --no-tags origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" \
    || die "تعذّر جلبُ $BRANCH — لم يُلمس شيء"
MAIN="$(git rev-parse --verify "refs/remotes/origin/$BRANCH^{commit}")"
if [[ "$MODE" == deploy ]]; then
    git merge-base --is-ancestor "$SHA" "$MAIN" 2> /dev/null || die "الإيداع $SHA ليس على $BRANCH — لم يُلمس شيء"
    FROM="$SHA"; WANT=scripts/deploy.sh
else
    FROM="$MAIN"; WANT=scripts/rollback-code.sh
fi

# كائنٌ كائنًا: يُقرأ مرّةً، وتُعاد بصمتُه، ويُؤخذ منه ما بعده
verify() { # <type> <id> [name] → يطبع بصمةَ name في الشجرة، أو المحتوى للملفّ
    git cat-file "$1" "$2" | perl -e '
        use Digest::SHA qw(sha1_hex); binmode STDIN; local $/; my $d = <STDIN> // "";
        my ($t, $id, $name) = @ARGV;
        sha1_hex("$t " . length($d) . "\0" . $d) eq $id or exit 3;
        if ($t eq "commit") { $d =~ /\Atree ([0-9a-f]{40})\n/ or exit 4; print $1; exit 0 }
        if ($t eq "tree") { while ($d =~ /\G(\d+) ([^\0]+)\0(.{20})/sg) { if ($2 eq $name) { print unpack("H*", $3); exit 0 } } exit 4 }
        print $d; print "\x01";' "$@"
}
TREE="$(verify commit "$FROM")"          || die "كائنُ الإيداع $FROM لا يطابق بصمته — .git عُبث به. لم يُلمس شيء"
SCRIPTS="$(verify tree "$TREE" scripts)" || die "شجرةُ $FROM لا تطابق بصمتها — لم يُلمس شيء"
BLOB="$(verify tree "$SCRIPTS" "${WANT#scripts/}")" || die "scripts/ في $FROM لا تطابق بصمتها — لم يُلمس شيء"
BODY="$(verify blob "$BLOB")"            || die "$WANT في $FROM لا يطابق بصمته — لم يُلمس شيء"
BODY="${BODY%$'\x01'}"

if [[ "$MODE" == deploy ]]; then
    printf 'المدخل: scripts/deploy.sh من %s (%s)\n' "${SHA:0:12}" "${BLOB:0:12}"
    exec /usr/bin/env DEPLOY_DETACHED=1 SSH_ORIGINAL_COMMAND="$SHA" /bin/bash -c "$BODY" deploy.sh
else
    printf 'المدخل: scripts/rollback-code.sh من رأس %s %s (%s)\n' "$BRANCH" "${MAIN:0:12}" "${BLOB:0:12}"
    exec /usr/bin/env -u SSH_ORIGINAL_COMMAND ROLLBACK_DETACHED=1 /bin/bash -c "$BODY" rollback-code.sh "$TARGET"
fi
