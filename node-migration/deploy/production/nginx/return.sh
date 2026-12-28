#!/bin/bash
# يناديه systemd كلّما توقّف Node (بيدٍ أو بسقوطٍ أو بالحارس). إن كان يخدم الجميع عاد الجميعُ إلى Laravel؛ وإلّا فلا يفعل شيئًا.
# ولا يعود إلى Node وحده بعدها: العودةُ «switch.sh node» بيد المالك
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; N="${NGINX_DIR:-/etc/nginx}"
[ "$(readlink "$N/abaad/app-backend.conf" 2>/dev/null)" = app-node.conf ] || exit 0
echo "RETURN $(date -u '+%F %T') UTC: Node stopped while serving everyone, going back to Laravel"
bash "$H/switch.sh" laravel
