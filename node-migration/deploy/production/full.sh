#!/bin/bash
#   bash full.sh check     قراءةٌ وحدها: هل كلُّ شيءٍ جاهزٌ للتحويل الكامل؟
#   bash full.sh go        التحويلُ الكامل: الشاشاتُ ثمّ المهامُّ والأتمتة. أيُّ خطوةٍ تفشل تعيد كلَّ شيءٍ إلى Laravel وحدها
#   bash full.sh back      الرجوعُ الكامل: الشاشاتُ أوّلًا (ثوانٍ) ثمّ المهامّ. لا يُفقد شيء: القاعدةُ واحدة
#   bash full.sh show      من يخدم ماذا الآن، وهل لكلّ عملٍ صاحبٌ واحد
#   bash full.sh background-back     المهامُّ وحدها إلى Laravel (وهو ما يفعله systemd إن سقط عاملُ Node خمسًا)
# لكلّ مهمّةٍ صاحبٌ واحد: عاملٌ واحدٌ للطابور في كلّ لحظة (يُوقف الأوّلُ وينتهي ثمّ يبدأ الثاني)، والموعدُ المجدولُ يُطالَب به مرّةً في cache_locks من أيّ الطرفين
set -uo pipefail
O="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; A="${ABAAD_DIR:-/var/www/abaad}"; U="${ABAAD_USER:-www-data}"; UD="${UNIT_DIR:-/etc/systemd/system}"; K="${BACKUP_DIR:-/root}"; SC="${SYSTEMCTL:-systemctl}"; URL="http://127.0.0.1:${PORT:-3333}"
BG=abaad-node-background.service; Q=abaad-queue.service; MARK="$O/config/background.env"; HOLD="$UD/$Q.d/node-owns-the-queue.conf"; ENVF="$(readlink -f "$A/.env")"; PHP="${PHP_BIN:-/usr/bin/php}"; LOGF="${FULL_LOG:-/var/log/abaad-node-full.log}"
# ما يبقى عند Laravel عمدًا: عملُ خادمٍ أو محوٌ لا رجعةَ فيه. يشغّله cron كما هو اليوم، ولا يمسّه Node
KEEP='backup:run|purge:check|trash:purge|pos:printing-watch|images:optimize'
say() { echo "$*"; echo "$(date -u '+%F %T') $*" >> "$LOGF" 2>/dev/null; }
as() { if [ "$(id -u)" = 0 ]; then runuser -u "$U" -- "$@"; else "$@"; fi; }
art() { (cd "$A" && as "$PHP" artisan "$@"); }
ask() { as "$PHP" "$O/tools/laravel.php" "$A" "$1" 2>/dev/null; }
code() { curl -s --noproxy '*' -o /dev/null -m 20 -w '%{http_code}' "$1"; }
val() { grep -E "^$1=" "$ENVF" | tail -1 | cut -d= -f2- | sed -E 's/[[:space:]]+#.*$//; s/^"(.*)"$/\1/'; }
web() { bash "$O/nginx/switch.sh" show | sed 's/^serving: //'; }
mode() { bash "$O/phase.sh" show | sed -E 's/^Node is set to: ([^,]*),.*/\1/'; }
active() { $SC is-active --quiet "$1"; }
count() { grep -c . || true; }
list() { ask schedule | grep -vE "^($KEEP)( |\$)" | paste -sd, -; }
# يكتب في الملفّ نفسِه (صاحبُه وصلاحيّتُه كما هما). سطرٌ واحدٌ يُزاد أو يُنقص، ولا غيرُه
setlist() {
  local T r=1; T=$(mktemp) || return 1; chmod 600 "$T"; grep -v '^SCHEDULE_OWNED_BY_NODE=' "$ENVF" > "$T"
  if [ -s "$T" ] && [ "$(wc -l < "$T")" -ge "$(( $(wc -l < "$ENVF") - 1 ))" ]; then [ -n "$(tail -c1 "$T")" ] && echo >> "$T"; [ -z "$1" ] || printf 'SCHEDULE_OWNED_BY_NODE="%s"\n' "$1" >> "$T"; cat "$T" > "$ENVF" && r=0; fi
  rm -f "$T"; return $r; }
