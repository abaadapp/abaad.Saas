#!/bin/bash
# أبعاد على Node وحده: تركيبٌ ورجوعٌ وإقلاعٌ وحراسة، بلا PHP ولا Laravel في أيّ خطوة. ملكُ root في /usr/local/lib/abaad-node.
#   bash live.sh show               ما يعمل الآن، وهل لكلّ عملٍ صاحبٌ واحد
#   bash live.sh check <حزمة>       قراءةٌ وحدها: هل كلُّ شيءٍ جاهزٌ لتركيبها؟
#   bash live.sh go <حزمة>          التركيب، والمتاجرُ تعمل طوالَه: الجديدةُ تقوم على المنفذ الثاني، ثمّ ينتقل إليها nginx، ثمّ تُوقف القديمة
#   bash live.sh back               الرجوعُ إلى الحزمة السابقة، بالطريقة نفسها
#   bash live.sh pause | resume     إيقافُ أبعاد كلِّه (صفحةُ صيانة) قبل استعادة القاعدة، والعودةُ منه
#   bash live.sh cutover-check | cutover | uncut     مرّةً واحدة: من الطريقة القديمة (full.sh) إلى هذه، والرجوعُ منها
# ما فشل قبل انتقال nginx لم يبلغ أحدًا. والعاملُ واحدٌ في كلّ لحظة: يُوقف القديمُ ثمّ يبدأ الجديد، وما حلّ بينهما يُستدرك (ABAAD_NODE_CATCH_UP).
set -uo pipefail
umask 022
H="${ABAAD_HOME:-/opt/abaad}"; REL="$H/releases"; L=/usr/local/lib/abaad-node; NG=/etc/nginx; D=$NG/abaad; UP=$NG/conf.d/abaad-node-upstream.conf; A="${ABAAD_DIR:-/var/www/abaad}"; U=www-data; HOST="${APP_HOST:-app.abaadapp.om}"
OLD=/opt/abaad-node; LOCK=/run/abaad-live.lock; LOGF=/var/log/abaad-live.log; MEM="${MEMINFO:-/proc/meminfo}"; AVG="${LOADAVG:-/proc/loadavg}"; ME="$(readlink -f "${BASH_SOURCE[0]}")"
# الحدودُ كما كانت: 250MB قبل التركيب (install.sh)، و60MB وحملُ 6 للحارس (guard.sh). لا تُخفَّض
NEED_MB=250; STOP_MB=60; STOP_LOAD=6; WORKER_MB=130
say() { echo "$*"; echo "$(date -u '+%F %T') $*" >> "$LOGF" 2> /dev/null; }
id_of() { head -c 12 "$1/SOURCE_COMMIT" 2> /dev/null; }
now_id() { [ -L "$H/current" ] && basename "$(readlink "$H/current")"; }
prev_id() { [ -L "$H/previous" ] && basename "$(readlink "$H/previous")"; }
port() { sed -nE 's/^upstream abaad_node \{ server 127\.0\.0\.1:([0-9]+).*/\1/p' "$UP" 2> /dev/null; }
other() { [ "$1" = 3333 ] && echo 3334 || echo 3333; }
link() { ln -sfn "$1" "$2.new" && mv -T "$2.new" "$2"; }   # نقلةٌ واحدة: لا لحظةَ بلا رابط
active() { systemctl is-active --quiet "$1"; }
avail() { awk '/^MemAvailable/{print int($2/1024)}' "$MEM"; }
direct() { curl -s --noproxy '*' -o /dev/null -m "${3:-20}" -H "Host: $HOST" -H 'X-Forwarded-Proto: https' -w '%{http_code}' "http://127.0.0.1:$1$2"; }
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
works() { [ "$(site /health)" = 200 ] && [ "$(site /login)" = 200 ] && [ "$(site /admin/orders)" = 302 ]; }
healthy() { local i; for i in $(seq 90); do [ "$(direct "$1" /health)" = 200 ] && [ "$(direct "$1" /login)" = 200 ] && [ "$(direct "$1" /admin/orders)" = 302 ] && return 0; [ "$(systemctl is-failed "abaad-web@$1")" = failed ] && return 1; sleep 1; done; return 1; }
su_psql() { (cd / && runuser -u postgres -- psql -X -d "${DB_NAME:-abaad}" "$@"); }
reload_nginx() { nginx -t -q 2>> "$LOGF" && systemctl reload nginx; }
# drop <نسخة>: مجلّدُ نسخةٍ واحدةٍ في releases، ولا شيءَ سواه
drop() { [[ "$1" =~ ^([0-9a-f]{12}|\.stage)$ ]] && [ -d "$REL/$1" ] && [ ! -L "$REL/$1" ] || return 0; rm -rf "${REL:?}/${1:?}"; }

