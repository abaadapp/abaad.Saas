#!/bin/bash
# C10 — الخادمان ببريدٍ إلى 127.0.0.1 (sink.mjs): أبوابُ الاستعادة لا تُفتح بلا بريدٍ مضبوط
source "$(dirname "${BASH_SOURCE[0]}")/../env.sh" || exit 1
export MAIL_MAILER=smtp MAIL_HOST=127.0.0.1 MAIL_PORT="${MAIL_PORT:-$((ABAAD_NODE_PORT - 734))}" MAIL_USERNAME= MAIL_PASSWORD=
# المهمّةُ تُدرج في جدول jobs عند النظامين فيُقارَن صفُّها؛ والتزامنيُّ يبني الأرشيف داخل الطلب
export QUEUE_CONNECTION=database
exec bash "$(dirname "${BASH_SOURCE[0]}")/../servers.sh" "${1:-start}"
