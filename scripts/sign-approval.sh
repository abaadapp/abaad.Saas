#!/bin/bash
#
# توقيعُ موافقة المالك — يُشغَّل على جهازٍ/مفتاحٍ يملكه المالك وحده.
#
#   scripts/sign-approval.sh deploy   <sha>     # موافقةٌ على نشر هذا الإيداع
#   scripts/sign-approval.sh rollback <sha>     # موافقةٌ على رجوع الكود إلى هذا الإيداع
#   scripts/sign-approval.sh tag      <sha>     # موافقةٌ على وسم هذا الإيداع
#
# المفتاحُ: ABAAD_APPROVAL_KEY (الافتراضي ~/.ssh/abaad_approval). يُنصح أن يكون مفتاحًا
# لا يُصدَّر من الجهاز: Secure Enclave (Secretive) بلمسة بصمة لكلّ توقيع، أو مفتاح
# FIDO (`ssh-keygen -t ed25519-sk -O verify-required`) بلمسةٍ جسديّة. فلا تستطيع جلسةٌ
# برمجيّة أن توقّع بلا المالك.
#
# يطبع سطرين: MESSAGE_B64 وSIGNATURE_B64 — يُلصقان في حقلَي سير العمل، أو في أمر ssh
# `<action> <sha> <MESSAGE_B64> <SIGNATURE_B64>` للرجوع الطارئ. الموافقةُ تنتهي بعد ٣٠ دقيقة
# (TTL بالثواني، ولا أكثر من ساعة — البوّابة ترفض ما فوقها) ولا تُستعمل إلا مرّة.

set -euo pipefail

ACTION="${1:-}"; SHA="${2:-}"
[[ "$ACTION" =~ ^(deploy|rollback|tag)$ && -n "$SHA" && -z "${3:-}" ]] \
    || { echo "الاستعمال: $0 <deploy|rollback|tag> <sha>" >&2; exit 2; }
if ! [[ "$SHA" =~ ^[0-9a-f]{40}$ ]]; then
    SHA="$(git rev-parse --verify --quiet "${SHA}^{commit}")" || { echo "إيداعٌ غير معروف: ${2}" >&2; exit 2; }
fi
KEY="${ABAAD_APPROVAL_KEY:-$HOME/.ssh/abaad_approval}"
[[ -e "$KEY" ]] || { echo "لا مفتاح موافقة في ${KEY}" >&2; exit 2; }
TTL="${TTL:-1800}"
[[ "$TTL" =~ ^[0-9]+$ ]] && (( TTL >= 60 && TTL <= 3600 )) \
    || { echo "TTL بين 60 و3600 ثانية — البوّابة ترفض ما فوق الساعة" >&2; exit 2; }
NOW="${NOW:-$(date +%s)}"

W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
printf 'abaad-approval v1\naction=%s\nsha=%s\nexpires=%s\nnonce=%s\n' \
    "$ACTION" "$SHA" "$((NOW + TTL))" "$(openssl rand -hex 16)" > "$W/msg"
# يُقال ما سيُوقَّع **قبل** التوقيع: لمسةُ البصمة تأتي بعد هذا السطر، فيرى المالكُ ما يوافق عليه
printf 'ستوقّع الآن: %s %s (تنتهي بعد %s ثانية)\n' "$ACTION" "$SHA" "$TTL" >&2
ssh-keygen -Y sign -f "$KEY" -n abaad-approval "$W/msg" > /dev/null
printf 'MESSAGE_B64=%s\n' "$(base64 < "$W/msg" | tr -d '\n')"
printf 'SIGNATURE_B64=%s\n' "$(base64 < "$W/msg.sig" | tr -d '\n')"
