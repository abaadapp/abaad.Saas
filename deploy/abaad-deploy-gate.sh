#!/usr/bin/env bash
#
# بوابةُ موافقة المالك — تُركَّب على الخادم خارج شجرة الكود، ولا يعدّلها نشر.
#
#   /usr/local/sbin/abaad-deploy-gate       (root:root، 0755)
#   /etc/abaad/approvers                    (root:root، 0644 — مفتاحُ المالك العامّ فقط)
#
# وفي authorized_keys الخاصّ بحساب النشر:
#   command="/usr/local/sbin/abaad-deploy-gate",restrict ssh-ed25519 AAAA… abaad-deploy
#
# ═══ لماذا هنا ═══
#
# كلُّ حاجزٍ على GitHub يقوم تحت هويّة حساب المالك، وجلساتُ Claude على الجهاز
# نفسه بتوكنه ومفاتيحه: تستطيع أن تعدّل بيئةً أو سيرَ عملٍ أو تضغط «موافقة».
# فالحاجزُ هنا على الخادم: لا يمرّ نشرٌ ولا رجوعٌ بلا **توقيعٍ** من مفتاحٍ
# خاصٍّ لا يملكه الجهاز (Secure Enclave بلمسة بصمة، أو مفتاح FIDO) — يوقّع
# المالكُ «انشر الإيداع X» فيتحقّق الخادمُ من التوقيع بمفتاحه العامّ.
#
# ═══ ما يفحصه (وأيٌّ منها يسقط يوقف كلَّ شيء قبل أن يُلمس الكود) ═══
#   1. الأمرُ الواصل بصيغةٍ صارمة: `<deploy|rollback> <sha40> <رسالة b64> <توقيع b64>`.
#   2. التوقيعُ صحيحٌ بمفتاح المالك، وفي نطاق abaad-approval.
#   3. الرسالةُ الموقَّعة تقول الإجراءَ نفسَه والإيداعَ نفسَه الواصلين (لا يُعاد استعمالُ
#      توقيعِ إيداعٍ لإيداعٍ آخر، ولا توقيعِ «وسم» لنشر).
#   4. لم تنتهِ صلاحيتُها، ولا تتجاوز ساعةً من الآن، ولم يُستعمل رقمُها (nonce) من قبل.
#   5. للنشر: الفحوصُ الستة ناجحةٌ **كلُّها وبلا أيّ تشغيلٍ فاشل** على رأس الطلب المدموج،
#      وبوّابةُ «شجرة main هي ما اجتاز CI الطلب» ناجحةٌ على الإيداع نفسه.
#   وبعدها يُسجَّل الرقم، ويُشغَّل deploy.sh (أو rollback-code.sh) على الإيداع الموقَّع وحده.
#
# الشبكةُ هنا قراءةُ API عامٍّ بلا توكن (المستودعُ عامّ). وأيُّ خطأٍ في الشبكة = رفض.

set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/abaad}"
APPROVERS="${APPROVERS:-/etc/abaad/approvers}"
STATE_DIR="${STATE_DIR:-/var/log/abaad-deploy}"
USED_FILE="${USED_FILE:-$STATE_DIR/approvals.used}"
REPO="${REPO:-abaadapp/abaad.Saas}"
GITHUB_API="${GITHUB_API:-https://api.github.com}"
NAMESPACE="abaad-approval"
MAX_TTL="${MAX_TTL:-3600}"
NOW="${NOW:-$(date +%s)}"
DEPLOY_CMD="${DEPLOY_CMD:-/usr/bin/env bash $APP_DIR/scripts/deploy.sh}"
ROLLBACK_CMD="${ROLLBACK_CMD:-/usr/bin/env bash $APP_DIR/scripts/rollback-code.sh}"

REQUIRED_CHECKS=(
    'إثبات الشجرة المختبَرة'
    'الاختبارات (PostgreSQL 0/3)'
    'الاختبارات (PostgreSQL 1/3)'
    'الاختبارات (PostgreSQL 2/3)'
    'الاختبارات (SQLite)'
    'الواجهة (أنواع + اختبارات + بناء)'
)
MAIN_TREE_CHECK='شجرة main هي ما اجتاز CI الطلب'

refuse() { printf 'مرفوض: %s\n' "$*" >&2; exit 77; }

CMD="${SSH_ORIGINAL_COMMAND:-}"
[[ -n "$CMD" ]] || refuse "لا أمر. الصيغة: <deploy|rollback> <sha> <رسالة> <توقيع>"
read -r ACTION SHA MSG_B64 SIG_B64 EXTRA <<<"$CMD"
[[ -z "${EXTRA:-}" ]] || refuse "أمرٌ فيه زيادة"
[[ "$ACTION" == deploy || "$ACTION" == rollback ]] || refuse "إجراءٌ غير معروف"
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || refuse "الإيداع يجب أن يكون ٤٠ خانة كاملة"
[[ "${MSG_B64:-}" =~ ^[A-Za-z0-9+/=]+$ && "${SIG_B64:-}" =~ ^[A-Za-z0-9+/=]+$ ]] || refuse "الرسالة أو التوقيع ليسا base64"
[[ -r "$APPROVERS" ]] || refuse "لا ملفَّ موافقين ($APPROVERS) — لا نشر"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
printf '%s' "$MSG_B64" | base64 -d > "$WORK/msg" 2> /dev/null || refuse "الرسالة لا تُفكّ"
printf '%s' "$SIG_B64" | base64 -d > "$WORK/sig" 2> /dev/null || refuse "التوقيع لا يُفكّ"
(( $(wc -c < "$WORK/msg") < 1024 && $(wc -c < "$WORK/sig") < 4096 )) || refuse "حجمٌ غير معقول"

