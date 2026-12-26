#!/bin/bash
# C9 — إخطارُ البريد في نموذج التواصل: يُدرَج في الطابور ولا يُعالَج. الناقلُ هنا عنوانٌ محلّيٌّ لا يجيب والمستلمُ اصطناعيّ، فلا رسالةَ تخرج.
#   bash c9/contact_mail.sh        يبدّل laravel-ref/.env ويعيده كما كان ولو قُطع
set -u
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; mkdir -p -m 700 c9/results; E=laravel-ref/.env; K=c9/results/env.mail; ( umask 077; [ -f $K ] || cp $E $K )
undo() { cat $K > $E; rm -f $K; bash servers.sh stop-keep-db > /dev/null; bash servers.sh start | tail -1; }
trap undo EXIT
grep -vE '^(MAIL_(MAILER|HOST|PORT|USERNAME|PASSWORD|SCHEME|URL)|CONTACT_LEADS_TO|QUEUE_CONNECTION)=' $K > $E
printf '\nMAIL_MAILER=smtp\nMAIL_HOST=127.0.0.1\nMAIL_PORT=9\nCONTACT_LEADS_TO=leads@example.test\nQUEUE_CONNECTION=database\n' >> $E
bash servers.sh stop-keep-db > /dev/null; bash servers.sh start | tail -1
C9_MAIL=1 node c9/writes.mjs contact
