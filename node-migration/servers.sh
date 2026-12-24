#!/bin/bash
# خوادم التجربة على 127.0.0.1 فقط: PostgreSQL المعزول (54329) + Laravel المرجعيّ (ABAAD_LARAVEL_PORT، الافتراضيّ 8000، ستّة عمّال) + AdonisJS (ABAAD_NODE_PORT، الافتراضيّ 3333).
#   servers.sh start | restart-node | stop | stop-keep-db | status
# لا يوقف إلّا ما شُغّل من هذا المجلّد. `ace serve` لا يعيد التحميل: بعد كلّ تعديل في server/ استعمل restart-node.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh" || exit 1
mkdir -p "$POC/results"
LP="$ABAAD_LARAVEL_PORT"; NP="$ABAAD_NODE_PORT"
# مطابقة العمليّات: الأنماط + مجلّد العمل تحت هذا المجلّد ($POC) — فلا يُقتل خادمٌ لمسارٍ آخر (مجلّده وأمر Laravel ومنفذه مختلفة)
mine() { for p in $(pgrep -f "$1"); do c=$({ readlink "/proc/$p/cwd" 2>/dev/null || lsof -a -p "$p" -d cwd -Fn 2>/dev/null | grep '^n' | cut -c2-; }); case "$c" in "$POC"/*) kill "$p" 2>/dev/null ;; esac; done; }
# الصدفة الفرعيّة تُفصل عن مخرج السكربت كلّه — وإلّا بقي من ينتظر السكربت معلّقًا ما دام الخادم حيًّا
# حدود php.ini للعمليّة التي تخدم Laravel (artisan serve = php نفسه): يقرؤها Node صراحةً لـ galleryLimits ولا يستنتجها (الإنتاج: قيم php-fpm تُعطى يدويًّا)
export T5_PHP_UPLOAD_MAX_FILESIZE="${T5_PHP_UPLOAD_MAX_FILESIZE-$(php -r 'echo ini_get("upload_max_filesize");' 2>/dev/null)}"
export T5_PHP_POST_MAX_SIZE="${T5_PHP_POST_MAX_SIZE-$(php -r 'echo ini_get("post_max_size");' 2>/dev/null)}"
# ط0: MANIFEST_EVIDENCE_FILE يُصدَّر من env.sh
node_up() { (cd "$POC/server" && PGOPTIONS="$PIN" PORT="$NP" T4_SESSION_OWNER="${T4_SESSION_OWNER:-laravel}" exec nohup node ace serve > "$POC/results/adonis-serve.log" 2>&1 < /dev/null) > /dev/null 2>&1 & }
# تثبيت خطّة PostgreSQL لمرجع Laravel وحده (Node لا يحتاجه: ترتيبه صريح، وفحص التعادل يقارن مجموعات المتعادلين — LARAVEL-DIFFERENCES ع٢):
# استعلام Laravel بلا ORDER BY لتفصيل التوزيع في رسالة التحصيل يخرج بترتيب الخطّة (Bitmap/Seq = ترتيب الإدراج، Index Scan = رقم الفاتورة)؛ التثبيت على
# الأوّل يجعل T3C حتميًّا إلى أن يُدمج PR #460 (ORDER BY id) ويُزامَن، فيُزال هذا السطر.
PIN="-c enable_indexscan=off"
# PGOPTIONS=enable_indexscan=off: استعلامات Laravel بلا ORDER BY (مثل allocations في تنبيه التحصيل) يتبدّل ترتيبها بين Bitmap/Heap (ترتيب الإدراج) وIndex Scan (ترتيب customer_invoice_id) بتبدّل إحصاءات المخطِّط؛ التثبيت على الأوّل يجعل المقارنة حتميّة (انظر LARAVEL-DIFFERENCES)
# INERTIA_DEVTOOLS_ENABLED=false: مع APP_DEBUG=true يكتب Inertia DevTools ملفًّا لكلّ ردّ (72 ألف ملفّ/5.5GB بعد يوم من الاختبارات) ويُعيد بناء فهرسه من كلّها
# إن بدا تالفًا ⇒ استنفاد ذاكرة (128MB) وردّ 500 فارغ من Laravel أو بطء شديد — ليس سلوك الإنتاج (DevTools لا يعمل خارج البيئة المحلّيّة)؛ يُطفأ في المرجع
laravel_up() { (cd "$POC/laravel-ref" && PGOPTIONS="$PIN" INERTIA_DEVTOOLS_ENABLED=false SESSION_MERGE="${SESSION_MERGE:-1}" PHP_CLI_SERVER_WORKERS=6 exec nohup php artisan serve --no-reload --host=127.0.0.1 --port=$LP > "$POC/results/laravel-serve.log" 2>&1 < /dev/null) > /dev/null 2>&1 & }
pg_up() { "$PGBIN/pg_ctl" -D "$POC/pg-data" status >/dev/null 2>&1 || "$PGBIN/pg_ctl" -D "$POC/pg-data" -l "$POC/results/postgres.log" start >/dev/null; }
# تسعُ ثوانٍ لا تكفي على جهازٍ مثقل، فيقرأ أوّلُ فحصٍ خادمًا لم يُقلع بعد: يُنتظر أن يردّ الخادمان (90 ثانية حدًّا أعلى)
ready() { local i; for i in $(seq 1 90); do curl -s -m 5 -o /dev/null http://127.0.0.1:$NP/ && curl -s -m 5 -o /dev/null http://127.0.0.1:$LP/login && return; sleep 1; done; }
case "$1" in
  start)        mine "ace serve|bin/server.ts|artisan serve.*--port=$LP|php -S 127.0.0.1:$LP"; sleep 2; pg_up; sleep 1; laravel_up; node_up; sleep 9; ready ;;
  restart-node) mine "ace serve|bin/server.ts"; sleep 2; node_up; sleep 9; ready ;;
  stop)         mine "ace serve|bin/server.ts|artisan serve.*--port=$LP|php -S 127.0.0.1:$LP"; sleep 2; "$PGBIN/pg_ctl" -D "$POC/pg-data" stop -m fast 2>&1 | tail -1 ;;
  stop-keep-db) mine "ace serve|bin/server.ts|artisan serve.*--port=$LP|php -S 127.0.0.1:$LP"; sleep 2 ;;
  status)       ;;
  *)            echo "usage: servers.sh start|restart-node|stop|stop-keep-db|status"; exit 2 ;;
esac
echo "laravel $(curl -s -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:$LP/login) | adonis $(curl -s -m 5 -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:$NP/admin/expenses) | db $ABAAD_POC_DB"