# ── العامل ──
# لا يُقطع عملٌ في وسطه: يُنتظر ثلاثَ دقائق، فإن طال أُعيد ولم يُركَّب شيء
worker_off() {
  local i; systemctl stop --no-block abaad-worker; for i in $(seq "${1:-180}"); do case "$(systemctl is-active abaad-worker)" in inactive | failed) return 0 ;; esac; sleep 1; done
  say "STOP  the worker is in the middle of a long job. Nothing was changed; it goes on"; systemctl start --no-block abaad-worker; return 1; }
worker_on() {
  local i n; systemctl reset-failed abaad-worker 2> /dev/null; systemctl start abaad-worker || return 1
  for i in $(seq 90); do n=$(journalctl -o cat --no-pager "_SYSTEMD_INVOCATION_ID=$(systemctl show -p InvocationID --value abaad-worker)" 2> /dev/null | grep -cE '"event":"(worker|scheduler) started"'); [ "$n" -ge 2 ] && return 0; sleep 1; done
  say "the worker did not start: $(journalctl -u abaad-worker -n 3 -o cat --no-pager | tr '\n' ' ' | cut -c1-300)"; return 1; }

# ── انتقالُ nginx ──
flip() {
  local was; was=$(cat "$UP"); printf '# يكتبه live.sh وحده\nupstream abaad_node { server 127.0.0.1:%s max_fails=0; }\n' "$1" > "$UP.new" && mv "$UP.new" "$UP"
  if reload_nginx && sleep 1 && works; then return 0; fi
  printf '%s\n' "$was" > "$UP"; reload_nginx; say "nginx went back to where it was"; return 1; }
# الطلباتُ التي بدأت عند القديمة تكتمل عندها
drain() { local i c=0; for i in $(seq 130); do if [ -z "$(ss -Htn state established "( sport = :$1 )")" ]; then c=$((c + 1)); [ $c -ge 2 ] && return 0; else c=0; fi; sleep 1; done; }
web_off() { systemctl disable --quiet "abaad-web@$1" 2> /dev/null; systemctl stop "abaad-web@$1"; systemctl reset-failed "abaad-web@$1" 2> /dev/null; rm -f "${H:?}/slots/${1:?}"; }
web_on() { link "../releases/$2" "$H/slots/$1"; systemctl reset-failed "abaad-web@$1" 2> /dev/null; systemctl start "abaad-web@$1" && healthy "$1"; }
# ملفّاتُ الشاشات في مجلّدٍ واحدٍ يجمع كلَّ النسخ: شاشةٌ فُتحت قبل التركيب تكمل ملفّاتِها
assets() { mkdir -p "$H/web/assets"; cp -R --update=none "$REL/$1/app/public/assets/." "$H/web/assets/" 2> /dev/null; [ -z "$(comm -23 <(cd "$REL/$1/app/public/assets" && find . -type f | sort) <(cd "$H/web/assets" && find . -type f | sort))" ]; }

# change <الداخلة>: من هنا يتبدّل ما يعمل. وأيُّ فشلٍ يعيد ما كان
change() {
  local in=$1 out p n before; out=$(now_id); p=$(port); n=$(other "$p"); before=$(prev_id); say "CHANGE $out -> $in   (port $p -> $n). Everyone keeps working"
  assets "$in" || { say "STOP  the files of the screens were not all copied. Nothing was changed"; return 1; }
  worker_off || return 1
  if ! web_on "$n" "$in"; then say "FAILED: the new one did not answer: $(journalctl -u "abaad-web@$n" -n 5 -o cat --no-pager | tr '\n' ' ' | cut -c1-300)"; web_off "$n"; worker_on; say "NODE SERVES AGAIN with the package before: $out (nobody reached the new one)"; return 1; fi
  if ! flip "$n"; then say "FAILED: the site did not answer through the new one"; drain "$n"; web_off "$n"; worker_on; say "NODE SERVES AGAIN with the package before: $out"; return 1; fi
  link "releases/$in" "$H/current"; link "releases/$out" "$H/previous"; systemctl enable --quiet "abaad-web@$n"; drain "$p"; web_off "$p"
  worker_on && return 0
  say "FAILED: the worker of the new one did not start; the package before comes back"; systemctl stop abaad-worker
  if web_on "$p" "$out" && flip "$p"; then link "releases/$out" "$H/current"; [ -n "$before" ] && link "releases/$before" "$H/previous"; systemctl enable --quiet "abaad-web@$p"; drain "$n"; web_off "$n"; worker_on && say "NODE SERVES AGAIN with the package before: $out"; else web_off "$p"; say "THE SCREENS WORK with $in, and the worker does not. Send this screen"; fi; return 1; }