bad=0; ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }
check() {
  local W M n j c L; W=$(web)
  [ "$(mode)" = shadow ] && [ "$W" != node ] && [ "$W" != try ]; ck $? "Node is the read-only shadow and nobody is on it ($(mode), $W)"
  [ "$(code "$URL/login")" = 200 ]; ck $? "Node answers"
  active "$Q" && ! active "$BG"; ck $? "Laravel's worker runs, Node's does not"
  [ -z "$(val SCHEDULE_OWNED_BY_NODE)" ] && [ -z "$(ask owned)" ]; ck $? "every scheduled task is Laravel's now"
  [ "$(val CACHE_STORE)" = database ]; ck $? "both share one place for locks (CACHE_STORE=database)"
  case "$(val SESSION_MERGE)" in true|1) false;; *) true;; esac; ck $? "SESSION_MERGE is off"
  [ ! -e "$A/.deploy-hold" ]; ck $? "no deploy is running"
  M=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); [ "$M" -ge "${NEED_MB:-350}" ]; ck $? "memory available: $M MB (${NEED_MB:-350} needed)"
  n=$(find "${BACKUPS:-/var/backups/abaad}" -name 'abaad-*.dump.cms' -mmin -120 2>/dev/null | count); [ "$n" -gt 0 ]; ck $? "a backup of the last two hours (abaad-backup create)"
  j=$(ask jobs); [ "${j%% *}" = 0 ]; ck $? "no long job is in the middle of its work (over a minute, all: ${j:-?})"
  L=$(list); [ "$(echo "$L" | tr ',' '\n' | count)" -ge 20 ]; ck $? "the schedule was read: $(echo "$L" | tr ',' '\n' | count) tasks go to Node, $(ask schedule | grep -cE "^($KEEP)( |\$)") stay with Laravel"
  c="${CRON_LINES:-$(cat /var/spool/cron/crontabs/* /etc/cron.d/* /etc/crontab 2>/dev/null | grep 'schedule:run' | grep -vc '^[[:space:]]*#')}"; [ "$c" = 1 ]; ck $? "one cron line for Laravel's schedule (found $c)"
  return $bad
}
units() {
  local f; for f in "$BG" abaad-node-background-return.service; do sed "s#/opt/abaad-node#$O#g; s#/var/www/abaad#$A#g" "$O/$f" > "$UD/$f"; done
  # ما دام Node يملك المهامّ لا يبدأ عاملُ Laravel ولو طلبه نشرٌ أو إعادةُ تشغيل الخادم
  mkdir -p "$UD/$Q.d"; printf '[Unit]\nConditionPathExists=!%s\n' "$MARK" > "$HOLD"; $SC daemon-reload; }
