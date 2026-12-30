#!/bin/bash
# مرّةً واحدة، بيد المالك وبحساب root على الخادم. لا يغيّر النظامَ العامل ولا nginx ولا القاعدة.
#   bash setup.sh check                  قراءةٌ وحدها
#   bash setup.sh install <مفتاحٌ عامّ>   الحسابُ والمدخلُ والمفتاح
#   bash setup.sh update                 البابُ وأداتاه من جديد، والمفتاحُ والحسابُ كما هما
#   bash setup.sh remove                 يُغلق الباب كلَّه
set -euo pipefail
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; U=abaad-node-deploy; E=/usr/local/sbin/abaad-node-deploy; L=/usr/local/lib/abaad-node; S=/etc/sudoers.d/abaad-node-deploy; HOME_=/var/lib/$U
files() { install -d -o root -g root -m 755 "$L"; install -o root -g root -m 755 "$H/entry.sh" "$E"; install -o root -g root -m 644 "$H/../server/next/install.sh" "$L/install.sh"; install -o root -g root -m 644 "$H/readings.sh" "$L/readings.sh"; }
state() { for f in "$E" "$L/install.sh" "$L/readings.sh" "$S" "$HOME_/.ssh/authorized_keys"; do [ -e "$f" ] && echo "there   $f" || echo "absent  $f"; done; }
[ "$(id -u)" = 0 ] || { echo "root only"; exit 1; }
case "${1:-}" in
  check) state; for c in git xz sudo flock visudo; do command -v $c > /dev/null && echo "OK      $c" || echo "STOP    no $c"; done; [ -x /usr/local/sbin/abaad-backup ] && echo "OK      abaad-backup" || echo "STOP    no abaad-backup" ;;
  install)
    K="${2:-}"; [[ "$K" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9@._-]+)?$ ]] || { echo "one ssh-ed25519 public key, in quotes"; exit 1; }
    T=$(mktemp); trap 'rm -f "$T"' EXIT; echo "$U ALL=(root) NOPASSWD: $E" > "$T"; visudo -cqf "$T"
    id "$U" > /dev/null 2>&1 || useradd --system --home-dir "$HOME_" --shell /bin/sh "$U"
    install -d -o root -g root -m 755 "$HOME_" "$HOME_/.ssh"; files
    install -o root -g root -m 440 "$T" "$S"; printf 'restrict,command="exec sudo -n %s \\"$SSH_ORIGINAL_COMMAND\\"" %s\n' "$E" "$K" > "$HOME_/.ssh/authorized_keys"; chmod 644 "$HOME_/.ssh/authorized_keys"
    state; echo "DOOR-OK. Closed again by: bash setup.sh remove" ;;
  update) [ -f "$E" ] && [ -f "$S" ] && [ -f "$HOME_/.ssh/authorized_keys" ] || { echo "the door is not on this server: nothing to update"; exit 1; }
    for f in entry.sh readings.sh ../server/next/install.sh; do bash -n "$H/$f" || exit 1; done; files; state; echo "DOOR-UPDATED. The key and the account are as they were" ;;
  remove) rm -f "$HOME_/.ssh/authorized_keys" "$S" "$E"; state; echo "DOOR-CLOSED. What is installed keeps serving" ;;
  *) sed -n '3,6p' "$0"; exit 1 ;;
esac