# ── الحزمة ──
bad=0; ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }
sound_pack() { [ -f "$1/FROM" ] && [ -f "$1/files/SOURCE_COMMIT" ] && (cd "$1/files" && sha256sum -c --quiet ../new.sums > /dev/null 2>&1); }
ready() { # ما يلزم أيَّ تركيبٍ أو تحويل
  local n j; [ ! -e "$H/PAUSED" ]; ck $? "Abaad is not paused"
  n=$(df -m --output=avail /opt | tail -1 | tr -d ' '); [ "$n" -ge 2500 ]; ck $? "free disk: $n MB (2500 needed)"
  n=$(avail); [ "$n" -ge $NEED_MB ]; ck $? "memory available: $n MB ($NEED_MB needed)"
  n=$(find "${BACKUPS:-/var/backups/abaad}" -name 'abaad-*.dump.cms' -mmin -90 2> /dev/null | wc -l); [ "$n" -gt 0 ]; ck $? "a backup of the last hour and a half (abaad-backup create)"
  j=$(su_psql -Atc "select count(*) from jobs where reserved_at < extract(epoch from now()) - 60"); [ "$j" = 0 ]; ck $? "no long job is in the middle of its work (${j:-?})"; }
check() {
  local P=$1 f; [ "$(id_of "$H/current")" = "$(head -c 12 "$P/FROM")" ]; ck $? "installed now: $(now_id), and the package is built over $(head -c 12 "$P/FROM")"
  sound_pack "$P"; ck $? "the package's files are whole ($(wc -l < "$P/new.sums"))"; [ "$(show | grep -c '^ONE OWNER FOR EACH: yes')" = 1 ]; ck $? "one owner for each"; ready
  [ ! -d "$P/db" ] || { for f in up back facts done may_return; do [ -f "$P/db/$f.sql" ]; ck $? "the package has db/$f.sql"; done; [ "$(as_owner "$P/db/done.sql" 2> /dev/null)" = t ] && echo "OK    the database has it already"; }; return $bad; }
# روابطُ صلبة: ما لم يتبدّل لا يأخذ مكانًا على القرص ولا في الذاكرة. فلا يُكتب فوق ملفٍّ أبدًا: يُحذف ثمّ يُكتب
stage() {
  local P=$1 id s=$REL/.stage g; id=$(id_of "$P/files"); [ "${#id}" = 12 ] || return 1; drop .stage; nice -n 19 cp -al "$(readlink -f "$H/current")" "$s" || return 1
  while IFS= read -r g; do [ -z "$g" ] || rm -f -- "${s:?}/${g:?}"; done < "$P/gone"; cp -R --remove-destination "$P/files/." "$s/" || return 1
  rm -rf "${s:?}/app/tmp"; rm -f "${s:?}/SHA256SUMS"; install -d -o $U -g $U -m 755 "$s/app/tmp"
  { awk -v g="$P/gone" -v n="$P/new.sums" 'BEGIN{while((getline l < g)>0) x[l]=1; while((getline l < n)>0) x[substr(l,67)]=1} !(substr($0,67) in x)' "$(readlink -f "$H/current")/SHA256SUMS"; cat "$P/new.sums"; } > "$s/SHA256SUMS"
  (cd "$P/files" && find . -printf '%P\0' | while IFS= read -r -d '' g; do [ -z "$g" ] || { chown root:$U "$s/$g"; chmod u=rwX,g=rX,o=rX "$s/$g"; }; done)
  [ "$(LC_ALL=C sort "$s/SHA256SUMS" | sha256sum | cut -c1-64)" = "$(cat "$P/all.sum")" ] && (cd "$s" && nice -n 19 sha256sum -c --quiet SHA256SUMS >> "$LOGF" 2>&1) || return 1
  [ "$(now_id)" = "$id" ] || drop "$id"; mv -T "$s" "$REL/$id"; }

