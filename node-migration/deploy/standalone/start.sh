#!/bin/bash
#   bash start.sh          يشغّل الخادم في المقدّمة      bash start.sh check     يفحصه وهو يعمل
#   bash start.sh background   المجدولُ وعاملُ الطابور في عمليّةٍ واحدة (الأصل: يوفّر نحو 100MB)      bash start.sh scheduler | worker   كلٌّ في عمليّته      bash start.sh run <أمر>     أمرٌ واحد من الجدول
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; set -a; . config/node.env; set +a
if [ "${1:-}" = check ]; then exec runtime/node tools/check.mjs; fi
# ذاكرةٌ محسوبةٌ لخادمٍ بـ1GB: كومةٌ فتيّةٌ صغيرة (نحو 50MB أقلّ للخادم والزمنُ نفسه)، وسقفٌ يوقف التسرّب. قيس في docs/PRODUCTION-FIT.md
MEM="${ABAAD_NODE_FLAGS:---max-semi-space-size=4 --max-old-space-size=384}"; export MALLOC_ARENA_MAX="${MALLOC_ARENA_MAX:-2}"
case "${1:-}" in
  background) cd app; mkdir -p tmp; ABAAD_NODE_SCHEDULER=on ABAAD_NODE_WORKER=alone exec ../runtime/node $MEM ace.js node:background ;;
  scheduler) cd app; mkdir -p tmp; ABAAD_NODE_SCHEDULER=on exec ../runtime/node $MEM ace.js node:schedule ;;
  worker) cd app; mkdir -p tmp; ABAAD_NODE_WORKER=alone exec ../runtime/node $MEM ace.js node:worker ;;
  run) shift; cd app; mkdir -p tmp; exec ../runtime/node $MEM ace.js "$@" ;;
esac
cd app; mkdir -p tmp; exec ../runtime/node $MEM bin/server.js
