#!/bin/bash
# C13 — صفحاتُ نطاق التاجر الخاصّ وأبوابُه والمفتاحُ مفتوح (STOREFRONT_CUSTOM_DOMAINS): مطفأٌ افتراضًا في النظامين، وكلُّ ما قيس قبل هذا 404.
#   bash c9/custom_domains.sh       يعيد الخادمين كما كانا
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"
back() { unset STOREFRONT_CUSTOM_DOMAINS; bash servers.sh stop-keep-db > /dev/null 2>&1; bash servers.sh start > /dev/null 2>&1; }
trap back EXIT
export STOREFRONT_CUSTOM_DOMAINS=true; bash servers.sh stop-keep-db > /dev/null 2>&1; bash servers.sh start > /dev/null
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$ABAAD_LARAVEL_PORT/login")" = 200 ] || { echo 'FAIL  [c9] المرجعُ لم يقم'; exit 1; }
out="$(node c9/front.mjs --variants 'نطاق' 2>&1)"; code=$?; echo "$out"
# والمفتاحُ مفتوحٌ حقًّا: وإلّا قيس 404 مرّتين
[ $code = 0 ] && { echo "$out" | tail -1 | grep -q '"200"' || { echo 'FAIL  [c9] لا صفحةَ خرجت على نطاق التاجر'; exit 1; }; }
node c9/host_doors.mjs || code=1
exit $code