# ── القاعدة: ما يُزاد عليها يأتي في db/ بيد المالك (باب GitHub يردّه). يملكه من يملك جدولَ plans ──
as_owner() { local o; o=$(su_psql -Atc "select tableowner from pg_tables where schemaname = 'public' and tablename = 'plans'"); [ -n "$o" ] || return 1; { printf 'set role "%s";\n' "$o"; cat "$1"; } | su_psql -Atq -v ON_ERROR_STOP=1 -f -; }
# بالترتيب الذي رُكّبت به: تُعاد كلُّها بعد استعادة نسخةٍ أقدم منها (resume)
db_of() { local d; for d in "$H"/db/*-"$1"; do [ -d "$d" ] && echo "$d"; done | tail -1; }
db_again() { local d; for d in "$H"/db/*/; do [ -f "$d/done.sql" ] || continue; [ "$(as_owner "$d/done.sql")" = t ] || { as_owner "$d/up.sql" > /dev/null 2>> "$LOGF" && [ "$(as_owner "$d/done.sql")" = t ] && say "DATABASE: added again: $(basename "$d")" || { say "STOP  the database did not take $(basename "$d")"; return 1; }; }; done; }
# يقرأ كودُ الحزمة القاعدةَ بحسابها هي
can_read() { local b; b=$(readlink -f "$H/current"); (cd "$b/app" && runuser -u $U -- env ENVF="$b/data/laravel-ref/.env" ../runtime/node --input-type=commonjs -e 'const e=Object.fromEntries(require("fs").readFileSync(process.env.ENVF,"utf8").split("\n").map(l=>/^(DB_\w+)=(.*)$/.exec(l)).filter(Boolean).map(m=>[m[1],m[2].replace(/^"(.*)"$/,"$1")]));const c=new(require("pg").Client)({host:e.DB_HOST,port:+(e.DB_PORT||5432),user:e.DB_USERNAME,password:e.DB_PASSWORD,database:e.DB_DATABASE});c.connect().then(()=>c.query("select (select count(*) from businesses) shops, (select max(migration) from migrations) shape")).then(r=>{console.log(r.rows[0]);return c.end()}).catch(x=>{console.log(x.message);process.exit(1)})'); }
db_go() {
  local P=$1 a b i r=""; [ -d "$P/db" ] || return 0; i=$(id_of "$P/files"); [ -d "$(db_of "$i")" ] || mkdir -p "$H/db/$(date -u +%Y%m%d%H%M%S)-$i"; cp "$P/db/"*.sql "$(db_of "$i")/"
  [ "$(as_owner "$P/db/done.sql")" = t ] && { say "DATABASE-OK (from before)"; return 0; }; a=$(as_owner "$P/db/facts.sql") && [ -n "$a" ] || { say "STOP  the database could not be read"; return 1; }
  # up.sql معاملةٌ واحدة، وقفلُها ثلاثُ ثوانٍ على الأكثر: لا ينتظرها بيع
  for i in 1 2 3 4 5 6; do r=$(as_owner "$P/db/up.sql" 2>&1) && break; grep -q 'lock timeout' <<< "$r" || { say "STOP  the database did not take it, and nothing of it stayed: $(grep -m1 -E 'ERROR|STOP' <<< "$r")"; return 1; }; sleep 5; done
  [ "$(as_owner "$P/db/done.sql")" = t ] || { say "STOP  the tables are busy. Nothing was changed; run it again"; return 1; }
  b=$(as_owner "$P/db/facts.sql"); [ "$a" = "$b" ] || { say "STOP  the facts of the shops read differently: it is taken back"; as_owner "$P/db/back.sql"; return 1; }; say "DATABASE-OK"; }
# ما كُتب بالحزمة القائمة ولا تعرفه السابقة. فراغٌ: لا شيء
kept() { local f; f="$(db_of "$(now_id)")/may_return.sql"; [ -f "$f" ] || return 0; as_owner "$f"; }

