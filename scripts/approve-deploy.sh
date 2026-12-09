#!/bin/bash
#
# موافقةُ المالك على نشرٍ بأمرٍ واحد — على جهاز المالك وحده.
#
#   scripts/approve-deploy.sh <sha-الدمج>          # ملخّص ← تأكيد ← توقيع (عبارةُ المرور) ← تشغيلُ «Deploy Main»
#   scripts/approve-deploy.sh --print <sha-الدمج>  # كما فوق، لكن يطبع الحقول الثلاثة بدل التشغيل
#
# ١. يعرض ما ستوافق عليه: رسالةُ الإيداع ورقمُ الطلب، وكلُّ تشغيلات الفحوص (filter=all) على رأس
#    الطلب وعلى الإيداع. **للعلم فقط**: البوّابةُ على الخادم تقرأ الفحوصَ بنفسها وتقرّر.
# ٢. يسأل «نعم/لا». بلا «نعم» لا يُوقَّع شيءٌ ولا يُرسل.
# ٣. يوقّع بـscripts/sign-approval.sh deploy (عبارةُ المرور تُطلب هناك، ولا وكيلَ يوقّع بدلك).
# ٤. يُطلق «Deploy Main» من main بالحقول الثلاثة (gh workflow run). والتوقيعُ يصلح لهذا الإيداع
#    وحده، مرّةً واحدة، ٣٠ دقيقة.
#
# لا يحتاج إلّا gh مسجَّلًا (لقراءة الفحوص والتشغيل) ومفتاحَ التوقيع. ولا يلمس الخادم.

set -euo pipefail

REPO="${ABAAD_REPO:-abaadapp/abaad.Saas}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SIGNER="${ABAAD_SIGNER:-$HERE/sign-approval.sh}"
REQUIRED=('إثبات الشجرة المختبَرة' 'الاختبارات (PostgreSQL 0/3)' 'الاختبارات (PostgreSQL 1/3)'
          'الاختبارات (PostgreSQL 2/3)' 'الاختبارات (SQLite)' 'الواجهة (أنواع + اختبارات + بناء)')
MAIN_TREE='شجرة main هي ما اجتاز CI الطلب'

PRINT=0
[[ "${1:-}" != --print ]] || { PRINT=1; shift; }
SHA="${1:-}"
[[ "$SHA" =~ ^[0-9a-f]{40}$ && -z "${2:-}" ]] \
    || { echo "الاستعمال: $0 [--print] <إيداع الدمج كاملًا، ٤٠ خانة>" >&2; exit 2; }
command -v gh > /dev/null || { echo "gh غير موجود — ثبّته وسجّل الدخول (gh auth login)" >&2; exit 2; }

# ═══ ١ · الملخّص (للعلم — البوّابةُ تقرّر) ═══
W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
gh api "repos/$REPO/commits/$SHA" > "$W/commit.json" 2> /dev/null \
    || { echo "✗ الإيداع ${SHA} غير موجود على GitHub — لا شيءَ يُوقَّع" >&2; exit 2; }
PARENTS="$(jq '.parents | length' "$W/commit.json")"
TITLE="$(jq -r '.commit.message | split("\n")[0]' "$W/commit.json")"
PR="$(sed -nE 's/^Merge pull request #([0-9]+).*/\1/p' <<<"$TITLE")"
HEAD_SHA="$(jq -r '.parents[1].sha // empty' "$W/commit.json")"

status_of() { # <sha> <name> → سطرٌ واحد
    local f="$W/runs-$1.json" n bad
    [[ -s "$f" ]] || gh api "repos/$REPO/commits/$1/check-runs?per_page=100&filter=all" > "$f" 2> /dev/null || echo '{"check_runs":[]}' > "$f"
    n="$(jq --arg n "$2" '[.check_runs[] | select(.name == $n)] | length' "$f")"
    bad="$(jq --arg n "$2" '[.check_runs[] | select(.name == $n and .conclusion != "success")] | length' "$f")"
    if (( n >= 1 && bad == 0 )); then printf '  ✓ %s (%s تشغيل، كلّها نجحت)\n' "$2" "$n"
    elif (( n == 0 )); then printf '  ✗ %s — غائب\n' "$2"; WARN=1
    else printf '  ✗ %s — %s من %s لم تنجح (إعادةُ الفحص ليست نجاحًا)\n' "$2" "$bad" "$n"; WARN=1; fi
}

WARN=0
printf '\n══ ستوافق على نشر ══\n'
printf '  الإيداع: %s\n' "$SHA"
printf '  الرسالة: %s\n' "$TITLE"
printf '  الطلب:   %s\n' "${PR:+#$PR}${PR:-— ليس دمجَ طلب}"
if [[ "$PARENTS" == 2 && -n "$HEAD_SHA" ]]; then
    printf '  فحوص رأس الطلب %s:\n' "${HEAD_SHA:0:12}"
    for n in "${REQUIRED[@]}"; do status_of "$HEAD_SHA" "$n"; done
    printf '  وعلى الإيداع نفسه:\n'
    status_of "$SHA" "$MAIN_TREE"
else
    printf '  ✗ ليس دمجَ طلب (%s أصل) — البوّابةُ سترفضه\n' "$PARENTS"; WARN=1
fi
(( WARN == 0 )) || printf '\n  ! في الفحوص ما لم ينجح — البوّابةُ سترفض هذا النشر (77). الأفضل: لا توقّع.\n'
printf '(للعلم: البوّابةُ على الخادم تعيد قراءةَ الفحوص بنفسها وتقرّر.)\n\n'

# ═══ ٢ · التأكيد ═══
printf 'اكتب «نعم» للتوقيع والنشر، أو أيَّ شيءٍ آخر للإلغاء: '
read -r ANSWER || ANSWER=""
[[ "$ANSWER" == نعم || "$ANSWER" == yes ]] || { printf '\nأُلغي — لم يُوقَّع شيءٌ ولم يُرسل.\n'; exit 1; }

# ═══ ٣ · التوقيع ═══
OUT="$(bash "$SIGNER" deploy "$SHA")" || { echo "✗ لم يتمّ التوقيع — لم يُرسل شيء" >&2; exit 1; }
MSG="$(sed -n 's/^MESSAGE_B64=//p' <<<"$OUT")"
SIG="$(sed -n 's/^SIGNATURE_B64=//p' <<<"$OUT")"
[[ "$MSG" =~ ^[A-Za-z0-9+/=]+$ && "$SIG" =~ ^[A-Za-z0-9+/=]+$ ]] || { echo "✗ مخرجُ التوقيع غيرُ متوقَّع — لم يُرسل شيء" >&2; exit 1; }

# ═══ ٤ · التسليم ═══
if (( PRINT == 1 )); then
    printf 'sha=%s\nmessage_b64=%s\nsignature_b64=%s\n' "$SHA" "$MSG" "$SIG"
    printf '\nالصقها في Actions ← Deploy Main ← Run workflow (من main). تنتهي بعد ٣٠ دقيقة.\n'
    exit 0
fi
gh workflow run deploy-main.yml --repo "$REPO" --ref main -f "sha=$SHA" -f "message_b64=$MSG" -f "signature_b64=$SIG"
printf '\n✓ أُطلق «Deploy Main» على %s. تابعه: gh run watch --repo %s $(gh run list --repo %s --workflow deploy-main.yml -L1 --json databaseId -q ".[0].databaseId")\n' "${SHA:0:12}" "$REPO" "$REPO"
printf '  الرمز 77 = رفضت البوّابة قبل أن تلمس الكود (السببُ مطبوع)، والموافقةُ لم تُستهلك.\n'
