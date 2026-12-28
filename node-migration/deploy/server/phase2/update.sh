#!/bin/bash
# من الحزمة 8590d2d4e إلى التي تحصر الكتابةَ في متجرٍ واحد: ملفّاتٌ قليلةٌ تُبدَّل في نسخةٍ بجانب الحاليّة، وتُطابَق بصمةُ الحزمة كلِّها، ثمّ يُبدَّل المجلّد. الظلُّ يبقى ظلًّا، ولا يُمسّ Laravel ولا nginx ولا القاعدة.
#   bash update.sh          bash update.sh back   الرجوعُ إلى السابقة
set -uo pipefail
P="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="${ABAAD_OPT:-/opt}"; O="$R/abaad-node"; N="$R/abaad-node.next"; K="$R/abaad-node.8590"; X="$R/abaad-node.bad-$(date +%s)"; U="${ABAAD_USER:-www-data}"; URL="http://127.0.0.1:${PORT:-3333}"
OFF="${UNIT_STOP:-systemctl stop abaad-node}"; ON="${UNIT_START:-systemctl start abaad-node}"; FROM=8590d2d4e6f22a59404be1568c9b065139051bd3; TO=$(cat "$P/files/SOURCE_COMMIT")
stop() { echo "STOP  $1. Nothing changed for anyone"; exit 1; }
up() { for _ in $(seq 60); do [ "$(curl -s --noproxy '*' -o /dev/null -m 10 -w '%{http_code}' "$URL/login")" = 200 ] && return 0; sleep 1; done; return 1; }
swap() { $OFF; sleep 2; mv "$O" "$2" && mv "$1" "$O" && $ON && up; }
grep -q '^ABAAD_NODE_READ_ONLY=1' "$O/config/node.env" || stop "Node is not the read-only shadow now"
if [ "${1:-}" = back ]; then [ -d "$K" ] || stop "no $K"; swap "$K" "$X" && echo "BACK-OK $(cat "$O/SOURCE_COMMIT")" || echo "STOP  Node does not answer"; exit; fi
[ "$(cat "$O/SOURCE_COMMIT")" = "$FROM" ] || stop "the installed package is $(cat "$O/SOURCE_COMMIT")"
[ ! -e "$N" ] && [ ! -e "$K" ] || stop "$N or $K is there already"
[ "$(df -m --output=avail "$R" | tail -1 | tr -d ' ')" -ge 2500 ] || stop "less than 2500 MB free"
nice -n 19 cp -a "$O" "$N" || { rm -rf "$N"; stop "the copy failed"; }
cp -R "$P/files/." "$N/"
awk 'NR==FNR{n[$2]=1;next} !($2 in n)' "$P/new.sums" "$O/SHA256SUMS" > "$N/SHA256SUMS" && cat "$P/new.sums" >> "$N/SHA256SUMS"
[ "$(LC_ALL=C sort "$N/SHA256SUMS" | sha256sum | cut -c1-64)" = "$(cat "$P/all.sum")" ] && (cd "$N" && nice -n 19 sha256sum -c --quiet SHA256SUMS) || { rm -rf "$N"; stop "the files do not match"; }
echo "FILES-OK"; chown -R root:"$U" "$N"; chown "$U:$U" "$N/app/tmp"; chmod -R go-w "$N"; (cd "$P/files" && find . -type f) | while read -r f; do chmod 644 "$N/$f"; done
[ "$(cat "$N/SOURCE_COMMIT")" = "$TO" ] || { rm -rf "$N"; stop "not the package meant"; }
if swap "$N" "$K"; then echo "UPDATED-OK $TO"; else echo "Node did not answer: back to the one before"; $OFF; mv "$O" "$X"; mv "$K" "$O"; $ON; up && echo "BACK-OK"; exit 1; fi
