#!/bin/bash
# أدواتُ الخادم وحدها (التركيب والنسخ الاحتياطيّ)، بيد المالك. لا يركّب حزمةً، ولا يمسّ النظامَ العامل ولا PHP ولا القاعدة.
#   bash server-tools.sh go <الالتزام>     يجلب الملفّات من ذلك الالتزام ويطابق بصماتها، ويحفظ القديمة، ويضع الجديدة، ثمّ يجرّبها: ذاكرةٌ ونسخةٌ وقراءات
#   bash server-tools.sh undo              الأدواتُ كما كانت قبل آخر go
set -uo pipefail
RAW="${RAW:-https://raw.githubusercontent.com/abaadapp/abaad.saas}"; SB="${SBIN:-/usr/local/sbin}"; LB="${LIB:-/usr/local/lib/abaad-node}"; B="${KEEP:-/root/abaad-tools-before}"; X="${LOCK:-/run/abaad-node-install.lock}"
stop() { echo "STOP  $*"; exit 1; }
[ "$(id -u)" = 0 ] || stop "root only"
sums() { sed -n '/^# SUMS$/,$s/^# \([0-9a-f]\{64\}  .*\)$/\1/p' "$0"; }
put() { # تحت القفل: لا تركيبَ ولا نسخَ ولا استعادةَ في هذه اللحظة
  local k="$B/$C.tgz"; install -d -m 700 "$B"
  # إعادةُ الأمر نفسِه لا تمحو ما حُفظ في المرّة الأولى
  if [ -s "$k" ]; then echo "the tools before this command are kept from the first time: $k"; else tar -C / -czf "$k.new" "${SB#/}/abaad-backup" "${SB#/}/abaad-backup.sh" "${SB#/}/abaad-node-deploy" "${LB#/}" && tar -tzf "$k.new" > /dev/null && mv "$k.new" "$k" && echo "the tools of today are kept: $k" || return 1; fi
  bash "$W/node-migration/deploy/github/setup.sh" update || return 1
  for f in abaad-backup.sh abaad-backup; do install -m 755 -o root -g root "$W/ops/backup/$f" "$SB/$f" || return 1; done; }
case "${1:-}" in
  go)
    [[ "${2:-}" =~ ^[0-9a-f]{40}$ ]] || stop "which commit?"; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; n=0
    while read -r _ f; do mkdir -p "$W/${f%/*}"; curl -fsSL --retry 3 -m 60 "$RAW/$2/$f" -o "$W/$f" || stop "it could not be fetched: $f"; n=$((n + 1)); done < <(sums)
    [ $n -ge 10 ] && (cd "$W" && sums | sha256sum -c --quiet) || stop "the files are not the ones that were tested. Nothing was changed"
    bash -n "$W/ops/backup/abaad-backup" && bash -n "$W/ops/backup/abaad-backup.sh" || stop "a file is broken. Nothing was changed"
    fp() { grep -m1 '^EXPECT_FP=' "$1" | grep -oE '([0-9A-F]{2}:){31}[0-9A-F]{2}'; }; [ -n "$(fp "$SB/abaad-backup.sh")" ] && [ "$(fp "$SB/abaad-backup.sh")" = "$(fp "$W/ops/backup/abaad-backup.sh")" ] || stop "the owner's key on this server is not the one in the new file. Nothing was changed"
    [ ! -s "${BACKUP_STATE:-/var/lib/abaad-backup}/restore.state" ] || stop "a restore is not finished. Nothing was changed"
    echo "FILES-OK ($n files)"; C="$2"; export W SB LB B C; export -f put
    flock -n -o -E 99 "$X" bash -c put; r=$?; [ $r != 99 ] || stop "an install, a backup or a restore is running. Nothing was changed: run it again in a few minutes"; [ $r = 0 ] || stop "it was cut in the middle: bash $0 undo"
    echo "── the memory"; bash "$LB/install.sh" room || stop "look at the lines above: bash $0 undo"
    echo "── a backup by the new tool, opened again"; "$SB/abaad-backup" create | grep -E '^OK|FAIL' && "$SB/abaad-backup" verify latest --decrypt | grep -E 'OK|FAIL' || stop "the backup: bash $0 undo"
    echo "── the readings"; "$SB/abaad-node-deploy" readings || stop "look at the lines above"
    echo "TOOLS-OK. No update was installed. The tools as they were: bash $0 undo" ;;
  undo) k=$(ls -t "$B"/*.tgz 2> /dev/null | head -1); [ -s "$k" ] || stop "nothing is kept"; flock -n -o -E 99 "$X" tar -C / -xzf "$k" || stop "not put back (is something running?)"; mv "$k" "$k.put-back"; echo "TOOLS-BACK" ;;
  *) sed -n '3,4p' "$0"; exit 1 ;;
esac
exit
# بصماتُ الملفّات في هذا الالتزام نفسِه (يفحصها test.sh):
# SUMS
# 0c1a5ff8f877ead4cffb3a55c67ab3f2579f3e88964d12cacd684f549234da82  node-migration/deploy/github/setup.sh
# cde1c94a92c29977c9a007b16596f49dbaa68d09387586e920d1e67327874ad2  node-migration/deploy/github/entry.sh
# 8439d81ee3a3bac17b434173dc8527b862e5820e55b27296b748bb8c523b7626  node-migration/deploy/github/readings.sh
# 983e4fddb3787d4643555a32f2fd10d4ad88a389a50e568a71519551d4c43996  node-migration/deploy/server/next/install.sh
# ce55eab247c6f8c3ad0b0258343976dc156bf3e871b540323a7b71f1c1fa8b64  node-migration/deploy/live/live.sh
# a81b75410388e2b53bef0dd7423c1d545b0789e315725be56ab7791c12a697fb  node-migration/deploy/live/web.sh
# 433773716882056b8fa0d1cf352195d3c38d3ecf93eff27b666a9b7e142e3d88  node-migration/deploy/live/worker.sh
# df68329868b25f4f5d90db222b75b3e524c78997d195d5135a7e39aee0ab39ec  node-migration/deploy/live/units/abaad-watch.service
# 532abe43b1667400c09a0ba1f397b88e3b8a56f5f7eab45487714b849a71fd39  node-migration/deploy/live/units/abaad-web-rescue@.service
# fd66bad357538530e6449acddddda9dd33d558851c6fb06f0e10214381f0a96b  node-migration/deploy/live/units/abaad-web@.service
# 50fafa26872ab7e72df22dc30a9a462f3a74f0fb2b4f474590a2a7b818a72ad8  node-migration/deploy/live/units/abaad-worker.service
# 7ed8a49c68b4c05ff7ce98e9284667ba609c7f2a6310fb1189539bc582834d88  node-migration/deploy/live/nginx/abaad-live-proxy.conf
# 6f974e0a0884a09446fcb9a6e9153294ebeb708c27327643c9e235e9891291c5  node-migration/deploy/platform-manager/up.sql
# 32c72e3f5330547f1c8cade2883b33f652dbae6f9009143ad7a5743892f960b4  node-migration/deploy/platform-manager/done.sql
# 1757b7ee5d668e3c4a8d57e99ff37601c40e0f1a346f644533a186a44ebfdcf3  ops/backup/abaad-backup
# 13fe11ad606eff6802f035bf2db14ffa5c666c7baceb5a361277be4dabbf55f3  ops/backup/abaad-backup.sh
