#!/bin/bash
#   bash install.sh check      يقرأ ويقول، ولا يكتب شيئًا
#   bash install.sh install    يجهّز /opt/abaad-node والخدمةَ متوقّفةً. لا يبدأها، ولا يمسّ nginx ولا القاعدةَ ولا /var/www/abaad
#   bash install.sh remove     يزيل ما ركّبه وحده
set -uo pipefail
O="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; A="${ABAAD_DIR:-/var/www/abaad}"; U="${ABAAD_USER:-www-data}"; UNIT=/etc/systemd/system/abaad-node.service; AA=/etc/apparmor.d/abaad-node-chromium; S="${ABAAD_NO_SYSTEM:-}"; bad=0
say() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }
var() { grep -E "^$1=" "$A/.env" | tail -1 | cut -d= -f2- | sed -E 's/[[:space:]]+#.*$//; s/^"(.*)"$/\1/'; }
check() {
  [ -f "$A/artisan" ] && [ -f "$A/.env" ]; say $? "Laravel in $A"
  [ "$(var APP_ENV)" = production ]; say $? "APP_ENV is production"
  [ "$(var DB_DATABASE)" = "$(grep '^ABAAD_NODE_WEB_DATABASE=' "$O/node.env.template" | cut -d= -f2)" ]; say $? "the settings connect to the database this package is opened for"
  [ -z "$(var APP_PREVIOUS_KEYS)" ]; say $? "one application key"
  M=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); [ "$M" -ge 350 ]; say $? "memory available: $M MB (350 needed)"
  D=$(df -m --output=avail "$O" | tail -1 | tr -d ' '); [ "$D" -ge 1500 ]; say $? "disk free: $D MB"
  ! (exec 3<>/dev/tcp/127.0.0.1/${PORT:-3333}) 2>/dev/null; say $? "port ${PORT:-3333} is free"
  L="$(ldd "$O/chromium/chrome-headless-shell" 2>/dev/null | awk '/not found/{print $1}' | tr '\n' ' ')"; [ -z "$L" ]; say $? "libraries of the PDF browser${L:+, missing: $L}"
  [ -n "$L" ] && echo "      NEEDRESTART_SUSPEND=1 apt-get install --no-upgrade --no-install-recommends libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 libatspi2.0-0t64 libgbm1 libnspr4 libnss3 libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2"
  if [ -z "$S" ]; then [ -n "$(find /var/log/abaad-backup.status -mmin -1560 2>/dev/null)" ] && grep -q '^OK' /var/log/abaad-backup.status; say $? "a good backup in the last 26 hours"; fi
  return $bad
}
case "${1:-}" in
  check) check; r=$?; [ $r = 0 ] && echo "READY" || echo "NOT READY, nothing was changed"; exit $r ;;
  install)
    [ -e "$O/config/node.env" ] && { echo "already installed: $O/config/node.env"; exit 1; }
    check || { echo "NOT READY, nothing was changed"; exit 1; }
    umask 027; mkdir -p "$O/config" "$O/app/tmp"; sed "s#__GENERATED__#$(openssl rand -hex 24)#; s#/opt/abaad-node/#$O/#g" "$O/node.env.template" > "$O/config/node.env"
    ln -sfn "$A" "$O/data/laravel-ref"
    chown -R root:"$U" "$O"; chown "$U:$U" "$O/app/tmp"; chmod 640 "$O/config/node.env"; chmod -R go-w "$O"
    if [ -z "$S" ]; then
      printf 'abi <abi/4.0>,\ninclude <tunables/global>\n# the PDF browser of Abaad only: may open its own sandbox\nprofile abaad-node-chromium %s/chromium/chrome-headless-shell flags=(unconfined) {\n  userns,\n}\n' "$O" > $AA && apparmor_parser -r $AA
      sed "s#/opt/abaad-node#$O#g" "$O/abaad-node.service" > $UNIT && systemctl daemon-reload
    fi
    echo "INSTALLED and stopped. Start it with: systemctl start abaad-node" ;;
  remove)
    if [ -z "$S" ]; then systemctl stop abaad-node 2>/dev/null; rm -f $UNIT; systemctl daemon-reload; [ -f $AA ] && { apparmor_parser -R $AA; rm -f $AA; }; fi
    [ -L "$O/data/laravel-ref" ] && rm "$O/data/laravel-ref"; rm -f "$O/config/node.env"
    echo "REMOVED. The folder $O can be deleted; nothing in $A was changed" ;;
  *) sed -n '2,4p' "$0"; exit 1 ;;
esac
