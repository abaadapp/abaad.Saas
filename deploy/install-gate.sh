#!/bin/bash
#
# ╔══════════════════════════════════════════════════════════════════════════════╗
# ║  لا يُشغَّل على الخادم إلّا بموافقة المالك الصريحة — ومعها جلسةُ root مفتوحة.   ║
# ║  لا يُشغَّل من نشر، ولا من سير عمل، ولا من جلسة Claude.                         ║
# ╚══════════════════════════════════════════════════════════════════════════════╝
#
# يركّب بوّابةَ موافقة المالك (deploy/abaad-deploy-gate.sh) بحيث **لا يستطيع حسابُ النشر
# تجاوزها** (B10): كلُّ ما تعتمد عليه البوّابة يملكه root، وحسابُ النشر — الذي يشغّل
# composer وnpm وكودَ كلّ إيداعٍ يُنشر — لا يكتب منه شيئًا.
#
#   ١. البوّابةُ في /usr/local/sbin/abaad-deploy-gate (root، 0755) بإعداداتٍ **حرفيّة**
#      (readonly) لا تُقرأ من البيئة (B11)، و#!/bin/bash، وPATH ثابت.
#   ٢. /etc/abaad/approvers (root، 0644): المفاتيحُ العامّة للموافقين — سطرٌ لكلّ مفتاح.
#   ٣. /var/lib/abaad-gate/approvals.used (root:abaad-deploy، 0660، chattr +a) في مجلّدٍ
#      يملكه root (0755): حسابُ النشر يُلحق رقمًا ولا يمحو ولا يقصّ ولا يحذف.
#   ٤. مفاتيحُ SSH لحساب النشر في /etc/ssh/authorized_keys/abaad-deploy (root، 0644) عبر
#      `Match User abaad-deploy` + `AuthorizedKeysFile` — لا في ~/.ssh الذي يملكه هو.
#      يُنسخ إليه سطرُ النشر الحاليّ **كما هو** (فلا تتغيّر طريقةُ النشر اليوم)، ويُضاف بجانبه
#      سطرُ البوّابة بمفتاحٍ **جديد**: command="/usr/local/sbin/abaad-deploy-gate",restrict
#   ٤ب. scripts/deploy.sh وscripts/rollback-code.sh من **هذه** النسخة النظيفة إلى
#      /usr/local/lib/abaad-gate/ (root، 0644)، وبصمتاهما sha256 ثوابتُ في البوّابة: فما يجري بعد
#      التوقيع لا يكتبه حسابُ النشر. وتعديلُهما في طلبٍ لاحق لا يسري على الخادم حتى يُعاد
#      `--gate-only` من نسخةٍ نظيفة بموافقة المالك.
#   ٥. `PermitUserRC no` وبلا تمرير، وصدفةُ حساب النشر /bin/sh: bash على Ubuntu مبنيٌّ
#      ليقرأ ~/.bashrc حين يشغّله sshd — وذاك الملفّ يكتبه حسابُ النشر، فيجري قبل البوّابة.
#
# لا يُعيد تحميل sshd بنفسه: يفحص (`sshd -t`) ويقارن الإعدادَ الفعّال لـroot قبل وبعد،
# ثمّ يطبع أمرَ إعادة التحميل وأوامرَ التحقّق. وكلُّ ما يغيّره يُنسخ قبله إلى
# /root/abaad-gate-backup-<وقت>/.
#
# ═══ الاستعمال ═══
#
#   # التركيب (root، بموافقة المالك):
#   sudo bash deploy/install-gate.sh --owner-approved --ci-key /root/gate-ci.pub --approvers /root/approvers.new
#   # إعادةُ تركيب البوّابة وحدها من نسخةٍ نظيفة (بوّابةٌ معطوبة أو محذوفة):
#   sudo bash deploy/install-gate.sh --owner-approved --gate-only
#   # العودةُ إلى ما قبل البوّابة (حسابُ النشر يقرأ ~/.ssh/authorized_keys كما كان):
#   sudo bash deploy/install-gate.sh --owner-approved --restore-pre-gate
#   # الخطوة D — بعد أوّل نشرٍ موقَّعٍ ناجح، بموافقةٍ منفصلة: حذفُ سطر النشر القديم بلا توقيع
#   # (command=…/scripts/deploy.sh) من ملفّ المفاتيح الذي يملكه root، ونسختُه في النسخ الاحتياطيّة:
#   sudo bash deploy/install-gate.sh --owner-approved --remove-old-deploy-line
#   # والرجوعُ عنها (يُعيد الملفَّ من آخر نسخةٍ قبل الحذف):
#   sudo bash deploy/install-gate.sh --owner-approved --restore-old-deploy-line
#   # قراءةٌ فقط، بلا root ولا موافقة: النسخةُ المركّبة كما ستكون (لمقارنة sha256)
#   bash deploy/install-gate.sh --render-gate | sha256sum
#
#   # الاختبار وحده: PREFIX مجلّدٌ معزول يقوم مقامَ «/»، بلا root. لا chown ولا chattr ولا
#   # usermod ولا sshd: تُكتب في $PREFIX/install-actions.log بدل أن تُنفَّذ.
#   PREFIX=/tmp/sb bash deploy/install-gate.sh --ci-key … --approvers …

