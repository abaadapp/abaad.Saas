#!/bin/bash
# عمّالُ PHP يقومون عند الطلب وينامون بعد 30 ثانية، ما دام Node يخدم وLaravel طريقَ الرجوع. بيد المالك، ولا يمسّ Node ولا القاعدة ولا nginx.
#   bash php-idle.sh check | go | back        سقفُ العمّال (pm.max_children) كما هو، فلا يقلّ ما يحتمله Laravel حين يخدم
set -uo pipefail
K="${KEEP:-/root/abaad-php-pool.before}"; RELOAD="${RELOAD_CMD:-}"
stop() { echo "STOP  $*"; exit 1; }
M=$(pgrep -o -f 'php-fpm: master process' ) || stop "no PHP is running"; [ "$(pgrep -f 'php-fpm: master process' | wc -l)" = 1 ] || stop "more than one PHP is running: $(pgrep -af 'php-fpm: master process' | tr '\n' ' ')"
MAIN=$(tr '\0' ' ' < /proc/$M/cmdline | sed -n 's/.*(\(.*\)).*/\1/p'); BIN=$(readlink /proc/$M/exe); [ -f "$MAIN" ] && [ -x "$BIN" ] || stop "its settings were not found"
C=$(grep -lE '^\s*\[www\]' "$MAIN" "$(dirname "$MAIN")"/pool.d/*.conf 2> /dev/null); [ "$(grep -c . <<< "$C")" = 1 ] || stop "one pool named www was expected"
[ -n "$RELOAD" ] || { U=$(ps -o unit= -p "$M" | tr -d ' '); [[ "$U" == php*-fpm.service ]] || stop "its service was not found ($U)"; RELOAD="systemctl reload $U"; }
mem() { awk '/MemAvailable/{printf "%d MB available", $2/1024}' /proc/meminfo; local p s=0 n=0; for p in $(pgrep -P "$M"); do s=$((s + $(awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2> /dev/null || echo 0))); n=$((n + 1)); done; echo ", $n PHP workers hold $((s / 1024)) MB"; }
mode() { sed -nE 's/^\s*pm\s*=\s*(\w+).*/\1/p' "$C" | tail -1; }
sound() { local said; said=$("$BIN" -t -y "$MAIN" 2>&1) || { echo "$said" | tail -2; return 1; }; }
load() { $RELOAD && sleep 2 && [ -n "$(pgrep -f 'php-fpm: master process')" ]; }
case "${1:-}" in
  check) echo "$C: pm = $(mode), $(sed -nE 's/^\s*(pm\.max_children\s*=.*)/\1/p' "$C")"; mem ;;
  go)
    [ "$(mode)" = dynamic ] || stop "it is '$(mode)', not dynamic: nothing was changed"
    echo "before: $(mem)"; cp -p "$C" "$K" || stop "no copy could be kept"
    sed -i -E 's/^\s*pm\s*=\s*dynamic.*/pm = ondemand/; /^\s*pm\.process_idle_timeout\s*=/d' "$C" && sed -i '/^pm = ondemand$/a pm.process_idle_timeout = 30s' "$C"
    # ما لم يقبله PHP لا يُحمَّل: يبقى العاملُ كما هو ولا يُمسّ
    sound || { cp -p "$K" "$C"; rm -f "$K"; stop "PHP does not accept it: nothing was loaded, the file is as it was"; }
    load || { cp -p "$K" "$C"; $RELOAD; stop "PHP did not come back with it: its old settings were loaded again. Look at it now"; }
    sleep "${SETTLE:-35}"; echo "after:  $(mem)"; echo "PHP-ON-DEMAND. The way back: bash $0 back" ;;
  back) [ -f "$K" ] || stop "nothing to bring back"; cp -p "$K" "$C" && sound && load || stop "PHP did not take it: look at $C"; rm -f "$K"; echo "PHP-AS-BEFORE: pm = $(mode). $(mem)" ;;
  *) sed -n '3p' "$0"; exit 1 ;;
esac
