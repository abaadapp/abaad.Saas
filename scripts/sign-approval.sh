#!/bin/bash
#
# توقيعُ موافقة المالك — يُشغَّل على جهازٍ/مفتاحٍ يملكه المالك وحده.
#
#   scripts/sign-approval.sh deploy   <sha>     # موافقةٌ على نشر هذا الإيداع
#   scripts/sign-approval.sh rollback <sha>     # موافقةٌ على رجوع الكود إلى هذا الإيداع
#   scripts/sign-approval.sh tag      <sha>     # موافقةٌ على وسم هذا الإيداع
#
# المفتاحُ: ABAAD_APPROVAL_KEY (الافتراضي ~/.ssh/abaad-deploy-sign، ثمّ ~/.ssh/abaad_approval القديم).
# مفتاحُ ed25519 بعبارة مرور (`ssh-keygen -t ed25519 -a 100 -f ~/.ssh/abaad-deploy-sign`)، أو مفتاح
# FIDO (`ssh-keygen -t ed25519-sk -O verify-required`) بلمسةٍ جسديّة، أو Secure Enclave (Secretive).
#
# ملفُّ مفتاحٍ خاصّ يُوقَّع به **بلا ssh-agent**: لو حُمّل في الوكيل (أو في Keychain بـ
# `ssh-add --apple-use-keychain`) لوقّع به أيُّ برنامجٍ يجري بحساب المالك — جلسةُ Claude مثلًا —
# بلا عبارة مرور. فتُطلب العبارةُ في كلّ توقيع. وSecretive (مفتاحٌ عامّ + وكيلُه) يمرّ بالوكيل لأنّه
# يطلب البصمة بنفسه.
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
KEY="${ABAAD_APPROVAL_KEY:-}"
if [[ -z "$KEY" ]]; then
    KEY="$HOME/.ssh/abaad-deploy-sign"
    [[ -e "$KEY" || ! -e "$HOME/.ssh/abaad_approval" ]] || KEY="$HOME/.ssh/abaad_approval"
fi
[[ -e "$KEY" ]] || { echo "لا مفتاح موافقة في ${KEY}" >&2; exit 2; }
# ملفٌّ خاصّ ⇒ بلا وكيل: العبارةُ (أو لمسةُ FIDO) في كلّ توقيع، لا ما حمّله الوكيلُ من قبل
if ! [[ "$KEY" == *.pub ]] && grep -q -- '-----BEGIN OPENSSH PRIVATE KEY-----' "$KEY" 2> /dev/null; then
    unset SSH_AUTH_SOCK
fi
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
