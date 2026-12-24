#!/bin/bash
# يرفض تشغيل app2 إن وُجد في إعداده مفتاحٌ حيّ لأيّ تكامل. يُستدعى من app2ctl قبل كلّ تشغيل.
#   preflight-integrations.sh /etc/abaad-app2/laravel.env
set -u
ENVF="${1:?env file}"
bad=0
val() { grep -E "^$1=" "$ENVF" | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | sed 's/[[:space:]]*#.*$//'; }
must_be() { local got; got="$(val "$1")"; [ "$got" = "$2" ] || { echo "REFUSED: $1 يجب أن يكون «$2»"; bad=1; }; }
must_be APP_ENV staging
must_be MAIL_MAILER log
must_be QUEUE_CONNECTION sync
must_be DB_DATABASE abaad_app2
must_be SESSION_COOKIE abaad-app2-session
must_be WHATSAPP_INVOICE_SEND_ENABLED false
# أيّ مفتاحٍ لخدمةٍ خارجيّة يجب أن يكون فارغًا
while IFS='=' read -r k v; do
  case "$k" in
    *WHATSAPP*TOKEN*|*WHATSAPP*SECRET*|*META_*|*FACEBOOK_*|*INSTAGRAM_*|*PAYMOB*|*THAWANI*|*STRIPE*|*GOOGLE_*KEY*|*GOOGLE_*SECRET*|*MAPS*KEY*|MAIL_PASSWORD|*SMTP*PASS*|AWS_SECRET*|*B2_*KEY*)
      v="$(printf '%s' "$v" | tr -d '"' | sed 's/[[:space:]]*#.*$//')"
      [ -z "$v" ] || { echo "REFUSED: $k فيه قيمة — يجب أن يبقى فارغًا في app2"; bad=1; } ;;
  esac
done < <(grep -E '^[A-Z0-9_]+=' "$ENVF")
[ $bad -eq 0 ] && echo "preflight ok: لا تكامل حيّ" || exit 1
