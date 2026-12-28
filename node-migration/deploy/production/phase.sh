#!/bin/bash
#   bash phase.sh show      بأيّ إعدادٍ يعمل Node الآن
#   bash phase.sh serve <رقم المتجر التجريبيّ>   المرحلة 2: يكتب لهذا المتجر وحده (app/t4/one_shop)، ويتّصل بالخارج، ويُعاد تشغيلُه إن سقط. لا يمسّ nginx: لا يصله أحدٌ بعدُ
#   bash phase.sh serve all   المرحلة 3: يكتب لكلّ متجر
#   bash phase.sh shadow    الرجوعُ إلى الظلّ: قراءةٌ وحدها. يُرفض ما دام Node يخدم أحدًا
set -uo pipefail
O="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; E="$O/config/node.env"; D="${UNIT_DIR:-/etc/systemd/system}/abaad-node.service.d"; URL="http://127.0.0.1:${PORT:-3333}"
RELOAD="${UNIT_RELOAD:-systemctl daemon-reload}"; RESTART="${UNIT_RESTART:-systemctl restart abaad-node}"
code() { curl -s --noproxy '*' -o /dev/null -m 20 -w '%{http_code}' "$URL$1"; }
state() { if grep -q '^ABAAD_NODE_READ_ONLY=1' "$E"; then echo shadow; else S=$(sed -n 's/^ABAAD_NODE_WRITE_SHOP=//p' "$E"); echo "serve${S:+ (writes for demo shop $S only)}"; fi; }
up() { for _ in $(seq 40); do [ "$(code "$1")" = 200 ] && return 0; sleep 1; done; return 1; }
back() { cp -p "$E.shadow" "$E"; rm -rf "$D"; $RELOAD; $RESTART; up /login; }
[ -f "$E" ] || { echo "not installed: bash install.sh install"; exit 1; }
case "${1:-}" in
  show) echo "Node is set to: $(state), nginx is $(bash "$O/nginx/switch.sh" show)" ;;
  serve)
    [ "$(state)" = shadow ] || { echo "already: $(state). First: bash phase.sh shadow"; exit 1; }
    case "${2:-}" in all) ;; ""|*[!0-9]*|0*) echo "which shop? bash phase.sh serve <number of the demo shop>   (serve all: phase 3)"; exit 1 ;; esac
    cp -p "$E" "$E.shadow"; sed -i -E '/^ABAAD_NODE_READ_ONLY=|^ABAAD_NODE_FLAGS=|^ABAAD_PDF_NICE=/d; s/^ABAAD_DB_POOL=.*/ABAAD_DB_POOL=5/' "$E"
    # حدُّ الحمل 2.5 للظلّ وحده: ذروةٌ عابرةٌ لا توقف ما يخدم الناس. وحدُّ الذاكرة (60MB) كما هو
    printf 'ABAAD_GUARD_STOP_LOAD=6\n' >> "$E"; [ "$2" = all ] || printf 'ABAAD_NODE_WRITE_SHOP=%s\n' "$2" >> "$E"
    mkdir -p "$D"; sed "s#/opt/abaad-node#$O#g" "$O/phase2.conf" > "$D/phase2.conf"; $RELOAD; $RESTART
    # الصحّةُ تجرّب الكتابةَ في الكاش: 503 في الظلّ، و200 حين يكتب
    if up /health; then echo "SERVE: $(state). Nobody reaches it yet: bash nginx/switch.sh prepare, then try"; else echo "Node did not become healthy, back to the shadow"; back && echo "SHADOW"; exit 1; fi ;;
  shadow)
    [ "$(state)" = shadow ] && { echo "already shadow"; exit 0; }
    case "$(bash "$O/nginx/switch.sh" show)" in *": node"|*": try") echo "Node serves someone. First: bash nginx/switch.sh laravel"; exit 1 ;; esac
    [ -f "$E.shadow" ] && back && echo "SHADOW: read only" ;;
  *) sed -n '2,5p' "$0"; exit 1 ;;
esac
