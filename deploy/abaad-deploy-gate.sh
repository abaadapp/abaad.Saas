#!/bin/bash
#
# بوابةُ موافقة المالك — تُركَّب على الخادم خارج شجرة الكود، ولا يعدّلها نشر.
#
# لا تُركَّب يدويًّا: يركّبها deploy/install-gate.sh (بموافقة المالك وحدها)، فيُثبّت
# إعداداتِها قيمًا حرفيّة في النسخة المركّبة — لا تُقرأ من البيئة هناك:
#
#   /usr/local/sbin/abaad-deploy-gate        (root:root، 0755)
#   /etc/abaad/approvers                     (root:root، 0644 — المفاتيحُ العامّة فقط)
#   /var/lib/abaad-gate/approvals.used       (root:abaad-deploy، 0660، chattr +a)
#   /etc/ssh/authorized_keys/abaad-deploy    (root:root، 0644 — لا يملكه حسابُ النشر)
#   /usr/local/lib/abaad-gate/{deploy,rollback-code}.sh (root:root، 0644) — ما يُشغَّل بعد التوقيع،
#                                            ببصمة sha256 مثبّتةٍ حرفيًّا في البوّابة
#
# وفي ملفّ المفاتيح الذي يملكه root:
#   command="/usr/local/sbin/abaad-deploy-gate",restrict ssh-ed25519 AAAA… abaad-deploy-gate
#
# ═══ لماذا هنا ═══
#
# كلُّ حاجزٍ على GitHub يقوم تحت هويّة حساب المالك، وجلساتُ Claude على الجهاز
# نفسه بتوكنه ومفاتيحه. فالحاجزُ هنا على الخادم: لا يمرّ نشرٌ ولا رجوعٌ بلا **توقيعٍ**
# من مفتاحٍ خاصٍّ لا يملكه الجهاز (Secure Enclave بلمسة بصمة، أو مفتاح FIDO).
#
# ═══ ما يفحصه (وأيٌّ منها يسقط يوقف كلَّ شيء قبل أن يُلمس الكود، بالرمز 77) ═══
#   1. الأمرُ الواصل بصيغةٍ صارمة: `<deploy|rollback> <sha40> <رسالة b64> <توقيع b64>`.
#   2. التوقيعُ صحيحٌ بمفتاحٍ في approvers، وفي نطاق abaad-approval.
#   3. الرسالةُ الموقَّعة تقول الإجراءَ نفسَه والإيداعَ نفسَه الواصلين.
#   4. لم تنتهِ صلاحيتُها، ولا تتجاوز ساعةً من الآن، ولم يُستعمل رقمُها (nonce) من قبل —
#      والفحصُ والحرقُ تحت قفلٍ واحد، فلا يمرّ التوقيعُ نفسُه مرّتين بالتوازي.
#   5. للنشر: كلُّ تشغيلٍ للفحوص الستة على رأس الطلب المدموج ناجحٌ (`filter=all`: فشلٌ
#      ثمّ إعادةٌ خضراء = رفض؛ إعادةُ الفحص ليست نجاحًا)، وكذلك «شجرة main هي ما اجتاز
#      CI الطلب» على الإيداع نفسه.
#      للرجوع: الإيداعُ سلفٌ لـorigin/main ولما على الخادم الآن (محلّيًّا، بلا GitHub).
#   وبعدها يُحرق الرقم، ويُشغَّل deploy.sh (أو rollback-code.sh) على الإيداع الموقَّع وحده.
#
# وأيُّ خطأٍ غيرِ متوقَّع قبل التشغيل (jq، شبكة، ملفٌّ لا يُكتب) = 77 أيضًا: لا رمزَ آخر
# يخرج من البوّابة إلّا رمزُ سكربت النشر نفسه بعد أن يبدأ.

set -euo pipefail

refuse() { printf 'مرفوض: %s\n' "$*" >&2; exit 77; }

# كلُّ خروجٍ قبل تشغيل السكربت يمرّ من هنا: يُنظَّف المجلّد المؤقّت، وأيُّ رمزٍ غيرِ 0 و77
# (jq، mkdir، شبكة…) يصير 77 — فلا يُقرأ سقوطٌ غيرُ متوقَّع على أنّه شيءٌ آخر غيرُ «رفض».
WORK=""
on_exit() {
    local rc=$?
    [[ -z "$WORK" ]] || rm -rf "$WORK"
    if (( rc != 0 && rc != 77 )); then
        printf 'مرفوض: خطأٌ غيرُ متوقَّع في البوّابة (الرمز %s) — لا نشر\n' "$rc" >&2
        exit 77
    fi
}
trap on_exit EXIT

