#!/bin/bash
# C6 — الخادمان كما تحتاجهما سيناريوهاتُ القسم: Paymob وهميٌّ (stub.mjs)، والمهمّةُ صفٌّ في jobs يُقارَن (لا إرسال)، ومتجرُ 1 ممّن تصل رسائلُ حال مهامّ فواتيرهم
source "$(dirname "${BASH_SOURCE[0]}")/../env.sh" || exit 1
export ABAAD_PAYMOB_BASE="http://127.0.0.1:$((ABAAD_NODE_PORT + 1000))" QUEUE_CONNECTION=database WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES=1,5
# جوابُ طلب واتساب الآليّ يخرج في الطلب نفسِه: إلى البديل المحلّيّ وحده
export META_GRAPH_URL="$ABAAD_PAYMOB_BASE/graph"
# زرُّ «إرسال عبر واتساب» مطفأٌ في الإنتاج اليوم، ومُشغَّلٌ هنا ليُقارَن ما يكتبه؛ ومطفأً: C6_SEND=false
export WHATSAPP_INVOICE_SEND_ENABLED="${C6_SEND:-true}"
# قاموسُ الإنجليزيّة من نسخة Laravel الحاليّة (كما يفعل run-all.sh): بلا تجديده بعد دمج main تظهر الترجماتُ الجديدة فروقًا
(cd "$POC/server" && node scripts/prepare-lang.mjs > /dev/null) || { echo 'FAIL c6: server/scripts/prepare-lang.mjs'; exit 1; }
exec bash "$(dirname "${BASH_SOURCE[0]}")/../servers.sh" "${1:-start}"