set -euo pipefail
umask 022

die()  { printf '✗ %s\n' "$*" >&2; exit 2; }
note() { printf '  ✓ %s\n' "$*"; }

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GATE_SRC="$SRC_DIR/abaad-deploy-gate.sh"
DEPLOY_USER="abaad-deploy"
GATE_KEY_COMMENT="abaad-deploy-gate"

MODE=install; APPROVED=0; CI_KEY=""; APPROVERS_IN=""
while [[ $# -gt 0 ]]; do
    case "$1" in
        --owner-approved)   APPROVED=1; shift ;;
        --ci-key)           CI_KEY="${2:-}"; shift 2 ;;
        --approvers)        APPROVERS_IN="${2:-}"; shift 2 ;;
        --gate-only)        MODE=gate-only; shift ;;
        --restore-pre-gate) MODE=restore; shift ;;
        --render-gate)      MODE=render; shift ;;
        --remove-old-deploy-line)  MODE=remove-old; shift ;;
        --restore-old-deploy-line) MODE=restore-old; shift ;;
        *) die "وسيطٌ غير معروف: $1" ;;
    esac
done

# ═══ أين: النظامُ الحقيقيّ (بموافقة) أو مجلّدُ اختبار ═══
P="${PREFIX:-}"
if [[ "$MODE" == render ]]; then
    SANDBOX=0; P=""
elif [[ -n "$P" && "$P" != "/" ]]; then
    SANDBOX=1
    [[ -d "$P" ]] || die "PREFIX غير موجود: $P"
    P="$(cd "$P" && pwd -P)"
    [[ "$P" != "/" ]] || die "PREFIX يشير إلى / — هذا النظامُ الحقيقيّ"
    [[ "$(id -u)" != 0 ]] || die "وضعُ الاختبار (PREFIX) لا يجري بحساب root"
else
    SANDBOX=0; P=""
    [[ "$APPROVED" == 1 ]] || die "لا يُشغَّل على النظام الحقيقيّ بلا --owner-approved (موافقةُ المالك الصريحة). للاختبار: PREFIX=<مجلّد>"
    [[ "$(id -u)" == 0 ]] || die "التركيبُ على النظام الحقيقيّ بحساب root وحده"
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
ACTIONS="$P/install-actions.log"
BACKUP="$P/root/abaad-gate-backup-$STAMP"
DEPLOY_HOME="$P/home/$DEPLOY_USER"
GATE_BIN="$P/usr/local/sbin/abaad-deploy-gate"
APPROVERS_FILE="$P/etc/abaad/approvers"
STATE_DIR="$P/var/lib/abaad-gate"
USED_FILE="$STATE_DIR/approvals.used"
KEYS_DIR="$P/etc/ssh/authorized_keys"
KEYS_FILE="$KEYS_DIR/$DEPLOY_USER"
DROPIN="$P/etc/ssh/sshd_config.d/50-abaad-deploy-gate.conf"
# ما يُشغَّل بعد التوقيع: نسخٌ يملكها root من هذه النسخة النظيفة — لا من شجرة حساب النشر
LIB_DIR="$P/usr/local/lib/abaad-gate"
SCRIPTS_SRC="$(cd "$SRC_DIR/../scripts" 2> /dev/null && pwd || true)"
if [[ -n "$P" && -n "${SANDBOX_SCRIPTS_DIR:-}" ]]; then SCRIPTS_SRC="$SANDBOX_SCRIPTS_DIR"; fi
sha256_of() { if command -v sha256sum > /dev/null; then sha256sum < "$1"; else shasum -a 256 < "$1"; fi | awk '{print $1}'; }