# >>> الإعدادات — تُقرأ من البيئة هنا للاختبار وحده؛ install-gate.sh يستبدل هذا المقطع
# كلَّه بثوابتَ حرفيّة (readonly) في النسخة المركّبة. لا تُضِف إعدادًا خارجه، ولا تُسمِّ
# إعدادًا باسمٍ يقرؤه deploy.sh غيرَ APP_DIR (STATE_DIR مثلًا): ما ورثته البيئةُ يُصدَّر بقيمته هنا.
APP_DIR="${APP_DIR:-/var/www/abaad}"
APPROVERS="${APPROVERS:-/etc/abaad/approvers}"
GATE_STATE_DIR="${GATE_STATE_DIR:-/var/lib/abaad-gate}"
USED_FILE="${USED_FILE:-$GATE_STATE_DIR/approvals.used}"
REPO="${REPO:-abaadapp/abaad.Saas}"
GITHUB_API="${GITHUB_API:-https://api.github.com}"
MAX_TTL="${MAX_TTL:-3600}"
LOCK_WAIT="${LOCK_WAIT:-60}"
GATE_PATH="${GATE_PATH:-/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin}"
DEPLOY_SCRIPT="${DEPLOY_SCRIPT:-$APP_DIR/scripts/deploy.sh}"
DEPLOY_SCRIPT_SHA256="${DEPLOY_SCRIPT_SHA256:-}"
ROLLBACK_SCRIPT="${ROLLBACK_SCRIPT:-$APP_DIR/scripts/rollback-code.sh}"
ROLLBACK_SCRIPT_SHA256="${ROLLBACK_SCRIPT_SHA256:-}"
DEPLOY_CMD="${DEPLOY_CMD:-/bin/bash $DEPLOY_SCRIPT}"
ROLLBACK_CMD="${ROLLBACK_CMD:-/bin/bash $ROLLBACK_SCRIPT}"
GATE_INSTALLED="${GATE_INSTALLED:-0}"
NOW="${NOW:-$(date +%s)}"
# <<< الإعدادات

export PATH="$GATE_PATH"
NAMESPACE="abaad-approval"

REQUIRED_CHECKS=(
    'إثبات الشجرة المختبَرة'
    'الاختبارات (PostgreSQL 0/3)'
    'الاختبارات (PostgreSQL 1/3)'
    'الاختبارات (PostgreSQL 2/3)'
    'الاختبارات (SQLite)'
    'الواجهة (أنواع + اختبارات + بناء)'
)
MAIN_TREE_CHECK='شجرة main هي ما اجتاز CI الطلب'

CMD="${SSH_ORIGINAL_COMMAND:-}"
[[ -n "$CMD" ]] || refuse "لا أمر. الصيغة: <deploy|rollback> <sha> <رسالة> <توقيع>"
read -r ACTION SHA MSG_B64 SIG_B64 EXTRA <<<"$CMD"
[[ -z "${EXTRA:-}" ]] || refuse "أمرٌ فيه زيادة"
[[ "$ACTION" == deploy || "$ACTION" == rollback ]] || refuse "إجراءٌ غير معروف"
[[ "${SHA:-}" =~ ^[0-9a-f]{40}$ ]] || refuse "الإيداع يجب أن يكون ٤٠ خانة كاملة"
[[ "${MSG_B64:-}" =~ ^[A-Za-z0-9+/=]+$ && "${SIG_B64:-}" =~ ^[A-Za-z0-9+/=]+$ ]] || refuse "الرسالة أو التوقيع ليسا base64"
[[ -r "$APPROVERS" ]] || refuse "لا ملفَّ موافقين (${APPROVERS}) — لا نشر"

