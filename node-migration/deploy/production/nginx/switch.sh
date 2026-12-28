#!/bin/bash
#   bash switch.sh show       من يخدم الآن
#   bash switch.sh prepare    مرّةً واحدة: ينقل سطرَي Laravel إلى ملفٍّ يُضمَّن مكانَهما. السلوكُ كما هو
#   bash switch.sh refresh    خادمٌ أُعدّ من قبل: ملفّاتُه الثلاثةُ على هذه النسخة، والجميعُ على Laravel
#   bash switch.sh try        المرحلة 2: متصفّحٌ فتح الرابطَ السرّيَّ يخدمه Node، وغيرُه Laravel
#   bash switch.sh node       المرحلة 3: الجميعُ على Node
#   bash switch.sh laravel    الرجوعُ من أيّ حال
# كلُّ تبديلٍ: فحصُ nginx، ثمّ reload، ثمّ تجربةُ الصحّة والدخول؛ وإن خالف شيءٌ عاد إلى ما كان وحده
set -uo pipefail
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; N="${NGINX_DIR:-/etc/nginx}"; F="$N/sites-available/abaad"; D="$N/abaad"; T="$N/conf.d/abaad-try-map.conf"; K="${BACKUP_DIR:-/root}"; URL="${SITE:-https://app.abaadapp.om}"; NODE="${NODE_URL:-http://127.0.0.1:3333}"
R="${RESOLVE---resolve app.abaadapp.om:443:127.0.0.1}"; TEST="${NGINX_TEST:-nginx -t -q}"; LOAD="${NGINX_LOAD:-systemctl reload nginx}"
now() { [ -L "$D/app-backend.conf" ] && basename "$(readlink "$D/app-backend.conf")" .conf | sed 's/^app-//' || echo "not prepared"; }
code() { curl -s -o /dev/null -m 20 $R ${3:+-H "$3"} -w '%{http_code}' "$1$2"; }
works() { [ "$(code "$URL" /health)" = 200 ] && [ "$(code "$URL" /login)" = 200 ] && [ "$(code "$URL" /admin/orders)" = 302 ]; }
# ملفّاتُ الأحوال الثلاثة من سطر Laravel نفسِه ($1) والرمز السرّيّ ($2)
confs() {
  local A X="$2"
  # ملفّاتُ الواجهة أسماؤها ببصمتها: من القرص مباشرةً وتُحفظ سنةً، كما ‎/build/‎ عند Laravel. كانت تمرّ بـNode وتُسأل من جديدٍ مع كلّ فتح، فيبلغ المتصفّحُ حدَّ الطلبات المتزامنة في nginx (REFUSED_STREAM) وتسقط شاشةٌ من بضع عشرة.
  # وهي في الأحوال الثلاثة: صفحةٌ فُتحت على Node تُكمل ملفّاتها بعد الرجوع
  A="location ^~ /assets/ { root $(cd "$H/.." && pwd)/app/public; expires 1y; add_header Cache-Control \"public, immutable\"; access_log off; try_files \$uri =404; }"
  { cat "$1"; echo "$A"; echo "include $D/app-php.conf;"; } > "$D/app-laravel.conf"
  { echo "$A"; echo "location / { try_files \$uri @node; }"; echo "location @node { include $D/abaad-node-proxy.conf; }"; echo "location ~ \\.php\$ { include $D/abaad-node-proxy.conf; }"; } > "$D/app-node.conf"
  { echo "$A"; echo "location / { error_page 418 = @node; set \$to_node \$abaad_try; if (-f \$request_filename) { set \$to_node 0; } if (\$to_node) { return 418; } $(sed -E 's/^[^{]*\{(.*)\}[ \t]*$/\1/' "$1") }"; echo "location @node { include $D/abaad-node-proxy.conf; }"; echo "include $D/app-php.conf;"
    echo "location = /try-$X { add_header Set-Cookie \"abaad_try=$X; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800\"; add_header Cache-Control no-store; return 302 /; }"
    echo "location = /try-off { add_header Set-Cookie \"abaad_try=; Path=/; Secure; HttpOnly; Max-Age=0\"; add_header Cache-Control no-store; return 302 /; }"; } > "$D/app-try.conf"; chmod 600 "$D/app-try.conf"
}
# خادمٌ أُعدّ بنسخةٍ أقدم من هذا الملفّ: تُكتب ملفّاتُه الثلاثةُ من جديد والرابطُ السرّيُّ كما هو. ولا يُمسّ ملفُّ الموقع، ولا يُفعل إلّا والجميعُ على Laravel
refresh() {
  [ "$(now)" = laravel ] || { echo "refresh only while Laravel serves (now: $(now))"; return 1; }
  local X O; X=$(grep -oE '/try-[0-9a-f]{32}' "$D/app-try.conf" | head -1 | cut -c6-); O="$K/abaad-nginx-refresh-$(date +%Y%m%d-%H%M%S)"; [ ${#X} = 32 ] && cp -a "$D" "$O" || { echo "nothing done"; return 1; }
  install -m 644 "$H/abaad-node-proxy.conf" "$D/"; grep -E '^[ \t]*location / \{' "$O/app-laravel.conf" | head -1 > "$D/.root"; [ -s "$D/.root" ] && confs "$D/.root" "$X"; rm -f "$D/.root"
  if grep -q 'location / {' "$D/app-laravel.conf" && $TEST && $LOAD && sleep 1 && works; then echo "REFRESHED, still Laravel. backup: $O"; else cp -a "$O/." "$D/"; $TEST && $LOAD; echo "ROLLED BACK, nothing changed"; return 1; fi
}
prepare() {
  [ "$(now)" = "not prepared" ] || { echo "already prepared, serving: $(now)"; return 1; }
  B="$K/abaad-nginx-switch-$(date +%Y%m%d-%H%M%S)"; mkdir -m 700 "$B" && cp -p "$F" "$B/abaad" || { echo "NO BACKUP, nothing done"; return 1; }
  mkdir -p "$D"; X=$(openssl rand -hex 16); install -m 644 "$H/abaad-node-proxy.conf" "$D/"
  # من كتلة app.abaadapp.om وحدها: سطرُ «location /» وكتلةُ «location ~ \.php$» كما هما
  awk -v php="$D/app-php.conf" -v root="$D/.root" -v inc="    include $D/app-backend.conf;" '
    /server_name app\.abaadapp\.om;/ {on=1} on && /^}/ {on=0}
    on && !r && /^[ \t]*location \/ \{.*\}[ \t]*$/ {print > root; print inc; r=1; next}
    on && !p && /^[ \t]*location ~ \\\.php\$ \{/ {p=1; in_php=1}
    in_php {print > php; o=gsub(/\{/,"{"); c=gsub(/\}/,"}"); depth+=o-c; if(depth==0) in_php=0; next}
    {print} END {exit !(r && p)}' "$B/abaad" > "$D/.site" || { rm -rf "$D"; echo "the file is not as expected, nothing done"; return 1; }
  confs "$D/.root" "$X"
  printf 'map $cookie_abaad_try $abaad_try { default 0; "%s" 1; }\n' "$X" > "$T"; chmod 600 "$T"; ln -sfn app-laravel.conf "$D/app-backend.conf"; cat "$D/.site" > "$F"; rm -f "$D/.site" "$D/.root"
  if $TEST && $LOAD && sleep 1 && works; then diff "$B/abaad" "$F"; echo "PREPARED, still Laravel. backup: $B"; else cp -p "$B/abaad" "$F"; rm -rf "$D" "$T"; $TEST && $LOAD; echo "ROLLED BACK, nothing changed"; return 1; fi
}
to() {
  W=$(now); [ "$W" = "not prepared" ] && { echo "run: bash switch.sh prepare"; return 1; }; [ "$W" = "$1" ] && { echo "already $1"; return 0; }
  # ما دامت الكتابةُ لمتجرٍ واحد لا يُفتح الباب للجميع؛ وما دامت للجميع لا يُفتح للتجربة
  C="$H/../config/node.env"; if [ "$1" = node ] && grep -q '^ABAAD_NODE_WRITE_SHOP=' "$C"; then echo "Node writes for one demo shop only: not for everyone. Nothing done"; return 1; fi
  if [ "$1" = try ] && ! grep -q '^ABAAD_NODE_WRITE_SHOP=' "$C"; then echo "Node is not held to one demo shop: bash phase.sh serve <shop>. Nothing done"; return 1; fi
  if [ "$1" != laravel ]; then [ "$(code "$NODE" /health)" = 200 ] || { echo "Node does not answer, nothing done"; return 1; }; fi
  ln -sfn "app-$1.conf" "$D/app-backend.new" && mv -T "$D/app-backend.new" "$D/app-backend.conf"
  if $TEST && $LOAD && sleep 1 && works; then echo "SERVING: $W -> $1"; [ "$1" = try ] && echo "open once in your browser: $URL$(grep -oE '/try-[0-9a-f]{32}' "$D/app-try.conf" | head -1)   and to leave: $URL/try-off"; return 0; fi
  ln -sfn "app-$W.conf" "$D/app-backend.new" && mv -T "$D/app-backend.new" "$D/app-backend.conf"; $TEST && $LOAD; echo "ROLLED BACK to $W"; return 1
}
case "${1:-}" in show) echo "serving: $(now)";; prepare) prepare;; refresh) refresh;; try|node|laravel) to "$1";; *) sed -n '2,8p' "$0"; exit 1;; esac
