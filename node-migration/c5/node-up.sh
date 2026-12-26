#!/bin/bash
# C5 — يعيد تشغيل Node الفتحة وينتظر جوابه بدل مهلةٍ ثابتة
cd "$(dirname "$0")/.." && source env.sh; mkdir -p results
for p in $(pgrep -f "ace serve|bin/server.ts"); do case "$(readlink /proc/$p/cwd)" in "$POC"/*) kill $p;; esac; done
# خادمٌ علق في إغلاقه الهادئ (معاملةٌ لا تنتهي) يُنهى قسرًا: خوادمُ هذه الفتحة وحدها
sleep .4; for p in $(pgrep -f "ace serve|bin/server.ts"); do case "$(readlink /proc/$p/cwd)" in "$POC"/*) kill -9 $p;; esac; done
for i in $(seq 40); do curl -s -m1 -o /dev/null http://127.0.0.1:$ABAAD_NODE_PORT/ || break; sleep .1; done
export T5_PHP_UPLOAD_MAX_FILESIZE=2M T5_PHP_POST_MAX_SIZE=8M
(cd server && PORT=$ABAAD_NODE_PORT T4_SESSION_OWNER=laravel QUEUE_CONNECTION=database exec nohup node ace serve > ../results/adonis-serve.log 2>&1 < /dev/null) >/dev/null 2>&1 &
for i in $(seq 100); do c=$(curl -s -m2 -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:$ABAAD_NODE_PORT/pos/cashier); [ "$c" != 000 ] && break; grep -q "RuntimeException\|Error:" results/adonis-serve.log && break; sleep .2; done
echo "node $c"; [ "$c" = 000 ] && tail -25 results/adonis-serve.log | cut -c1-240