# النسخةُ المركّبة تتحقّق أنّ ما تعتمد عليه ليس بيد حساب النشر: لو كتب approvers أو البوّابةَ
# نفسَها أو مسح سجلَّ الموافقات لتجاوزها كودٌ يشغّله هو (B10). أيُّ تركيبٍ ناقص = رفض.
if [[ "$GATE_INSTALLED" == 1 ]]; then
    [[ ! -w "$APPROVERS" ]] || refuse "ملفُّ الموافقين يكتبه حسابُ النشر — التركيبُ غيرُ محصَّن"
    [[ ! -w "${BASH_SOURCE[0]}" ]] || refuse "البوّابةُ يكتبها حسابُ النشر — التركيبُ غيرُ محصَّن"
    [[ ! -w "$(dirname "$USED_FILE")" ]] || refuse "مجلّدُ سجلّ الموافقات يكتبه حسابُ النشر — التركيبُ غيرُ محصَّن"
    ATTRS="$(lsattr -d -- "$USED_FILE" 2> /dev/null | awk '{print $1}')" || ATTRS=""
    [[ "$ATTRS" == *a* ]] || refuse "سجلُّ الموافقات ليس للإلحاق وحده (chattr +a) — التركيبُ غيرُ محصَّن"

    # وما يُشغَّل بعد التوقيع نسخةٌ يملكها root خارج الشجرة، ببصمةٍ ثُبّتت حرفيًّا عند التركيب —
    # لا scripts/deploy.sh في /var/www/abaad الذي يملكه حسابُ النشر فيغيّره كودُ نشرٍ سابق.
    # ويُفحص قبل الحرق: تركيبٌ معطوب لا يستهلك موافقة.
    if [[ "$ACTION" == deploy ]]; then
        PIN_SCRIPT="$DEPLOY_SCRIPT"; PIN_SUM="$DEPLOY_SCRIPT_SHA256"; PIN_CMD="$DEPLOY_CMD"
    else
        PIN_SCRIPT="$ROLLBACK_SCRIPT"; PIN_SUM="$ROLLBACK_SCRIPT_SHA256"; PIN_CMD="$ROLLBACK_CMD"
    fi
    [[ "$PIN_CMD" == "/bin/bash $PIN_SCRIPT" ]] || refuse "أمرُ التشغيل ليس النسخةَ المثبّتة — التركيبُ غيرُ محصَّن"
    [[ "$PIN_SCRIPT" == /* && "$PIN_SCRIPT" != "$APP_DIR"/* ]] || refuse "سكربتُ ${ACTION} داخل شجرة حساب النشر — التركيبُ غيرُ محصَّن"
    [[ -f "$PIN_SCRIPT" && ! -L "$PIN_SCRIPT" ]] || refuse "لا نسخةَ مثبّتة لسكربت ${ACTION} (${PIN_SCRIPT})"
    [[ ! -w "$PIN_SCRIPT" && ! -w "$(dirname "$PIN_SCRIPT")" ]] || refuse "نسخةُ سكربت ${ACTION} يكتبها حسابُ النشر — التركيبُ غيرُ محصَّن"
    if command -v sha256sum > /dev/null; then PIN_NOW="$(sha256sum < "$PIN_SCRIPT")"; else PIN_NOW="$(shasum -a 256 < "$PIN_SCRIPT")"; fi
    PIN_NOW="${PIN_NOW%% *}"
    [[ "$PIN_SUM" =~ ^[0-9a-f]{64}$ && "$PIN_NOW" == "$PIN_SUM" ]] \
        || refuse "نسخةُ سكربت ${ACTION} المثبّتة لا تطابق بصمتَها (${PIN_NOW}) — أعِد التركيب: install-gate.sh --owner-approved --gate-only"
fi

# وما يقرؤه git من الشجرة فيُجري به كودًا: .git يملكه حسابُ النشر، فكودُ نشرٍ سابق (اعتماديّةٌ خبيثة)
# يزرع خطّافًا أو إعدادًا يجري في النشر التالي بعد التوقيع. فلا يُقبل إلّا .git مجلّدٌ حقيقيّ بلا خطّاف،
# وبلا info/attributes، وإعدادُه مفاتيحُ نسخةٍ عاديّة وحدها (لا include ولا filter ولا fsmonitor ولا
# sshCommand ولا hooksPath ولا insteadOf). ويُفحص قبل الحرق: شجرةٌ ملوَّثة لا تستهلك موافقة.
# (deploy.sh وrollback-code.sh يُشغّلان git بلا خطّافات ولا ~/.gitconfig على أيّ حال.)
GIT_TREE="$APP_DIR/.git"
if [[ -e "$GIT_TREE" || -L "$GIT_TREE" ]]; then
    [[ -d "$GIT_TREE" && ! -L "$GIT_TREE" ]] || refuse "${GIT_TREE} ليس مجلّدًا حقيقيًّا (رابط أو gitfile) — نظّف الشجرة بحساب root"
    # وما يُحيل git إلى إعدادٍ أو خطّافاتٍ خارج .git: commondir (يُقرأ منه config وinfo/attributes)،
    # وconfig.worktree، وروابطُ مكانَ hooks أو info أو config
    for x in commondir config.worktree; do
        [[ ! -e "$GIT_TREE/$x" && ! -L "$GIT_TREE/$x" ]] || refuse ".git/${x} موجود — يُحيل git إلى إعدادٍ خارج الشجرة. نظّف الشجرة بحساب root"
    done
    for x in hooks info config; do
        [[ ! -L "$GIT_TREE/$x" ]] || refuse ".git/${x} رابطٌ رمزيّ — نظّف الشجرة بحساب root"
    done
    HOOK="$(find "$GIT_TREE/hooks" -mindepth 1 ! -name '*.sample' -print -quit 2> /dev/null || true)"
    [[ -z "$HOOK" ]] || refuse "خطّافٌ في .git/hooks (${HOOK##*/}) — لا يجري بعد التوقيع ما زرعه نشرٌ سابق. نظّف الشجرة بحساب root"
    [[ ! -e "$GIT_TREE/info/attributes" ]] || refuse ".git/info/attributes موجود — نظّف الشجرة بحساب root"
    GIT_KEYS="$(GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 git config --file "$GIT_TREE/config" --list --name-only 2> /dev/null)" \
        || refuse ".git/config لا يُقرأ"
    while IFS= read -r k; do
        case "$k" in
            ''|core.repositoryformatversion|core.filemode|core.bare|core.logallrefupdates|core.ignorecase|core.precomposeunicode) ;;
            remote.origin.url|remote.origin.fetch|branch.main.remote|branch.main.merge) ;;
            *) refuse "إعدادٌ غير متوقَّع في .git/config (${k}) — قد يُجري كودًا بعد التوقيع. نظّف الشجرة بحساب root" ;;
        esac
    done <<<"$GIT_KEYS"
