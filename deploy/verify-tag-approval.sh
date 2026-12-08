#!/bin/bash
#
# يتحقّق من موافقة المالك الموقَّعة على **وسم** إيداعٍ (action=tag) — يستدعيه tag-release.yml.
#
#   bash deploy/verify-tag-approval.sh <sha40> <message_b64> <signature_b64>
#
# يُقرأ في مستودعٍ على main (جلبٌ كامل بالوسوم):
#   - المفاتيحُ العامّة: deploy/approvers على main (تُضاف بعد اعتماد المالك مفاتيحَه). غائبٌ = لا وسم.
#   - الرسالةُ بالصيغة نفسها التي تقبلها البوّابة: خمسةُ أسطرٍ لا غير، action=tag، والإيداعُ نفسُه.
#   - الصلاحيةُ: لم تنتهِ، ولا تتجاوز ساعةً من الآن.
#   - الرقمُ (nonce) لم يُستعمل: كلُّ وسمٍ v6.* يحمل في رسالته `approval-nonce=<رقم>`، فلا يُعاد توقيع.
#   - الإيداعُ على origin/main.
# وعند القبول يطبع `nonce=<رقم>` ليُكتب في رسالة الوسم.
#
# هو ضبطٌ لا حاجز: من يملك توكن الحساب يدفع وسمًا بـgit مباشرة. الحاجزُ التقنيّ على ما يُنشر (البوّابة).

set -euo pipefail
fail() { printf '::error::%s\n' "$*" >&2; exit 1; }

SHA="${1:-}"; MSG_B64="${2:-}"; SIG_B64="${3:-}"
APPROVERS="${APPROVERS:-deploy/approvers}"
MAX_TTL=3600
NOW="$(date +%s)"

[[ -s "$APPROVERS" ]] || fail "لا ${APPROVERS} على main — يُضاف بعد اعتماد المالك مفاتيحَه العامّة (deploy/APPROVAL.md). لا وسم."
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || fail "sha ليس ٤٠ خانة"
[[ "$MSG_B64" =~ ^[A-Za-z0-9+/=]+$ && "$SIG_B64" =~ ^[A-Za-z0-9+/=]+$ ]] || fail "الرسالة أو التوقيع ليسا base64"

W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
printf '%s' "$MSG_B64" | base64 -d > "$W/msg" 2> /dev/null || fail "الرسالة لا تُفكّ"
printf '%s' "$SIG_B64" | base64 -d > "$W/sig" 2> /dev/null || fail "التوقيع لا يُفكّ"
(( $(wc -c < "$W/msg") < 1024 && $(wc -c < "$W/sig") < 4096 )) || fail "حجمٌ غير معقول"
ssh-keygen -Y verify -f "$APPROVERS" -I owner -n abaad-approval -s "$W/sig" < "$W/msg" > /dev/null 2>&1 || fail "التوقيع غير صحيح"

LINES=()
while IFS= read -r line || [[ -n "$line" ]]; do LINES+=("$line"); done < "$W/msg"
[[ ${#LINES[@]} -eq 5 && "${LINES[0]}" == "abaad-approval v1" ]] || fail "صيغة الرسالة غير معروفة"
M_ACTION=""; M_SHA=""; M_EXP=""; M_NONCE=""
for l in "${LINES[@]:1}"; do
    case "$l" in
        action=*)  M_ACTION="${l#action=}" ;;
        sha=*)     M_SHA="${l#sha=}" ;;
        expires=*) M_EXP="${l#expires=}" ;;
        nonce=*)   M_NONCE="${l#nonce=}" ;;
        *) fail "سطرٌ غير معروف في الرسالة" ;;
    esac
done
[[ "$M_ACTION" == tag ]] || fail "الموافقةُ على «${M_ACTION}» لا «tag»"
[[ "$M_SHA" == "$SHA" ]] || fail "الموافقةُ على إيداعٍ آخر"
[[ "$M_EXP" =~ ^[0-9]{9,11}$ ]] || fail "انتهاءٌ غير صالح"
[[ "$M_NONCE" =~ ^[0-9a-f]{32}$ ]] || fail "رقمٌ غير صالح"
(( M_EXP > NOW )) || fail "انتهت صلاحيةُ الموافقة"
(( M_EXP <= NOW + MAX_TTL )) || fail "صلاحيةٌ أطول من ساعة"

git merge-base --is-ancestor "$SHA" refs/remotes/origin/main 2> /dev/null || fail "الإيداع ليس على main"
if git for-each-ref 'refs/tags/v6.*' --format='%(contents)' | grep -qxF "approval-nonce=${M_NONCE}"; then
    fail "هذه الموافقةُ استُعملت لوسمٍ من قبل"
fi

printf 'nonce=%s\n' "$M_NONCE"