prune() {
  local d k; k=" $(now_id) $(prev_id) $(for d in "$H"/slots/*; do [ -L "$d" ] && basename "$(readlink "$d")"; done | tr '\n' ' ') "
  for d in "$REL"/*; do d=${d##*/}; [[ "$k" == *" $d "* ]] || drop "$d"; done
  # ملفُّ شاشةٍ ليس في نسخةٍ باقية ومضى عليه 60 يومًا
  comm -23 <(cd "$H/web/assets" && find . -type f -mtime +60 | sort) <(for d in "$REL"/*/app/public/assets; do (cd "$d" && find . -type f); done | sort -u) | while IFS= read -r d; do rm -f -- "${H:?}/web/assets/${d:?}"; done; }

show() {
  local p q w=0 s=0 one=yes nx; p=$(port); q=$(other "${p:-3333}"); nx=$(basename "$(readlink "$D/app-backend.conf" 2> /dev/null)" .conf); active "abaad-web@$p" && s=1; active abaad-worker && w=1
  [ "$nx" = app-live ] && [ $s = 1 ] && [ $w = 1 ] && ! active "abaad-web@$q" && ! active abaad-node && ! active abaad-node-background && ! active abaad-queue && [ "$(cron_lines | wc -l)" = 0 ] || one=NO
  echo "package:   $(now_id)   (before it: $(prev_id))"; echo "screens:   $([ "$nx" = app-live ] && [ $s = 1 ] && echo node || echo "$nx")   (port ${p:-none})"; echo "queue:     $([ $w = 1 ] && echo Node || echo nobody)   ($w worker, must be 1)"
  echo "schedule:  Node$(sed -nE 's/^ABAAD_NODE_SCHEDULE_EXCEPT="?([^"]+)"?$/, except \1/p' "$H/config/worker.env" 2> /dev/null), $(cron_lines | wc -l) lines of Laravel (must be 0)"; [ ! -e "$H/PAUSED" ] || echo "PAUSED since $(cat "$H/PAUSED")"; echo "ONE OWNER FOR EACH: $one"; }

# ── الحراسة ──
# «مرّتين متتاليتين» كما كان. وكان الحارسُ يوقف Node فيخدم Laravel. ولا أحدَ بعده الآن: يُراح العاملُ أوّلًا، ثمّ تُعاد الشاشات
watch() {
  local hot=0 shed=0 n=0 mute=0 last=0 p m l now why; echo "WATCH: under $STOP_MB MB, load over $STOP_LOAD, or no answer"
  while sleep "${EVERY:-5}"; do
    n=$((n + 1)); [ ! -e "$H/PAUSED" ] || continue; flock -n "$LOCK" true 2> /dev/null || { hot=0; continue; }; p=$(port); [ -n "$p" ] || continue; now=$(date +%s); m=$(avail); read -r l _ < "$AVG"; why=""
    # ما يجب أن يعمل يعمل: بعد انقطاعٍ في وسط تركيب، أو بعد استسلامٍ
    if [ $((n % 3)) = 0 ]; then
      case "$(systemctl is-active "abaad-web@$p")" in inactive | failed) echo "WATCH: the screens are not running: started"; systemctl reset-failed "abaad-web@$p" 2> /dev/null; systemctl start --no-block "abaad-web@$p"; last=$now ;; esac
      if [ $shed = 0 ]; then case "$(systemctl is-active abaad-worker)" in inactive | failed) echo "WATCH: the worker is not running: started"; systemctl start --no-block abaad-worker ;; esac; fi
      active "abaad-web@$(other "$p")" && { echo "WATCH: a second one is left on port $(other "$p"): stopped"; web_off "$(other "$p")"; }
    fi
    [ "$m" -ge $STOP_MB ] || why="memory available ${m}MB, under ${STOP_MB}MB"; awk -v l="$l" -v m="$STOP_LOAD" 'BEGIN{exit !(l>m)}' && why="${why:+$why; }load $l, over $STOP_LOAD"
    if [ -n "$why" ]; then hot=$((hot + 1)); else hot=0; fi
    if [ $hot -ge 2 ]; then
      if [ $shed = 0 ]; then echo "GUARD: $why: the worker rests, the screens stay"; shed=$now; systemctl stop --no-block abaad-worker; hot=0
      elif [ "$m" -lt $STOP_MB ] && [ $((now - shed)) -ge 30 ] && [ $((now - last)) -ge 300 ]; then echo "GUARD: $why, and the worker rests already: the screens start again"; last=$now; hot=0; systemctl restart "abaad-web@$p"; fi
    elif [ $shed != 0 ] && [ -z "$why" ] && [ $((now - shed)) -ge "${REST:-60}" ]; then
      if [ "$m" -ge $((STOP_MB + WORKER_MB)) ]; then echo "GUARD: ${m}MB available: the worker works again"; shed=0; systemctl start --no-block abaad-worker
      # الطابورُ لا يبقى ساكتًا: بعد ربع ساعةٍ بلا متّسعٍ تُعاد الشاشاتُ فيخلو ما تراكم
      elif [ $((now - shed)) -ge 900 ] && [ $((now - last)) -ge 3600 ]; then echo "GUARD: no room for the worker for 15 minutes: the screens start again"; last=$now; systemctl restart "abaad-web@$p"; fi
    fi
    # ثلاثُ مرّاتٍ بلا جواب، وليست في أوّل دقيقتَيها
    if [ $((n % 3)) = 0 ]; then if [ "$(direct "$p" /up 20)" = 000 ]; then mute=$((mute + 1)); else mute=0; fi; if [ $mute -ge 3 ] && [ $((now - last)) -ge 120 ]; then echo "GUARD: the screens do not answer: started again"; mute=0; last=$now; systemctl kill -s KILL "abaad-web@$p"; fi; fi
  done; }
# يناديه systemd: في إصداراتٍ منه بعد كلّ سقطة (OnFailure)، لا بعد السادسة وحدها. فيُنتظر: عادت وحدها وثبتت؟ لا شيء. استسلم systemd؟ تُجرَّب السابقة
gave_up() { local i up=0; for i in $(seq 90); do case "$(systemctl is-active "abaad-web@$1")" in failed) return 0 ;; active) up=$((up + 1)); [ $up -lt 10 ] || return 1 ;; inactive) return 1 ;; *) up=0 ;; esac; sleep 1; done; return 1; }
rescue() {
  local p b c k; p=$(port); [ "$1" = "$p" ] || { echo "port $1 does not serve: nothing to do"; return 0; }; gave_up "$p" || { say "the screens on port $p fell and came back alone"; return 0; }; b=$(prev_id); c=$(now_id); say "RESCUE: $c keeps falling on port $p"; k=$(kept) || k=unknown
  if [ -n "$b" ] && [ "$b" != "$c" ] && [ -d "$REL/$b" ] && [ -z "$k" ]; then
    if web_on "$(other "$p")" "$b" && flip "$(other "$p")"; then link "releases/$b" "$H/current"; link "releases/$c" "$H/previous"; systemctl enable --quiet "abaad-web@$(port)"; web_off "$p"; worker_off 60 && worker_on; say "RESCUED: the package before serves: $b"; return 0; fi; web_off "$(other "$p")"; fi
  say "the package before does not serve either, or does not know what was written: the same one starts again in half a minute"; sleep 30; systemctl reset-failed "abaad-web@$p"; systemctl start --no-block "abaad-web@$p"; }

pause() {
  date -u '+%F %T UTC' > "$H/PAUSED"
  cat > "$D/app-paused.conf" <<'P'
location / { default_type "text/html; charset=utf-8"; add_header Retry-After 60 always; return 503 '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>أبعاد</title><body dir="rtl" style="font-family:sans-serif;text-align:center;padding:4rem 1rem">نعود بعد قليل. بياناتك محفوظة.'; }
P
  link app-paused.conf "$D/app-backend.conf"; reload_nginx || { say "nginx did not take the page of rest"; link app-live.conf "$D/app-backend.conf"; rm -f "${H:?}/PAUSED"; return 1; }
  drain "$(port)"; systemctl stop abaad-worker "abaad-web@$(port)"; ! active abaad-worker && ! active "abaad-web@$(port)" && say "PAUSED: nothing of Abaad writes now"; }
resume() { db_again || return 1; rm -f "${H:?}/PAUSED"; systemctl start "abaad-web@$(port)" && healthy "$(port)" || { say "the screens did not come back"; return 1; }; link app-live.conf "$D/app-backend.conf"; reload_nginx && worker_on && works && say "RESUMED"; }

# ── مرّةً واحدة: من full.sh إلى هنا ──
cron_lines() { grep -HsE 'schedule:run' /etc/cron.d/* /etc/crontab /var/spool/cron/crontabs/* 2> /dev/null | grep -vE '^[^:]*:[[:space:]]*#'; }
cut_check() {
  local s; s=$(bash "$OLD/full.sh" show 2> /dev/null); [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' <<< "$s")" = 2 ]; ck $? "Node serves everything now, the old way"
  [ ! -e "$H/current" ]; ck $? "not cut over before"; (cd "$OLD" && nice -n 19 sha256sum -c --quiet SHA256SUMS > /dev/null 2>&1); ck $? "the installed package is whole: $(id_of "$OLD")"
  grep -qs ABAAD_NODE_SCHEDULE_EXCEPT "$OLD/app/app/console/schedule.js" && grep -qs ABAAD_RELEASE "$OLD/app/app/pos/support/catalog.js"; ck $? "the installed package knows how to own the whole schedule"
  [ "$(cron_lines | wc -l)" = 1 ]; ck $? "one line of cron runs Laravel's schedule ($(cron_lines | wc -l))"; grep -q "include $D/app-backend.conf;" $NG/sites-available/abaad; ck $? "nginx reads $D/app-backend.conf"; [ -f "$L/web.sh" ] && [ -f "$L/live.sh" ]; ck $? "the tools are in $L"
  ! (exec 3<> /dev/tcp/127.0.0.1/3334) 2> /dev/null; ck $? "port 3334 is free"; systemctl is-enabled --quiet nginx && systemctl is-enabled --quiet postgresql && systemctl is-enabled --quiet cron; ck $? "nginx, postgresql and cron start with the machine"; ready; return $bad; }
units() { local f; for f in "$L/units/"*.service; do sed "s#/var/www/abaad#$A#g" "$f" > "/etc/systemd/system/$(basename "$f")"; done; systemctl daemon-reload; }
cutover() {
  local id; id=$(id_of "$OLD"); mkdir -p "$REL" "$H/slots" "$H/config" "$H/keep" "$H/db" && drop "$id" && cp -al "$OLD" "$REL/$id" || return 1
  rm -rf "${REL:?}/${id:?}/config" "${REL:?}/${id:?}/app/tmp"; install -d -o $U -g $U -m 755 "$REL/$id/app/tmp"; assets "$id" || return 1
  # الإعدادُ نفسُه. المساراتُ التي تتبع الحزمةَ يكتبها web.sh، والحارسُ صار live.sh watch
  grep -vE '^(PORT|ABAAD_DATA_DIR|ABAAD_LARAVEL_ENV|ABAAD_PDF_CHROMIUM|ABAAD_GUARD_[A-Z_]*)=' "$OLD/config/node.env" > "$H/config/node.env"
  { grep -E '^ABAAD_NODE_(PRODUCTION|DATABASE)=' "$OLD/config/background.env"; printf 'ABAAD_NODE_SCHEDULER=on\nABAAD_NODE_WORKER=alone\nABAAD_NODE_SCHEDULE=all\nABAAD_NODE_SCHEDULE_EXCEPT="%s"\nABAAD_NODE_CATCH_UP=15\n' "${EXCEPT:-}"; } > "$H/config/worker.env"
  chown -R root:$U "$H/config"; chmod 750 "$H/config"; chmod 640 "$H/config/"*.env; units
  printf 'abi <abi/4.0>,\ninclude <tunables/global>\n# the PDF browser of Abaad only: may open its own sandbox\nprofile abaad-live-chromium %s/*/chromium/chrome-headless-shell flags=(unconfined) {\n  userns,\n}\n' "$REL" > /etc/apparmor.d/abaad-live-chromium && apparmor_parser -r /etc/apparmor.d/abaad-live-chromium 2>> "$LOGF"
  install -m 644 "$L/nginx/abaad-live-proxy.conf" "$D/"; printf 'location ^~ /assets/ { root %s/web; expires 1y; add_header Cache-Control "public, immutable"; access_log off; try_files $uri =404; }\nlocation / { try_files $uri @node; }\nlocation @node { include %s/abaad-live-proxy.conf; }\nlocation ~ \\.php$ { include %s/abaad-live-proxy.conf; }\n' "$H" "$D" "$D" > "$D/app-live.conf"
  [ ! -d "$L/db" ] || cp -R --update=none "$L/db/." "$H/db/"; link "releases/$id" "$H/current"; printf 'upstream abaad_node { server 127.0.0.1:3334 max_fails=0; }\n' > "$UP"
  say "CUTOVER of $id: the same package, on port 3334"; systemctl stop abaad-node-background
  if ! web_on 3334 "$id"; then say "FAILED: it did not answer"; web_off 3334; undo_cut; return 1; fi
  link app-live.conf "$D/app-backend.conf"; if ! { reload_nginx && sleep 1 && works; }; then say "FAILED: the site did not answer"; link app-node.conf "$D/app-backend.conf"; reload_nginx; web_off 3334; undo_cut; return 1; fi
  systemctl enable --quiet abaad-web@3334 abaad-worker; drain 3333; systemctl disable --quiet abaad-node-background 2> /dev/null; systemctl stop abaad-node
  # سطرُ cron يُرفع والعاملُ متوقّف: ما حلّ بينهما يُستدرك، وما بدأه Laravel يعرفه صفُّ المطالبة
  cron_off || { say "FAILED: the line of cron was not lifted"; uncut; return 1; }
  worker_on || { say "FAILED: the worker did not start"; uncut; return 1; }
  systemctl enable --now --quiet abaad-watch; systemctl disable --quiet abaad-queue 2> /dev/null; show; say "CUTOVER-OK. The way back: bash $L/live.sh uncut"; }
