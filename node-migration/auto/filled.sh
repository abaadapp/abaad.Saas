#!/bin/bash
# auto-files — الشاشاتُ كلُّها مرّةً أخرى وكلُّ متجرٍ له شعارٌ مرفوعٌ ولنصف المنتجات والموظفين صور. ثمّ تعود القاعدةُ كما كانت.   bash auto/filled.sh [regex]
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/env.sh" || exit 1
cd "$POC"; D=$(mktemp); T="businesses users products categories expenses orders purchase_orders supplier_invoices goods_receipt_notes instagram_connections product_images"
"$PGBIN/pg_dump" -d "$ABAAD_POC_DB" --data-only $(printf -- '-t %s ' $T) > "$D" || exit 1
back() { { echo 'begin; set session_replication_role = replica;'; for t in $T; do echo "delete from $t;"; done; cat "$D"; echo 'set session_replication_role = origin; commit;'; } | "$PGBIN/psql" -d "$ABAAD_POC_DB" -v ON_ERROR_STOP=1 -q > /dev/null || { echo 'FAIL  القاعدةُ لم تعد كما كانت'; exit 1; }; rm -f "$D"; }
trap back EXIT
"$PGBIN/psql" -d "$ABAAD_POC_DB" -v ON_ERROR_STOP=1 -q -f auto/filled.sql || exit 1
node --import ./c13/net_retry.mjs auto/get-parity.mjs --out files --routes "${1:-.}"