# (٢) التوقيعُ بمفتاح المالك وفي نطاق الموافقة
ssh-keygen -Y verify -f "$APPROVERS" -I owner -n "$NAMESPACE" -s "$WORK/sig" < "$WORK/msg" > "$WORK/verify.out" 2>&1 \
    || refuse "التوقيع غير صحيح"

# (٣) الرسالةُ تقول ما يقوله الأمر — تُقرأ سطرًا سطرًا بلا eval
EXPECT_HEAD="abaad-approval v1"
LINES=()
while IFS= read -r line || [[ -n "$line" ]]; do LINES+=("$line"); done < "$WORK/msg"
[[ "${LINES[0]:-}" == "$EXPECT_HEAD" && ${#LINES[@]} -eq 5 ]] || refuse "صيغة الرسالة غير معروفة"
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
[[ "$M_ACTION" == "$ACTION" ]] || refuse "الموافقةُ على «$M_ACTION» لا «$ACTION»"
[[ "$M_SHA" == "$SHA" ]] || refuse "الموافقةُ على إيداعٍ آخر"
[[ "$M_EXP" =~ ^[0-9]{9,11}$ ]] || refuse "انتهاءٌ غير صالح"
[[ "$M_NONCE" =~ ^[0-9a-f]{32}$ ]] || refuse "رقمٌ غير صالح"

# (٤) الصلاحيةُ والاستعمال
(( M_EXP > NOW )) || refuse "انتهت صلاحيةُ الموافقة"
(( M_EXP <= NOW + MAX_TTL )) || refuse "صلاحيةٌ أطول من المسموح"
mkdir -p "$(dirname "$USED_FILE")"
touch "$USED_FILE"
! grep -qx "$M_NONCE" "$USED_FILE" || refuse "هذه الموافقةُ استُعملت من قبل"

# (٥) الفحوصُ الستة بلا أيّ تشغيلٍ فاشل، على ما سيُنشر
api() { curl -fsS --max-time 20 -H 'Accept: application/vnd.github+json' "$GITHUB_API/repos/$REPO/$1"; }

if [[ "$ACTION" == deploy ]]; then
    api "commits/$SHA" > "$WORK/commit.json" || refuse "تعذّرت قراءةُ الإيداع من GitHub"
    PARENTS="$(jq -r '.parents | length' "$WORK/commit.json")"
    [[ "$PARENTS" == 2 ]] || refuse "لا يُنشر إلا دمجُ طلبٍ (إيداعان أصل)؛ هذا له $PARENTS"
    HEAD_SHA="$(jq -r '.parents[1].sha' "$WORK/commit.json")"
    [[ "$HEAD_SHA" =~ ^[0-9a-f]{40}$ ]] || refuse "رأسُ الطلب غير مقروء"

    runs() { api "commits/$1/check-runs?per_page=100" | jq -c '[.check_runs[] | select(.app.slug == "github-actions") | {name, conclusion}]'; }
    HEAD_RUNS="$(runs "$HEAD_SHA")" || refuse "تعذّرت قراءةُ فحوص رأس الطلب"
    MAIN_RUNS="$(runs "$SHA")" || refuse "تعذّرت قراءةُ فحوص الإيداع"

    check_all_green() { # <runs-json> <name>
        local n ok bad
        n="$(jq --arg n "$2" '[.[] | select(.name == $n)] | length' <<<"$1")"
        bad="$(jq --arg n "$2" '[.[] | select(.name == $n and .conclusion != "success")] | length' <<<"$1")"
        (( n >= 1 )) || return 1
        (( bad == 0 )) || return 1
    }
    for name in "${REQUIRED_CHECKS[@]}"; do
        check_all_green "$HEAD_RUNS" "$name" || refuse "فحصٌ لم ينجح من أول تشغيل، أو غائب، على رأس الطلب $HEAD_SHA: $name"
    done
    check_all_green "$MAIN_RUNS" "$MAIN_TREE_CHECK" || refuse "بوّابةُ «$MAIN_TREE_CHECK» لم تنجح على $SHA"
fi

# كلُّ شيءٍ سليم: يُحرق الرقمُ قبل التنفيذ فلا يُعاد، ثم يعمل السكربت على الإيداع الموقَّع وحده
printf '%s\n' "$M_NONCE" >> "$USED_FILE"
printf 'موافقة صالحة: %s %s (تنتهي %s)\n' "$ACTION" "$SHA" "$M_EXP" >&2

export DEPLOY_SHA="$SHA"
cd "$APP_DIR"
if [[ "$ACTION" == deploy ]]; then
    # shellcheck disable=SC2086
    exec $DEPLOY_CMD
else
    # shellcheck disable=SC2086
    exec $ROLLBACK_CMD "$SHA"
fi
