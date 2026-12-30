#!/bin/bash
# مرّةً واحدة، بيد المالك وبحساب root على الخادم. لا يغيّر النظامَ العامل ولا nginx ولا القاعدة.
#   bash setup.sh check                  قراءةٌ وحدها
#   bash setup.sh install <مفتاحٌ عامّ>   الحسابُ والمدخلُ والمفتاح
#   bash setup.sh remove                 يُغلق الباب كلَّه
set -euo pipefail
H="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; U=abaad-node-deploy; E=/usr/local/sbin/abaad-node-deploy; L=/usr/local/lib/abaad-node; S=/etc/sudoers.d/abaad-node-deploy; HOME_=/var/lib/$U
state() { for f in "$E" "$L/install.sh" "$S" "$HOME_/.ssh/authorized_keys"; do [ -e "$f" ] && echo "there   $f" || echo "absent  $f"; done; }
[ "$(id -u)" = 0 ] || { echo "root only"; exit 1; }
case "${1:-}" in
  check) state; for c in git xz sudo flock visudo; do command -v $c > /dev/null && echo "OK      $c" || echo "STOP    no $c"; done; [ -x /usr/local/sbin/abaad-backup ] && echo "OK      abaad-backup" || echo "STOP    no abaad-backup" ;;
  install)
    K="${2:-}"; [[ "$K" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9@._-]+)?$ ]] || { echo "one ssh-ed25519 public key, in quotes"; exit 1; }
    T=$(mktemp); trap 'rm -f "$T"' EXIT; echo "$U ALL=(root) NOPASSWD: $E" > "$T"; visudo -cqf "$T"
    id "$U" > /dev/null 2>&1 || useradd --system --home-dir "$HOME_" --shell /bin/sh "$U"
    install -d -o root -g root -m 755 "$HOME_" "$HOME_/.ssh" "$L"; install -o root -g root -m 755 "$H/entry.sh" "$E"; install -o root -g root -m 644 "$H/../server/next/install.sh" "$L/install.sh"
    install -o root -g root -m 440 "$T" "$S"; printf 'restrict,command="exec sudo -n %s \\"$SSH_ORIGINAL_COMMAND\\"" %s\n' "$E" "$K" > "$HOME_/.ssh/authorized_keys"; chmod 644 "$HOME_/.ssh/authorized_keys"
    state; echo "DOOR-OK. Closed again by: bash setup.sh remove" ;;
  remove) rm -f "$HOME_/.ssh/authorized_keys" "$S" "$E"; state; echo "DOOR-CLOSED. What is installed keeps serving" ;;
  *) sed -n '3,5p' "$0"; exit 1 ;;
esac
