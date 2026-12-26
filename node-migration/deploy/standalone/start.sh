#!/bin/bash
#   bash start.sh          يشغّل الخادم في المقدّمة      bash start.sh check     يفحصه وهو يعمل
#   bash start.sh scheduler | worker      المجدولُ وعاملُ الطابور (كلٌّ في عمليّته)      bash start.sh run <أمر>     أمرٌ واحد من الجدول
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; set -a; . config/node.env; set +a
if [ "${1:-}" = check ]; then exec runtime/node tools/check.mjs; fi
case "${1:-}" in
  scheduler) cd app; mkdir -p tmp; ABAAD_NODE_SCHEDULER=on exec ../runtime/node ace.js node:schedule ;;
  worker) cd app; mkdir -p tmp; ABAAD_NODE_WORKER=alone exec ../runtime/node ace.js node:worker ;;
  run) shift; cd app; mkdir -p tmp; exec ../runtime/node ace.js "$@" ;;
esac
cd app; mkdir -p tmp; exec ../runtime/node bin/server.js