undo_cut() { systemctl start abaad-node-background; rm -f "$UP" "$D/app-live.conf" "${H:?}/current"; }
cron_off() { local f; f=$(cron_lines | head -1 | cut -d: -f1); [ -n "$f" ] || return 1; echo "$f" > "$H/keep/cron.path"; cp -p "$f" "$H/keep/cron.before" && sed -i -E '/^[[:space:]]*#/!{/schedule:run/s/^/# abaad-live: /}' "$f" && touch "$(dirname "$f")" && [ "$(cron_lines | wc -l)" = 0 ]; }
cron_back() { local f; f=$(cat "$H/keep/cron.path" 2> /dev/null) || return 0; cat "$H/keep/cron.before" > "$f" && touch "$(dirname "$f")" && rm -f "${H:?}/keep/cron.path"; }
# إلى full.sh كما كان، بالحزمة التي كانت يومَ التحويل
uncut() {
  local p i; p=$(port); [ -d "$OLD" ] || { say "STOP  $OLD is no longer there"; return 1; }; say "UNCUT: back to the old way with $(id_of "$OLD")"; systemctl disable --now --quiet abaad-watch 2> /dev/null; systemctl stop abaad-worker
  [ "$p" != 3333 ] || { web_on 3334 "$(now_id)" && flip 3334 && drain 3333 && web_off 3333; }
  systemctl start abaad-node; for i in $(seq 60); do [ "$(direct 3333 /login)" = 200 ] && break; sleep 1; done
  link app-node.conf "$D/app-backend.conf"; reload_nginx && sleep 1 && works || { say "STOP  the old one does not answer; the new way goes on"; link app-live.conf "$D/app-backend.conf"; reload_nginx; systemctl stop abaad-node; worker_on; systemctl enable --now --quiet abaad-watch; return 1; }
  drain 3334; web_off 3334; systemctl disable --quiet abaad-worker; cron_back; systemctl enable --quiet abaad-node-background; systemctl start abaad-node-background
  rm -f "$UP" "$D/app-live.conf" "${H:?}/current" "${H:?}/previous"; nginx -t -q && systemctl reload nginx; bash "$OLD/full.sh" show; say "UNCUT-OK"; }