# ما يحتاج root يُنفَّذ على النظام الحقيقيّ، ويُسجَّل وحده في الاختبار
priv() {
    if (( SANDBOX == 1 )); then printf '%s\n' "$*" >> "$ACTIONS"; else "$@"; fi
}
# install بملكيّةٍ ونمط — والملكيّةُ تُسجَّل في الاختبار (لا chown بلا root)
put() { # <mode> <owner:group> <src> <dst>
    if (( SANDBOX == 1 )); then
        install -m "$1" "$3" "$4"
        printf 'owner %s %s %s\n' "$2" "$1" "$4" >> "$ACTIONS"
    else
        install -m "$1" -o "${2%%:*}" -g "${2##*:}" "$3" "$4"
    fi
}
mkd() { # <mode> <owner:group> <dir>
    if (( SANDBOX == 1 )); then
        install -d -m "$1" "$3"
        printf 'owner %s %s %s\n' "$2" "$1" "$3" >> "$ACTIONS"
    else
        install -d -m "$1" -o "${2%%:*}" -g "${2##*:}" "$3"
    fi
}

# ═══ النسخةُ المركّبة: مقطعُ الإعدادات يصير ثوابتَ حرفيّة ═══
EXPECTED_SETTINGS="APP_DIR APPROVERS GATE_STATE_DIR USED_FILE REPO GITHUB_API MAX_TTL LOCK_WAIT GATE_PATH DEPLOY_SCRIPT DEPLOY_SCRIPT_SHA256 ROLLBACK_SCRIPT ROLLBACK_SCRIPT_SHA256 DEPLOY_CMD ROLLBACK_CMD GATE_INSTALLED NOW"
render_gate() {
    [[ -r "$GATE_SRC" ]] || die "لا مصدرَ للبوّابة: $GATE_SRC"
    local names
    names="$(awk '/^# >>> /{on=1; next} /^# <<< /{on=0} on && /^[A-Z_][A-Z0-9_]*=/{sub(/=.*/, ""); printf "%s ", $0}' "$GATE_SRC")"
    [[ "${names% }" == "$EXPECTED_SETTINGS" ]] \
        || die "مقطعُ الإعدادات في البوّابة تغيّر ($names) — حدِّث install-gate.sh قبل التركيب، فلا يبقى إعدادٌ يُقرأ من البيئة"
    local app="$P/var/www/abaad" path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
    local api="https://api.github.com"
    if (( SANDBOX == 1 )); then path="$P/bin:$path"; api="${SANDBOX_GITHUB_API:-$api}"; fi
    local s
    for s in deploy.sh rollback-code.sh; do [[ -r "$SCRIPTS_SRC/$s" ]] || die "لا مصدرَ لـ$s في $SCRIPTS_SRC"; done
    local dsum rsum
    dsum="$(sha256_of "$SCRIPTS_SRC/deploy.sh")"; rsum="$(sha256_of "$SCRIPTS_SRC/rollback-code.sh")"
    [[ "$dsum" =~ ^[0-9a-f]{64}$ && "$rsum" =~ ^[0-9a-f]{64}$ ]] || die "تعذّرت بصمةُ السكربتين"
    local lib="$P/usr/local/lib/abaad-gate"
    local block
    block="$(cat <<EOF
readonly APP_DIR='$app'
readonly APPROVERS='$APPROVERS_FILE'
readonly GATE_STATE_DIR='$STATE_DIR'
readonly USED_FILE='$USED_FILE'
readonly REPO='abaadapp/abaad.Saas'
readonly GITHUB_API='$api'
readonly MAX_TTL='3600'
readonly LOCK_WAIT='60'
readonly GATE_PATH='$path'
readonly DEPLOY_SCRIPT='$lib/deploy.sh'
readonly DEPLOY_SCRIPT_SHA256='$dsum'
readonly ROLLBACK_SCRIPT='$lib/rollback-code.sh'
readonly ROLLBACK_SCRIPT_SHA256='$rsum'
readonly DEPLOY_CMD='/bin/bash $lib/deploy.sh'
readonly ROLLBACK_CMD='/bin/bash $lib/rollback-code.sh'
readonly GATE_INSTALLED='1'
readonly NOW="\$(date +%s)"
EOF
)"
    [[ "$block" != *"''"* && "$(grep -c "'.*'.*'" <<<"$block" || true)" == 0 ]] || die "قيمةٌ فيها علامةُ اقتباس"
    GATE_BLOCK="$block" awk '
        /^# >>> /{print "# >>> الإعدادات — ثوابتُ حرفيّة من deploy/install-gate.sh (لا تُقرأ من البيئة)"; print ENVIRON["GATE_BLOCK"]; skip=1; next}
        /^# <<< /{skip=0; print; next}
        !skip {print}
    ' "$GATE_SRC"
}

install_gate() {
    local tmp; tmp="$(mktemp)"
    render_gate > "$tmp"
    bash -n "$tmp" || { rm -f "$tmp"; die "النسخةُ المركّبة لا تُقرأ (bash -n)"; }
    ! grep -qE '^(APP_DIR|APPROVERS|GATE_STATE_DIR|USED_FILE|REPO|GITHUB_API|MAX_TTL|LOCK_WAIT|GATE_PATH|DEPLOY_SCRIPT|DEPLOY_SCRIPT_SHA256|ROLLBACK_SCRIPT|ROLLBACK_SCRIPT_SHA256|DEPLOY_CMD|ROLLBACK_CMD|GATE_INSTALLED|NOW)="\$\{' "$tmp" \
        || { rm -f "$tmp"; die "بقي في النسخة المركّبة إعدادٌ يُقرأ من البيئة"; }
    # السكربتان قبل البوّابة: بوّابةٌ ببصمةٍ جديدة لا تسبق نسخَها
    [[ -d "$P/usr/local/lib" ]] || mkd 0755 root:root "$P/usr/local/lib"
    mkd 0755 root:root "$LIB_DIR"
    local s
    for s in deploy.sh rollback-code.sh; do
        [[ ! -e "$LIB_DIR/$s" ]] || cp -p "$LIB_DIR/$s" "$BACKUP/$s.before" 2> /dev/null || true
        put 0644 root:root "$SCRIPTS_SRC/$s" "$LIB_DIR/$s"
        note "السكربت المثبَّت: $LIB_DIR/$s (root، 0644) · sha256 $(sha256_of "$LIB_DIR/$s")"
    done
    grep -qxF "readonly DEPLOY_SCRIPT_SHA256='$(sha256_of "$LIB_DIR/deploy.sh")'" "$tmp" \
        && grep -qxF "readonly ROLLBACK_SCRIPT_SHA256='$(sha256_of "$LIB_DIR/rollback-code.sh")'" "$tmp" \
        || { rm -f "$tmp"; die "بصمةُ النسخة المثبّتة لا تطابق ما في البوّابة — لم تُركَّب البوّابة"; }
    mkd 0755 root:root "$P/usr/local/sbin"
    put 0755 root:root "$tmp" "$GATE_BIN"
    rm -f "$tmp"
    note "البوّابة: $GATE_BIN (root، 0755) · sha256 $(shasum -a 256 "$GATE_BIN" 2> /dev/null | awk '{print $1}' || sha256sum "$GATE_BIN" | awk '{print $1}')"
}

valid_pubkey() { # <line> → صفر إن كان مفتاحًا عامًّا صالحًا
    printf '%s\n' "$1" | ssh-keygen -l -f - > /dev/null 2>&1
}

if [[ "$MODE" == render ]]; then
    render_gate
    exit 0
fi

# على الخادم: ما تحتاجه البوّابةُ وما يحتاجه deploy.sh بعدها موجودٌ على PATH البوّابة الثابت —
# وإلّا سقط أوّلُ نشرٍ موقَّع (npm من nvm في بيت حساب النشر مثلًا)
if (( SANDBOX == 0 )); then
    for t in bash git jq curl ssh-keygen flock lsattr base64 mktemp npm composer php; do
        PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin command -v "$t" > /dev/null \
            || die "$t ليس على PATH البوّابة الثابت (/usr/local/bin:/usr/bin:/bin…) — لم يُكتب شيء"
    done
fi

[[ -e "$ACTIONS" ]] || { (( SANDBOX == 0 )) || : > "$ACTIONS"; }
mkd 0700 root:root "$BACKUP"

if [[ "$MODE" == gate-only ]]; then
    [[ ! -e "$GATE_BIN" ]] || cp -p "$GATE_BIN" "$BACKUP/abaad-deploy-gate.before" 2> /dev/null || true
    install_gate
    printf '\nأُعيد تركيبُ البوّابة وحدها. لم يُمسّ شيءٌ غيرُها.\n'
    exit 0
fi

if [[ "$MODE" == restore ]]; then
    # يعود sshd إلى ~/.ssh/authorized_keys الذي لم يمسّه التركيب — فيه سطرُ النشر القديم كما كان
    if [[ -e "$DROPIN" ]]; then
        cp -p "$DROPIN" "$BACKUP/"
        priv rm -f "$DROPIN"
        (( SANDBOX == 1 )) && rm -f "$DROPIN"
    fi
    LAST_SHELL="$(ls -1d "$P"/root/abaad-gate-backup-*/shell.before 2> /dev/null | tail -1 || true)"
    if [[ -n "$LAST_SHELL" ]]; then priv usermod -s "$(cat "$LAST_SHELL")" "$DEPLOY_USER"; fi
    priv sshd -t
    printf '\nأُزيل ملفُّ sshd الخاصّ بالبوّابة (نسخته في %s).\n' "$BACKUP"
    printf 'بعد التحقّق وجلسةُ root مفتوحة: systemctl reload ssh\n'
    printf 'فيعود حسابُ النشر يقرأ %s/.ssh/authorized_keys (سطرُ النشر القديم) — ويعود يملك مفاتيحَه (B10 مفتوح).\n' "$DEPLOY_HOME"
    exit 0
fi

# ═══ الخطوة D: حذفُ سطر النشر القديم (بلا توقيع) — وما يُرجعه ═══
# لا يمسّ ~/.ssh/authorized_keys في بيت حساب النشر: فيه السطرُ القديم كما كان، و--restore-pre-gate
# يُعيده عمدًا (طريقُ الطوارئ). ولا يمسّ سطرَ البوّابة. ولا يُعيد تحميل sshd: ملفُّ المفاتيح يُقرأ عند كلّ دخول.
GATE_LINE_RE='^command="[^"]*/usr/local/sbin/abaad-deploy-gate",restrict (ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+ abaad-deploy-gate$'
if [[ "$MODE" == remove-old ]]; then
    [[ -r "$KEYS_FILE" ]] || die "لا $KEYS_FILE — البوّابةُ غيرُ مركّبة؛ لا شيءَ يُحذف"
    gate_n="$(grep -cE "$GATE_LINE_RE" "$KEYS_FILE" || true)"
    [[ "$gate_n" -ge 1 ]] || die "لا سطرَ بوّابةٍ في $KEYS_FILE — حذفُ القديم يقطع النشرَ كلَّه. توقّف"
    other="$(grep -vE "$GATE_LINE_RE" "$KEYS_FILE" | grep -v '^[[:space:]]*#' | grep -v '^[[:space:]]*$' || true)"
    [[ -n "$other" ]] || { printf 'لا سطرَ قديمًا في %s — لا شيءَ يُحذف.\n' "$KEYS_FILE"; exit 0; }
    while IFS= read -r l; do
        [[ "$l" == command=\"*scripts/deploy.sh\"* ]] \
            || die "في $KEYS_FILE سطرٌ ليس سطرَ النشر القديم ولا سطرَ البوّابة — لا يُحذف ما لا يُعرف. راجعه بيدك"
    done <<<"$other"
    cp -p "$KEYS_FILE" "$BACKUP/authorized_keys.etc.before-old-line-removal"
    tmpk="$(mktemp)"
    grep -vE '^[[:space:]]*$' "$KEYS_FILE" | grep -v -F -x -f <(printf '%s\n' "$other") > "$tmpk" || true
    [[ "$(grep -cE "$GATE_LINE_RE" "$tmpk" || true)" == "$gate_n" ]] || { rm -f "$tmpk"; die "سطرُ البوّابة لم يبقَ كما هو — لم يُكتب شيء"; }
    ssh-keygen -lf "$tmpk" > /dev/null 2>&1 || { rm -f "$tmpk"; die "ملفُّ المفاتيح بعد الحذف لا يُقرأ — لم يُكتب شيء"; }
    put 0644 root:root "$tmpk" "$KEYS_FILE"
    rm -f "$tmpk"
    note "حُذف سطرُ النشر القديم من $KEYS_FILE ($(printf '%s\n' "$other" | grep -c .) سطر) · بقي سطرُ البوّابة"
    printf 'النسخة: %s/authorized_keys.etc.before-old-line-removal\n' "$BACKUP"
    printf 'الرجوع: bash %s/install-gate.sh --owner-approved --restore-old-deploy-line\n' "$SRC_DIR"
    printf 'وبعدها (بموافقةٍ منفصلة): احذف سرَّ GitHub ‏DEPLOY_SSH_KEY.\n'
    exit 0
fi
if [[ "$MODE" == restore-old ]]; then
    LAST="$(ls -1d "$P"/root/abaad-gate-backup-*/authorized_keys.etc.before-old-line-removal 2> /dev/null | tail -1 || true)"
    [[ -n "$LAST" ]] || die "لا نسخةَ قبل حذف السطر القديم — لا شيءَ يُعاد"
    ssh-keygen -lf "$LAST" > /dev/null 2>&1 || die "النسخةُ $LAST لا تُقرأ — لم يُكتب شيء"
    grep -qE "$GATE_LINE_RE" "$LAST" || die "النسخةُ $LAST بلا سطر البوّابة — لم يُكتب شيء"
    [[ ! -e "$KEYS_FILE" ]] || cp -p "$KEYS_FILE" "$BACKUP/authorized_keys.etc.before-restore-old"
    put 0644 root:root "$LAST" "$KEYS_FILE"
    note "أُعيد $KEYS_FILE من $LAST — سطرُ النشر القديم عاد بجانب سطر البوّابة"
    exit 0
fi

# ═══ التركيب الكامل ═══
[[ -n "$CI_KEY" && -r "$CI_KEY" ]] || die "--ci-key <ملفّ المفتاح العامّ الجديد لـCI> مطلوب"
CI_LINE="$(grep -v '^[[:space:]]*#' "$CI_KEY" | grep -v '^[[:space:]]*$' || true)"
[[ "$(printf '%s\n' "$CI_LINE" | grep -c .)" == 1 ]] || die "ملفُّ مفتاح CI يجب أن يكون سطرًا واحدًا"
[[ "$CI_LINE" =~ ^(ssh-ed25519|ecdsa-sha2-nistp256)\ [A-Za-z0-9+/=]+(\ .*)?$ ]] || die "مفتاحُ CI ليس مفتاحًا عامًّا بلا خيارات"
valid_pubkey "$CI_LINE" || die "مفتاحُ CI لا يُقرأ"
CI_BLOB="$(awk '{print $2}' <<<"$CI_LINE")"

OLD_KEYS="$DEPLOY_HOME/.ssh/authorized_keys"
[[ -r "$OLD_KEYS" ]] || die "لا $OLD_KEYS — سطرُ النشر الحاليّ يجب أن يُنقل كما هو، فلا يتغيّر النشرُ اليوم"
! grep -q -- "$CI_BLOB" "$OLD_KEYS" || die "مفتاحُ CI هو مفتاحُ النشر الحاليّ — البوّابةُ تحتاج مفتاحًا جديدًا بجانبه"

if [[ -n "$APPROVERS_IN" ]]; then
    [[ -r "$APPROVERS_IN" ]] || die "لا ملفَّ موافقين: $APPROVERS_IN"
    n=0
    while IFS= read -r l || [[ -n "$l" ]]; do
        [[ -z "$l" || "$l" == \#* ]] && continue
        [[ "$l" =~ ^owner\ namespaces=\"abaad-approval\"\ (ssh-ed25519|sk-ssh-ed25519@openssh\.com|ecdsa-sha2-nistp256|sk-ecdsa-sha2-nistp256@openssh\.com)\ [A-Za-z0-9+/=]+(\ .*)?$ ]] \
            || die "سطرٌ في approvers بصيغةٍ غير متوقّعة: $l"
        valid_pubkey "${l#owner namespaces=\"abaad-approval\" }" || die "مفتاحٌ في approvers لا يُقرأ: $l"
        n=$((n + 1))
    done < "$APPROVERS_IN"
    (( n >= 1 )) || die "approvers بلا مفتاح"
    (( n >= 2 )) || printf '  ! approvers بمفتاحٍ واحد — يُنصح بمفتاح FIDO احتياطيٍّ خارج الجهاز سطرًا ثانيًا (APPROVAL.md)\n'
elif [[ ! -r "$APPROVERS_FILE" ]]; then
    die "--approvers <ملفّ> مطلوب في أوّل تركيب"
fi

# (١) البوّابة
install_gate

# (٢) الموافقون
mkd 0755 root:root "$P/etc/abaad"
if [[ -n "$APPROVERS_IN" ]]; then
    [[ ! -e "$APPROVERS_FILE" ]] || cp -p "$APPROVERS_FILE" "$BACKUP/approvers.before"
    put 0644 root:root "$APPROVERS_IN" "$APPROVERS_FILE"
    note "الموافقون: $APPROVERS_FILE (root، 0644) · $n مفتاح"
fi

# (٣) سجلُّ الموافقات: يُنشأ مرّةً ولا يُقصّ أبدًا — وللإلحاق وحده
mkd 0755 root:root "$STATE_DIR"
if [[ ! -e "$USED_FILE" ]]; then
    # يُنشأ مرّةً: الملكيّةُ والنمطُ قبل +a — بعدها لا تُغيَّر (ولا يُقصّ ما فيه)
    : > "$USED_FILE"
    if (( SANDBOX == 1 )); then
        chmod 0660 "$USED_FILE"
        printf 'owner root:%s 0660 %s\n' "$DEPLOY_USER" "$USED_FILE" >> "$ACTIONS"
    else
        chown "root:$DEPLOY_USER" "$USED_FILE"; chmod 0660 "$USED_FILE"
    fi
    priv chattr +a "$USED_FILE"
fi
if (( SANDBOX == 0 )); then
    [[ "$(lsattr -d -- "$USED_FILE" | awk '{print $1}')" == *a* ]] || die "chattr +a لم يثبت على $USED_FILE (نظامُ ملفّات لا يدعمه؟) — توقّف قبل sshd"
    [[ "$(stat -c '%U:%G %a' "$USED_FILE")" == "root:$DEPLOY_USER 660" ]] || die "سجلُّ الموافقات ليس root:$DEPLOY_USER 0660 — توقّف"
fi
note "سجلّ الموافقات: $USED_FILE (root:${DEPLOY_USER}، 0660، للإلحاق وحده)"

# (٤) مفاتيحُ حساب النشر يملكها root: السطرُ الحاليّ كما هو + سطرُ البوّابة بالمفتاح الجديد
mkd 0755 root:root "$KEYS_DIR"
cp -p "$OLD_KEYS" "$BACKUP/authorized_keys.deploy-home.before"
[[ ! -e "$KEYS_FILE" ]] || cp -p "$KEYS_FILE" "$BACKUP/authorized_keys.etc.before"
tmpk="$(mktemp)"
{
    printf '# مفاتيحُ %s — يملكها root (deploy/install-gate.sh %s). حسابُ النشر لا يكتب هنا.\n' "$DEPLOY_USER" "$STAMP"
    printf '# السطورُ القديمة منسوخةٌ كما هي من %s — طريقةُ النشر الحاليّة لا تتغيّر حتى يُحذف سطرُها (PR-B).\n' "/home/$DEPLOY_USER/.ssh/authorized_keys"
    grep -v '^[[:space:]]*#' "$OLD_KEYS" | grep -v "$GATE_KEY_COMMENT\$" | grep -v '^[[:space:]]*$' || true
    printf 'command="/usr/local/sbin/abaad-deploy-gate",restrict %s %s\n' "$(awk '{print $1" "$2}' <<<"$CI_LINE")" "$GATE_KEY_COMMENT"
} > "$tmpk"
if (( SANDBOX == 1 )); then sed -i.bak "s#command=\"/usr/local/sbin/abaad-deploy-gate\"#command=\"$GATE_BIN\"#" "$tmpk" && rm -f "$tmpk.bak"; fi
put 0644 root:root "$tmpk" "$KEYS_FILE"
rm -f "$tmpk"
note "المفاتيح: $KEYS_FILE (root، 0644) · السطرُ القديم كما هو + سطرُ البوّابة"

# (٥) صدفةُ حساب النشر: /bin/sh لا يقرأ ملفّاتٍ يكتبها حسابُ النشر قبل الأمر المقيّد
if (( SANDBOX == 1 )); then
    printf '/bin/bash\n' > "$BACKUP/shell.before"
else
    getent passwd "$DEPLOY_USER" | awk -F: '{print $7}' > "$BACKUP/shell.before"
fi
priv usermod -s /bin/sh "$DEPLOY_USER"
note "صدفةُ $DEPLOY_USER: /bin/sh (كانت $(cat "$BACKUP/shell.before"))"

# (٦) sshd: Match User — ويُقارن الإعدادُ الفعّال لـroot قبل وبعد: لا يتسرّب Match إلى غيره
SSHD_PROBE="host=localhost,addr=127.0.0.1"
if (( SANDBOX == 0 )); then
    # يُقرأ الإعدادُ كلُّه أوّلًا ثمّ يُبحث فيه: أنبوبٌ من sshd -T إلى grep -q تحت pipefail يسقط وحده حين يخرج grep
    # عند أوّل تطابق فيموت sshd بـSIGPIPE (ثبت على Ubuntu 24.04/OpenSSH 9.6 في البيئة المعزولة، 12-09)
    SSHD_ALL="$(sshd -T 2> /dev/null)" || die "sshd -T لم يقرأ الإعداد — توقّف"
    grep -qx 'permituserenvironment no' <<<"$SSHD_ALL" || die "PermitUserEnvironment ليس no — بيئةُ المستخدم تتجاوز البوّابة. توقّف"
    sshd -T -C "user=root,$SSHD_PROBE" > "$BACKUP/sshd-root.before"
fi
[[ ! -e "$DROPIN" ]] || cp -p "$DROPIN" "$BACKUP/"
mkd 0755 root:root "$(dirname "$DROPIN")"
tmpd="$(mktemp)"
cat > "$tmpd" <<EOF
# deploy/install-gate.sh $STAMP — حسابُ النشر لا يملك مفاتيحَه، ولا يُجري شيئًا قبل الأمر المقيّد.
# للعودة إلى ما قبل البوّابة: deploy/install-gate.sh --owner-approved --restore-pre-gate
Match User $DEPLOY_USER
    AuthorizedKeysFile /etc/ssh/authorized_keys/%u
    PermitUserRC no
    AllowTcpForwarding no
    AllowAgentForwarding no
    X11Forwarding no
    PermitTunnel no
    PermitTTY no
EOF
put 0644 root:root "$tmpd" "$DROPIN"
rm -f "$tmpd"
if (( SANDBOX == 0 )); then
    if ! sshd -t; then rm -f "$DROPIN"; die "sshd -t رفض الإعداد — أُزيل الملفّ، ولم يُعَد تحميل sshd"; fi
    sshd -T -C "user=root,$SSHD_PROBE" > "$BACKUP/sshd-root.after"
    if ! cmp -s "$BACKUP/sshd-root.before" "$BACKUP/sshd-root.after"; then
        rm -f "$DROPIN"; die "الإعدادُ الفعّال لـroot تغيّر (Match تسرّب) — أُزيل الملفّ. انظر $BACKUP"
    fi
    SSHD_DEPLOY="$(sshd -T -C "user=$DEPLOY_USER,$SSHD_PROBE")" || { rm -f "$DROPIN"; die "sshd -T لحساب النشر لم يُقرأ — أُزيل الملفّ"; }
    grep -qx "authorizedkeysfile /etc/ssh/authorized_keys/%u" <<<"$SSHD_DEPLOY" \
        || { rm -f "$DROPIN"; die "AuthorizedKeysFile لم يسرِ على $DEPLOY_USER — أُزيل الملفّ"; }
else
    printf 'sshd -t\n' >> "$ACTIONS"
fi
note "sshd: $DROPIN (Match User $DEPLOY_USER) — فُحص ولم يُعَد تحميله"

cat <<EOF

ما بقي — كلٌّ بموافقة المالك، وجلسةُ root مفتوحة لا تُغلق حتى تنجح الأخيرة:
  1. systemctl reload ssh
  2. من جهازٍ آخر، بالمفتاح القديم (Deploy Main كما هو): لا يتغيّر شيء.
  3. بالمفتاح الجديد بلا توقيع:  ssh -i gate-ci abaad-deploy@<الخادم> deploy x   → «مرفوض» (77)
  4. بتوقيعٍ على الإيداع المنشور الآن: يُقبل، و«لا جديد».
  النسخ: $BACKUP
  الرجوع: bash $SRC_DIR/install-gate.sh --owner-approved --restore-pre-gate ثمّ systemctl reload ssh
EOF
