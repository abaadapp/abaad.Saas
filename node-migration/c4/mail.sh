#!/bin/bash
# C4 — الخادمان ببريدٍ إلى 127.0.0.1 (c10/sink.mjs يلتقطه ولا يُسلّم شيئًا)، ثمّ سيناريوهاتُ بريد الاستعادة، ثمّ يعودان بلا بريد.   bash c4/mail.sh [بادئة | --mutants]
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"
export MAIL_PORT="${MAIL_PORT:-$((ABAAD_NODE_PORT - 734))}"
export MAIL_MAILER=smtp MAIL_HOST=127.0.0.1 MAIL_USERNAME= MAIL_PASSWORD= C4_MAIL=1
bash servers.sh start
if [ "${1:-}" = --mutants ]; then node c4/mutate_http.mjs; else node c4/writes.mjs "${1:-recovery}" ${2:-}; fi; code=$?
unset MAIL_PORT MAIL_MAILER MAIL_HOST MAIL_USERNAME MAIL_PASSWORD C4_MAIL
bash servers.sh start
exit $code