[ "$(id -u)" = 0 ] || [ "${1:-}" = "" ] || { echo "root only"; exit 1; }
# ما يغيّر شيئًا: واحدٌ في كلّ مرّة، وانقطاعُ النافذة لا يقطعه (العملُ في جلسةٍ وحده، والنافذةُ تعرضه). والقفلُ لا يرثه ما يُشغَّل.
# والحارسُ يلمس القفلَ لحظةً كلَّ خمس ثوانٍ ليعرف أيجري شيء، فمن رُدّ فورًا قد يُردّ به وحده: تُنتظر ثلاثُ ثوانٍ، وما يجري حقًّا أطولُ منها فيُردّ
case "${1:-}" in go | back | pause | resume | rescue | cutover | uncut)
  if [ -z "${HELD:-}" ]; then trap '' HUP INT; V="$LOGF.$(date +%Y%m%d-%H%M%S)-$$"; : > "$V"; HELD=1 setsid flock -w 3 -o -E 99 "$LOCK" bash "$ME" "$@" > "$V" 2>&1 < /dev/null & w=$!; tail -n +1 -f -s 0.3 --pid="$w" "$V" 2> /dev/null; wait "$w"; r=$?; [ $r = 99 ] && echo "STOP  another one is running"; exit $r; fi ;; esac