fi

# الأدواتُ لا تقرأ إعداداتٍ من بيت حساب النشر (~/.curlrc، ~/.jq، ~/.gitconfig): بيتُه يكتبه
# كودٌ يشغّله النشر. ويعود البيتُ قبل تشغيل السكربت (مخابئُ npm وcomposer فيه).
ORIG_HOME="${HOME:-}"
export HOME=/nonexistent

WORK="$(mktemp -d "${TMPDIR:-/tmp}/abaad-gate.XXXXXX")" || refuse "تعذّر إنشاءُ مجلّدٍ مؤقّت"
printf '%s' "$MSG_B64" | base64 -d > "$WORK/msg" 2> /dev/null || refuse "الرسالة لا تُفكّ"
printf '%s' "$SIG_B64" | base64 -d > "$WORK/sig" 2> /dev/null || refuse "التوقيع لا يُفكّ"
(( $(wc -c < "$WORK/msg") < 1024 && $(wc -c < "$WORK/sig") < 4096 )) || refuse "حجمٌ غير معقول"

# (٢) التوقيعُ بمفتاحٍ في approvers وفي نطاق الموافقة
ssh-keygen -Y verify -f "$APPROVERS" -I owner -n "$NAMESPACE" -s "$WORK/sig" < "$WORK/msg" > "$WORK/verify.out" 2>&1 \
    || refuse "التوقيع غير صحيح"

# (٣) الرسالةُ تقول ما يقوله الأمر — تُقرأ سطرًا سطرًا بلا eval
EXPECT_HEAD="abaad-approval v1"
LINES=()
while IFS= read -r line || [[ -n "$line" ]]; do LINES+=("$line"); done < "$WORK/msg"
[[ ${#LINES[@]} -eq 5 && "${LINES[0]}" == "$EXPECT_HEAD" ]] || refuse "صيغة الرسالة غير معروفة"
M_ACTION=""; M_SHA=""; M_EXP=""; M_NONCE=""
for l in "${LINES[@]:1}"; do
    case "$l" in
        action=*)  M_ACTION="${l#action=}" ;;
        sha=*)     M_SHA="${l#sha=}" ;;
        expires=*) M_EXP="${l#expires=}" ;;
        nonce=*)   M_NONCE="${l#nonce=}" ;;
        *) refuse "سطرٌ غير معروف في الرسالة" ;;
    esac
