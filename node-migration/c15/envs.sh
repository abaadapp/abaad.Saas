#!/bin/bash
# C15 — الأوراقُ ببيئةٍ غير بيئة التوليد: عنوانٌ ومنفذٌ ونطاقُ متاجر ورمزُ دولةٍ أخرى، على الطرفين. يعيد ملفَّ البيئة كما كان ولو قُطع.
#   bash c15/envs.sh [--only re]
set -uo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; E=laravel-ref/.env; cp -p "$E" "$E.c15"; trap 'mv -f "$E.c15" "$E"' EXIT
sed -i -E '/^(APP_URL|STOREFRONT_DOMAIN|STOREFRONT_SUBDOMAINS|STOREFRONT_CUSTOM_DOMAINS|META_WHATSAPP_COUNTRY_CODE)=/d' "$E"
printf '\nAPP_URL=http://print.test:8017\nSTOREFRONT_DOMAIN=shops.test\nSTOREFRONT_SUBDOMAINS=true\nSTOREFRONT_CUSTOM_DOMAINS=(true)\nMETA_WHATSAPP_COUNTRY_CODE=971\n' >> "$E"
[ $# -gt 0 ] || set -- --only 'C15-000[1-3]|portal|preview|platformInvoice|customerInvoice\(|quotation|Signup|شعار|غلاف|^fn/'
node --no-warnings c15/parity.mjs "$@"