case "${1:-}" in
  show) show ;;
  check) check "${2:?which package?}" && echo READY || { echo "NOT READY, nothing was changed"; exit 1; } ;;
  go) P="${2:?which package?}"; TO=$(id_of "$P/files"); [ "$(now_id)" != "$TO" ] || { echo "INSTALLED already: $TO"; show; exit 0; }
    check "$P" || { echo "NOT READY, nothing was changed"; exit 1; }; say "copying beside the live one; everyone keeps working"; stage "$P" || { drop .stage; say "STOP  the files do not match. Nothing was changed"; exit 1; }
    say "FILES-OK"; db_go "$P" || { echo "NOT INSTALLED. The package before serves"; exit 1; }; change "$TO" || exit 1; prune; show; say "INSTALLED-OK $TO. The way back: bash $L/live.sh back" ;;
  back) B=$(prev_id); [ -n "$B" ] && [ -d "$REL/$B" ] || { echo "STOP  there is no package before"; exit 1; }; w=$(kept) || { echo "STOP  the database could not be asked. Nothing was changed"; exit 1; }
    [ -z "$w" ] || { say "STOP  the package before does not know what was written since: $w"; exit 1; }; change "$B" || exit 1; show; say "BACK-OK $B" ;;
  watch) watch ;;
  rescue) rescue "${2:?}" ;;
  pause) pause ;; resume) resume ;; can-read) can_read ;;
  cutover-check) cut_check && echo READY || { echo "NOT READY, nothing was changed"; exit 1; } ;;
  cutover) cut_check || { echo "NOT READY, nothing was changed"; exit 1; }; cutover ;;
  uncut) uncut ;;
  *) sed -n '3,8p' "$0"; exit 1 ;;
esac