done
[[ "$M_ACTION" == "$ACTION" ]] || refuse "الموافقةُ على «${M_ACTION}» لا «${ACTION}»"
[[ "$M_SHA" == "$SHA" ]] || refuse "الموافقةُ على إيداعٍ آخر"
[[ "$M_EXP" =~ ^[0-9]{9,11}$ ]] || refuse "انتهاءٌ غير صالح"
[[ "$M_NONCE" =~ ^[0-9a-f]{32}$ ]] || refuse "رقمٌ غير صالح"

# (٤) الصلاحيةُ
(( M_EXP > NOW )) || refuse "انتهت صلاحيةُ الموافقة"
(( M_EXP <= NOW + MAX_TTL )) || refuse "صلاحيةٌ أطول من المسموح"

# والاستعمالُ: يُفتح السجلُّ للإلحاق (يعمل مع chattr +a) ويُقفل حتى الحرق — فتوقيعٌ واحدٌ
# يصل مرّتين بالتوازي ينتظر ثانيه الأوّلَ ثمّ يرى رقمَه محروقًا. والوصفُ 7 لا 9 (قفلُ deploy.sh).
# ولا mkdir ولا touch: المجلّدُ يملكه root، والسجلُّ يُنشأ عند التركيب.
command -v flock > /dev/null || refuse "flock غير موجود — لا تُقبل موافقةٌ بلا قفل"
{ exec 7>> "$USED_FILE"; } 2> /dev/null || refuse "سجلُّ الموافقات لا يُكتب (${USED_FILE})"
flock -w "$LOCK_WAIT" 7 || refuse "موافقةٌ أخرى قيدُ الفحص الآن — أعِد بعد قليل"
# grep: 0 وُجد، 1 لم يوجد، وغيرُهما (سجلٌّ لا يُقرأ) رفض — لا يُقرأ خطأُ القراءة «لم يُستعمل»
USED_RC=0; grep -qxF -- "$M_NONCE" "$USED_FILE" || USED_RC=$?
(( USED_RC != 0 )) || refuse "هذه الموافقةُ استُعملت من قبل"
(( USED_RC == 1 )) || refuse "سجلُّ الموافقات لا يُقرأ (${USED_FILE})"

# (٥) ما سيُشغَّل
api() { curl -q -fsS --max-time 20 -H 'Accept: application/vnd.github+json' "$GITHUB_API/repos/$REPO/$1"; }