bglog() { if [ -n "${BG_LOG:-}" ]; then tail -n "+$((LINES0+1))" "$BG_LOG" 2>/dev/null; else journalctl -u "$BG" --since "$1" --no-pager -o cat 2>/dev/null; fi; }
LINES0=0
# يُقرأ السجلُّ كلُّه ثمّ يُعدّ: «grep -q» يترك السجلَّ الطويل في وسطه، ومع pipefail يُقرأ ذلك فشلًا (كشفه التمرين)
saw() { [ "$(bglog "$1" | grep -c "$2")" -gt 0 ]; }
bg_go() {
  local L D S _; L=$(list); [ -n "$L" ] || { say "the schedule could not be read"; return 1; }
  cp -p "$ENVF" "$K/abaad-env-before-node-$(date +%Y%m%d-%H%M%S)" && setlist "$L" || { say "the settings file could not be written"; return 1; }
  say "Laravel's worker: finishing what it has"; $SC stop "$Q"; ! active "$Q" || { say "Laravel's worker did not stop"; return 1; }
  D=$(val DB_DATABASE); (umask 027; printf 'ABAAD_NODE_PRODUCTION=%s\nABAAD_NODE_DATABASE=%s\nABAAD_NODE_SCHEDULER=on\nABAAD_NODE_WORKER=alone\n' "$D" "$D" > "$MARK"); chown root:"$U" "$MARK" 2>/dev/null; units
  S=$(date '+%F %T'); [ -n "${BG_LOG:-}" ] && LINES0=$(wc -l < "$BG_LOG"); $SC enable --quiet "$BG" 2>/dev/null; $SC reset-failed "$BG" 2>/dev/null; $SC start "$BG" || return 1
  for _ in $(seq 90); do saw "$S" '"scheduler started"' && break; active "$BG" || break; sleep 1; done
  saw "$S" '"worker started"' && saw "$S" '"scheduler started"' && active "$BG" || { say "Node's worker did not start"; bglog "$S" | tail -5; return 1; }
  # حتّى هنا يملك الطرفان المواعيدَ معًا ويمنع التكرارَ صفُّ المطالبة؛ ومن هنا يتركها Laravel. فلا دقيقةَ بلا صاحب
  art config:cache --quiet && [ "$(ask owned)" = "$L" ] || { say "Laravel did not leave the schedule"; return 1; }
  say "BACKGROUND: Node owns the queue and $(echo "$L" | tr ',' '\n' | count) scheduled tasks"
}
bg_back() {
  local r=0 was=0
  setlist "" && art config:cache --quiet && [ -z "$(ask owned)" ] && say "every scheduled task is Laravel's again" || { say "WARNING: Laravel did not take the schedule back: look at $ENVF"; r=1; }
  active "$BG" && was=1; $SC stop "$BG"; $SC disable --quiet "$BG" 2>/dev/null; ! active "$BG" || { say "Node's worker has not ended: Laravel's is not started"; return 1; }
  # مات ولم يُوقَف: قفلُ التداخل الذي كان في يده يُسكت الأمرَ إلى 24 ساعة. ولا أمرَ لـNode يجري الآن
  [ $was = 1 ] || { say "locks left by Node: $(ask stale)"; art schedule:clear-cache > /dev/null 2>&1; }
  rm -f "${MARK:?}" "${HOLD:?}"; $SC daemon-reload; $SC reset-failed "$Q" 2>/dev/null; $SC start "$Q"; sleep 2
  active "$Q" && say "BACKGROUND: Laravel owns the queue and the schedule" || { say "WARNING: Laravel's worker did not start: systemctl start $Q"; r=1; }; return $r
}
back() { local r; say "BACK: screens first"; bash "$O/nginx/switch.sh" laravel 2>&1 | tail -1; bg_back; r=$?; [ "$(mode)" = shadow ] || bash "$O/phase.sh" shadow; show; return $r; }
show() {
  local a=0 b=0 N T; active "$Q" && a=1; active "$BG" && b=1; N=$(ask owned | tr ',' '\n' | count); T=$(ask schedule | count)
  echo "screens:   $(web)   (Node: $(mode))"; echo "queue:     $([ $a = 1 ] && echo -n Laravel)$([ $b = 1 ] && echo -n Node)   ($((a+b)) worker, must be 1)"; echo "schedule:  $N of $T tasks with Node, $((T-N)) with Laravel"
  if [ $((a+b)) = 1 ] && { { [ "$N" = 0 ] && [ $b = 0 ]; } || { [ "$N" -gt 0 ] && [ $b = 1 ]; }; }; then echo "ONE OWNER FOR EACH: yes"; else echo "ONE OWNER FOR EACH: NO"; fi
}
[ -f "$O/config/node.env" ] || { echo "not installed"; exit 1; }
case "${1:-}" in
  check) check; r=$?; [ $r = 0 ] && echo "READY" || echo "NOT READY, nothing was changed"; exit $r ;;
  go)
    check || { echo "NOT READY, nothing was changed"; exit 1; }
    say "GO"; bash "$O/phase.sh" serve all || { say "Node could not be opened. Everyone is on Laravel"; exit 1; }
    if [ "$(web)" = "not prepared" ]; then bash "$O/nginx/switch.sh" prepare 2>&1 | tail -1; else bash "$O/nginx/switch.sh" refresh 2>&1 | tail -1 | tee /tmp/abaad-refresh; grep -q REFRESHED /tmp/abaad-refresh || { say "nginx's files could not be renewed. Everyone is on Laravel"; bash "$O/phase.sh" shadow; exit 1; }; fi
    bash "$O/nginx/switch.sh" node 2>&1 | tail -1; [ "$(web)" = node ] || { say "nginx was not switched. Everyone is on Laravel"; bash "$O/phase.sh" shadow; exit 1; }
    bg_go || { say "FAILED: everything goes back"; back; exit 1; }
    show; say "FULL: Node serves everything. The way back: bash $O/full.sh back" ;;
  back) back ;;
  background-back) bg_back ;;
  show) show ;;
  *) sed -n '2,6p' "$0"; exit 1 ;;
esac
