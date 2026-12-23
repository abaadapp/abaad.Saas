#!/bin/bash
# C10 — الخادمان ببريدٍ إلى 127.0.0.1 (sink.mjs): أبوابُ الاستعادة لا تُفتح بلا بريدٍ مضبوط
export MAIL_MAILER=smtp MAIL_HOST=127.0.0.1 MAIL_PORT="${MAIL_PORT:-2599}" MAIL_USERNAME= MAIL_PASSWORD=
exec bash "$(dirname "${BASH_SOURCE[0]}")/../servers.sh" "${1:-start}"