if [[ "$ACTION" == deploy ]]; then
    api "commits/$SHA" > "$WORK/commit.json" || refuse "تعذّرت قراءةُ الإيداع من GitHub"
    PARENTS="$(jq -e '.parents | length' "$WORK/commit.json" 2> /dev/null)" || refuse "ردُّ GitHub على الإيداع غيرُ مقروء"
    [[ "$PARENTS" == 2 ]] || refuse "لا يُنشر إلا دمجُ طلبٍ (إيداعان أصل)؛ هذا له ${PARENTS}"
    HEAD_SHA="$(jq -er '.parents[1].sha' "$WORK/commit.json" 2> /dev/null)" || refuse "رأسُ الطلب غير مقروء"
    [[ "$HEAD_SHA" =~ ^[0-9a-f]{40}$ ]] || refuse "رأسُ الطلب غير مقروء"

    # كلُّ التشغيلات لا آخرُها: بلا filter=all يُعيد GitHub أحدثَ تشغيلٍ لكلّ اسم، فيُخفي
    # فشلًا تلته إعادةٌ خضراء (ثبت على الدمج #372). وما قُصّ من الصفحة يُرفض لا يُفترض نجاحُه.
    runs() { # <sha> <file>
        api "commits/$1/check-runs?per_page=100&filter=all" > "$WORK/raw-$1.json" || return 1
        local total got
        total="$(jq -e '.total_count' "$WORK/raw-$1.json" 2> /dev/null)" || return 1
        got="$(jq -e '.check_runs | length' "$WORK/raw-$1.json" 2> /dev/null)" || return 1
        [[ "$total" =~ ^[0-9]+$ && "$got" =~ ^[0-9]+$ ]] || return 1
        (( total <= got )) || return 1
        jq -ec '[.check_runs[] | select(.app.slug == "github-actions") | {name, conclusion}]' "$WORK/raw-$1.json" > "$2" 2> /dev/null
    }
    runs "$HEAD_SHA" "$WORK/head-runs.json" || refuse "تعذّرت قراءةُ كلّ فحوص رأس الطلب"
    runs "$SHA" "$WORK/main-runs.json" || refuse "تعذّرت قراءةُ كلّ فحوص الإيداع"

    # تشغيلٌ واحدٌ على الأقلّ، وكلُّ تشغيلٍ بهذا الاسم success — لا failure ولا cancelled ولا
    # skipped ولا null (ما زال يعمل)، ولو تلته إعادةٌ خضراء
    all_green() { # <runs-file> <name>
        local n bad
        n="$(jq -e --arg n "$2" '[.[] | select(.name == $n)] | length' "$1" 2> /dev/null)" || return 1
        bad="$(jq -e --arg n "$2" '[.[] | select(.name == $n and .conclusion != "success")] | length' "$1" 2> /dev/null)" || return 1
        [[ "$n" =~ ^[0-9]+$ && "$bad" =~ ^[0-9]+$ ]] || return 1
        (( n >= 1 && bad == 0 ))
    }
    for name in "${REQUIRED_CHECKS[@]}"; do
        all_green "$WORK/head-runs.json" "$name" \
            || refuse "فحصٌ لم ينجح في كلّ تشغيلاته (فشلٌ أو إلغاءٌ ولو تلته إعادةٌ خضراء)، أو غائب، على رأس الطلب ${HEAD_SHA}: ${name}"
    done
    all_green "$WORK/main-runs.json" "$MAIN_TREE_CHECK" || refuse "بوّابةُ «${MAIN_TREE_CHECK}» لم تنجح في كلّ تشغيلاتها على ${SHA}"
else
    # الرجوعُ لا يمرّ بـGitHub ولا بالفحوص — فلا يُقبل إلّا إلى ما سبق نشرُه: سلفٌ لـmain كما
    # جُلب آخرَ مرّة، ولما على الخادم الآن. وإلّا صار «رجوعٌ» إلى إيداعٍ لم يُفحص نشرًا بلا فحوص.
    git -C "$APP_DIR" merge-base --is-ancestor "$SHA" refs/remotes/origin/main 2> /dev/null \
        || refuse "الرجوعُ إلى ${SHA} مرفوض: ليس على main"
    git -C "$APP_DIR" merge-base --is-ancestor "$SHA" HEAD 2> /dev/null \
        || refuse "الرجوعُ إلى ${SHA} مرفوض: ليس سلفًا لما على الخادم الآن — هذا نشرٌ لا رجوع"
fi

# كلُّ شيءٍ سليم: يُحرق الرقمُ قبل التشغيل فلا يُعاد، ثم يعمل السكربت على الإيداع الموقَّع وحده
printf '%s\n' "$M_NONCE" >&7 || refuse "تعذّر تسجيلُ الموافقة"
printf 'موافقة صالحة: %s %s (تنتهي %s)\n' "$ACTION" "$SHA" "$M_EXP" >&2

export DEPLOY_SHA="$SHA"
# النسخةُ المثبّتة لا يمسّها git، فتُشغَّل هي نفسُها: لا نسخةَ في /tmp يكتبها حسابُ النشر بين النسخ والتشغيل
if [[ "$GATE_INSTALLED" == 1 ]]; then export DEPLOY_DETACHED=1 ROLLBACK_DETACHED=1; fi
export HOME="$ORIG_HOME"
cd "$APP_DIR" || refuse "لا مشروع في ${APP_DIR}"
# exec يستبدل البوّابة فلا يجري on_exit: يُنظَّف هنا، ويُفلت القفل (الرقمُ محروقٌ قبله)
rm -rf "$WORK"; WORK=""
trap - EXIT
exec 7>&-
if [[ "$ACTION" == deploy ]]; then
    # shellcheck disable=SC2086
    exec $DEPLOY_CMD
else
    # shellcheck disable=SC2086
    exec $ROLLBACK_CMD "$SHA"
fi
