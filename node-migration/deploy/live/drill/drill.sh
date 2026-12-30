#!/bin/bash
# التمرينُ كلُّه، على جهازٍ مؤقّتٍ أعدّه machine.sh. والبيعُ لا يتوقّف من أوّله إلى آخره (load.mjs).   sudo bash drill.sh <المستودع> <الجزء: ways | refused | falls | database>
# كلُّ جزءٍ على جهازٍ وحده، ويسبقه في كلٍّ منها التحويلُ وحذفُ PHP
set -uo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || { echo "only on a throwaway GitHub machine, as root"; exit 1; }
R="$1"; PART="$2"; L=/usr/local/lib/abaad-node; LIVE="bash $L/live.sh"; A=/var/www/abaad; H=/opt/abaad; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; bad=0; n=0; T0=$SECONDS; W=/tmp/drill; mkdir -p $W; F=/tmp/load.log; : > $F
ok() { n=$((n + 1)); if [ "$1" = 0 ]; then echo "PASS  [$((SECONDS - T0))s] $2"; else bad=$((bad + 1)); echo "FAIL  [$((SECONDS - T0))s] $2"; [ -z "${3:-}" ] || tail -25 "$3"; fi; }
mark() { date -u +%H:%M:%S.%3N; }
faults() { awk -v s="$1" '$1>=s && /FAULT/' $F | wc -l; }          # ما رآه التاجرُ من أعطالٍ منذ لحظة
owned() { $LIVE show | tee $W/show | grep -q '^ONE OWNER FOR EACH: yes'; }
fresh() { touch /var/backups/abaad/abaad-drill.dump.cms; }
run() { local o=$1; shift; "$@" > $W/$o 2>&1; }
# كم انقطع الموقعُ: يُسأل كلَّ عُشر ثانية حتّى يجيب بعد أن سكت
gap() { local a b; for _ in $(seq 100); do [ "$(curl -sk -o /dev/null -m 2 -w '%{http_code}' https://app.abaadapp.om/health)" -ge 500 ] && break; sleep 0.05; done; a=$(date +%s%N); for _ in $(seq 600); do [ "$(curl -sk -o /dev/null -m 2 -w '%{http_code}' https://app.abaadapp.om/health)" = 200 ] && break; sleep 0.1; done; b=$(date +%s%N); echo $(((b - a) / 1000000)); }
S() { runuser -u postgres -- psql -X -At -d abaad -c "$1"; }
cd /

echo "── 0. as production is today; the tools are put, nothing changes ──"
bash "$R/node-migration/deploy/github/setup.sh" install "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGRyaWxsZHJpbGxkcmlsbGRyaWxsZHJpbGxkcmlsbGRyaWw drill" > $W/setup; ok $? "the door and the tools are put" $W/setup
bash /opt/abaad-node/full.sh show | grep -q 'ONE OWNER FOR EACH: yes'; ok $? "the old way goes on as it was"
# مهمّةُ بريدٍ واحدةٌ يكتبها Laravel ما دام هنا: يقرأ Node شكلَها نفسَه بعد رحيله
systemctl stop abaad-node-background; (cd $A && runuser -u www-data -- php -r 'require "vendor/autoload.php"; $a = require "bootstrap/app.php"; $a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); Illuminate\Support\Facades\Mail::to("m999999@drill.test")->queue(new App\Mail\WebsiteLeadMail(1, ["name" => "x", "business_name" => "x", "phone" => "96890000000", "email" => "s@poc.test", "activity" => "x", "message" => "x", "locale" => "ar", "received_at" => "2026-03-01 09:00", "source" => "x", "lead_url" => "https://x.test/1"]));') > $W/job 2>&1; tail -c 1200 $A/storage/logs/laravel*.log >> $W/job 2>/dev/null; S "select queue, left(payload, 300) from jobs" >> $W/job
S "select payload from jobs order by id desc limit 1" > /tmp/job.json; S "delete from jobs" > /dev/null; systemctl start abaad-node-background; grep -q WebsiteLeadMail /tmp/job.json; ok $? "a letter written by Laravel is kept as a pattern" $W/job
rm -f /tmp/load.stop /tmp/load.ready; /opt/abaad-node/runtime/node "$HERE/load.mjs" /opt/abaad-node $F > $W/load 2>&1 & LOAD=$!; for _ in $(seq 60); do [ -e /tmp/load.ready ] && break; sleep 1; done; [ -e /tmp/load.ready ]; ok $? "a shop sells, and does not stop" $W/load; [ -e /tmp/load.ready ] || exit 1

echo "── 1. the cutover, its way back, and again ──"
fresh; run check $LIVE cutover-check; ok $? "cutover-check says READY" $W/check
t=$(mark); run cut $LIVE cutover; ok $? "cutover" $W/cut; owned; ok $? "one owner for each" $W/show; sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
if [ $PART = ways ]; then t=$(mark); run uncut $LIVE uncut; ok $? "the way back to the old way" $W/uncut; bash /opt/abaad-node/full.sh show > $W/show; grep -q 'ONE OWNER FOR EACH: yes' $W/show; ok $? "the old way owns everything again" $W/show; sleep 3; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
[ "$(grep -c '^\* .*schedule:run' /etc/cron.d/abaad)" = 1 ]; ok $? "the line of cron is as it was"
run cut $LIVE cutover; ok $? "cutover again" $W/cut; fi

echo "── 2. PHP and Laravel leave the machine ──"
systemctl disable --now php8.4-fpm > /dev/null 2>&1; mapfile -t PK < <(dpkg-query -W -f='${Package}\n' 'php*' 'libapache2-mod-php*' 2> /dev/null); DEBIAN_FRONTEND=noninteractive apt-get purge -y -qq "${PK[@]}" > $W/purge 2>&1; for x in $(compgen -c | grep -E '^(php|composer)' | sort -u); do p=$(command -v "$x") && rm -f -- "${p:?}"; done; hash -r
[ -z "$(compgen -c | grep -E '^php')" ] && ! pgrep -a php > /dev/null; ok $? "no php on this machine" $W/purge
# يبقى من مجلّد Laravel ما يقرؤه Node: الإعدادُ والملفّاتُ والعامّ
mkdir -p /root/laravel-code; for x in "$A"/* "$A"/.[a-z]*; do case "${x##*/}" in .env | storage | public) ;; *) mv "$x" /root/laravel-code/ ;; esac; done; rm -f "$A/public/index.php"; ls -A $A | tr '\n' ' '; echo
systemctl restart abaad-worker; systemctl restart "abaad-web@$(sed -nE 's/.*:([0-9]+) .*/\1/p' /etc/nginx/conf.d/abaad-node-upstream.conf)"; for _ in $(seq 60); do [ "$(curl -sk -o /dev/null -w '%{http_code}' https://app.abaadapp.om/health)" = 200 ] && break; sleep 1; done; owned; ok $? "everything starts from nothing without PHP and without Laravel's code" $W/show

if [ $PART = ways ]; then
echo "── 3. every command of the schedule ──"
cat > $W/all.mjs <<'I'
import { pathToFileURL } from 'node:url'; const at = process.cwd() + '/app/console/', { SCHEDULE } = await import(pathToFileURL(at + 'schedule.js')); console.log(SCHEDULE.map((e) => e.command).join('\n')); process.exit(0)
I
node_() { (cd $H/current/app && runuser -u www-data -- env HOME=/tmp bash -c 'set -a; . /opt/abaad/config/node.env; . /opt/abaad/config/worker.env; B=/opt/abaad/current; PORT=3333; ABAAD_DATA_DIR=$B/data; ABAAD_LARAVEL_ENV=$B/data/laravel-ref/.env; ABAAD_PDF_CHROMIUM=$B/chromium/chrome-headless-shell; set +a; exec ../runtime/node "$@"' x "$@"); }
cp $W/all.mjs /tmp/all.mjs; chmod 644 /tmp/all.mjs; node_ /tmp/all.mjs > $W/schedule 2>&1; [ "$(grep -c : $W/schedule)" = 36 ]; ok $? "36 entries are read" $W/schedule
while IFS= read -r c; do [ -n "$c" ] || continue; read -ra words <<< "$c"; node_ ace.js "${words[@]}" > "$W/cmd" 2>&1 < /dev/null; r=$?; if [ "${words[0]}" = purge:check ]; then [ $r != 0 ]; ok $? "$c: off by the owner's decision, and says so"; else [ $r = 0 ]; ok $? "$c" $W/cmd; fi; done < $W/schedule

fi
echo "── 4. a new package through the door of GitHub ──"
q=$W/repo; git init -q -b node-production $q; g() { git -C $q -c user.name=t -c user.email=t@t -c commit.gpgsign=false "$@"; }; REL="$(readlink -f $H/current)"; cur() { cat $H/current/SOURCE_COMMIT; }
# make <اسم> <تعديل>: شجرةٌ من المركَّبة بروابطَ صلبة، وعليها التعديل، ثمّ الفرقُ بأداة المستودع نفسِها
make() { local t=$W/tree; [ ! -d $t ] || rm -rf "${t:?}"; cp -al "$(readlink -f $H/current)" $t; rm -rf "${t:?}/app/tmp"; mkdir $t/app/tmp; g commit -q --allow-empty -m "$1"; SHA=$(g rev-parse HEAD); rm -f "${t:?}/SOURCE_COMMIT" "${t:?}/SHA256SUMS"; echo "$SHA" > $t/SOURCE_COMMIT; (cd $t && eval "$2"); (cd $t && find . -type f ! -name SHA256SUMS -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS); bash "$R/node-migration/deploy/server/next/mknext.sh" "$(readlink -f $H/current)" $t "$1" $W > $W/mk 2>&1 || cat $W/mk; PK=$W/$1.txz; }
edit() { sed "$2" "$1" > $W/e && rm -f -- "${1:?}" && cp $W/e "$1"; }
door() { fresh; env REMOTE_URL=$q BACKUP_CMD=true bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < $PK | cut -c1-64)" < $PK > $W/door 2>&1; }
A1=$(cur); make one 'echo "User-agent: *" > app/public/one.txt; rm -f app/public/assets/zz; echo 1 > app/public/assets/zz-one.js'; t=$(mark); s0=$SECONDS; door; ok $? "installed by the door" $W/door; echo "      it took $((SECONDS - s0))s"; [ "$(cur)" = "$SHA" ]; ok $? "what serves is what was merged"; owned; ok $? "one owner for each" $W/show; sleep 3; echo "      faults seen by the shop: $(faults "$t")"; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
[ "$(curl -sk -o /dev/null -w '%{http_code}' https://app.abaadapp.om/assets/zz-one.js)" = 200 ]; ok $? "the new files of the screens are served"; B1=$(cur); systemctl show -p MemoryPeak --value abaad-web@3333 abaad-web@3334 abaad-worker | grep . | awk '{printf "      memory peak: %d MB\n", $1/1048576}'
if [ $PART = ways ]; then
t=$(mark); run back $LIVE back; ok $? "back to the package before" $W/back; [ "$(cur)" = "$A1" ]; ok $? "the package before serves"; [ "$(curl -sk -o /dev/null -w '%{http_code}' https://app.abaadapp.om/assets/zz-one.js)" = 200 ]; ok $? "a screen that was open still finds its files"; sleep 3; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
run back $LIVE back; [ "$(cur)" = "$B1" ]; ok $? "and forward again" $W/back
run rd env NEED_DISK=1 bash $L/readings.sh; grep -v '^OK' $W/rd | head; grep -q '^OK    Node serves everything' $W/rd; ok $? "the readings after an install know the new way" $W/rd

fi
if [ $PART = refused ]; then
echo "── 5. packages that must fail ──"
keeps() { [ "$(cur)" = "$B1" ] && owned; ok $? "$1: the one before serves, one owner for each" $W/show; sleep 2; [ "$(faults "$t")" = 0 ]; ok $? "$1: no request of the shop failed" $F; }
make two 'edit app/bin/server.js "1i throw new Error(\"drill: does not start\")"'; t=$(mark); door; [ $? != 0 ] && grep -q 'NODE SERVES AGAIN' $W/door; ok $? "a server that does not start is refused" $W/door; keeps "it does not start"
make three 'edit app/app/console/serve_background.js "1i throw new Error(\"drill: no worker\")"'; t=$(mark); door; [ $? != 0 ] && grep -q 'NODE SERVES AGAIN' $W/door; ok $? "a worker that does not start brings the one before" $W/door; keeps "its worker does not start"
make four 'echo x > app/public/four.txt'; mkdir -p $W/x && tar -xJf $PK -C $W/x; echo changed > $W/x/four/files/app/public/four.txt; t=$(mark); fresh; run bad $LIVE go $W/x/four; [ $? != 0 ] && grep -q 'NOT READY' $W/bad; ok $? "a file that was changed on the way is refused" $W/bad; keeps "a changed file"
printf 'MemAvailable: 247808 kB\n' > $W/mem; fresh; mkdir -p $W/y && tar -xJf $PK -C $W/y; run bad env MEMINFO=$W/mem $LIVE go $W/y/four; [ $? != 0 ] && grep -q '^STOP  memory available: 242 MB (250 needed)' $W/bad; ok $? "242 MB: refused, the limit is 250 as before" $W/bad
touch -d '3 hours ago' /var/backups/abaad/abaad-drill.dump.cms; run bad $LIVE go $W/y/four; grep -q '^STOP  a backup' $W/bad; ok $? "no fresh backup: refused" $W/bad; fresh
# انقطاعٌ في وسط التركيب: يُقتل ما يركّب بعد أن أوقف العامل
t=$(mark); (setsid $LIVE go $W/y/four > $W/cutoff 2>&1 &); for _ in $(seq 400); do pgrep -f 'abaad-web@' > /dev/null; [ "$(systemctl is-active abaad-worker)" = inactive ] && break; sleep 0.1; done; sleep 0.5; pkill -9 -f 'live.sh go'; sleep 45; owned; ok $? "the installer is killed in the middle: the watch puts everything in its place" $W/show; sleep 1; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
[ "$(cur)" = "$B1" ] || run back $LIVE back

fi
if [ $PART = falls ]; then
echo "── 6. what falls comes back ──"
P=$(sed -nE 's/.*:([0-9]+) .*/\1/p' /etc/nginx/conf.d/abaad-node-upstream.conf); systemctl kill -s KILL "abaad-web@$P"; ms=$(gap); echo "      the screens were away for $ms ms"; [ "$ms" -lt 30000 ]; ok $? "the screens killed: they come back alone"; sleep 15; [ "$(cur)" = "$B1" ] && owned; ok $? "one fall does not change the package" $W/show
systemctl kill -s KILL abaad-worker; sleep 25; owned; ok $? "the worker killed: it comes back alone" $W/show
# ضيقُ الذاكرة: يرتاح العامل، وتبقى الشاشات، ثمّ يعود
mkdir -p /etc/systemd/system/abaad-watch.service.d; cp /proc/meminfo $W/mem; printf '[Service]\nEnvironment=MEMINFO=%s REST=5 EVERY=1\n' $W/mem > /etc/systemd/system/abaad-watch.service.d/drill.conf; systemctl daemon-reload; systemctl restart abaad-watch; sleep 3; t=$(mark); printf 'MemAvailable: 51200 kB\n' > $W/mem; sleep 12
[ "$(systemctl is-active abaad-worker)" != active ] && [ "$(systemctl is-active "abaad-web@$P")" = active ]; ok $? "50 MB left: the worker rests and the screens stay"; printf 'MemAvailable: 409600 kB\n' > $W/mem; sleep 25; owned; ok $? "room again: the worker works again" $W/show; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F; journalctl -u abaad-watch -o cat --no-pager | grep GUARD | tail -3
rm -f /etc/systemd/system/abaad-watch.service.d/drill.conf; systemctl daemon-reload; systemctl restart abaad-watch
# الحزمةُ الحيّةُ نفسُها فسدت: بعد ستّ سقطاتٍ تخدم السابقة
f=$(readlink -f $H/current)/app/bin/server.js; edit "$f" '1i throw new Error("drill: broken in place")'; systemctl kill -s KILL "abaad-web@$P"; for _ in $(seq 120); do [ "$(cur)" = "$A1" ] && break; sleep 1; done; sleep 15; [ "$(cur)" = "$A1" ] && owned; ok $? "it keeps falling: the package before serves" $W/show; journalctl -u "abaad-web-rescue@$P" -o cat --no-pager | tail -4

echo "── 7. a start of the machine ──"
# القاعدةُ نفسُها تقف هنا: يقف التاجرُ قبلها ويُعدّ ما باع
touch /tmp/load.stop; wait $LOAD; r=$?; ok $r "all day: nothing lost and nothing twice" /tmp/load.result; cat /tmp/load.result; LOAD=""
systemctl stop abaad-watch abaad-worker 'abaad-web@*' nginx postgresql; rm -f /run/abaad-live.lock; systemctl reset-failed; mapfile -t U < <(ls /etc/systemd/system/multi-user.target.wants | grep -E '^(abaad|nginx|postgresql|cron)'); echo "      enabled: ${U[*]}"; systemctl start multi-user.target; systemctl start --no-block "${U[@]}"; for _ in $(seq 60); do owned && break; sleep 1; done; owned; ok $? "what is enabled at start is enough, and Node alone" $W/show; s0=$SECONDS; for _ in $(seq 60); do [ "$(curl -sk -o /dev/null -w '%{http_code}' https://app.abaadapp.om/health)" = 200 ] && break; sleep 0.5; done; echo "      the site answered after $((SECONDS - s0))s more"; [ "$(curl -sk -o /dev/null -w '%{http_code}' https://app.abaadapp.om/health)" = 200 ]; ok $? "the site answers"
! printf '%s\n' "${U[@]}" | grep -qE 'queue|abaad-node'; ok $? "nothing of the old way starts with the machine"

fi
if [ $PART = database ]; then
echo "── 8. the database: an addition by the owner, and a restore ──"
make five 'echo 5 > app/public/five.txt'; mkdir -p $W/z && tar -xJf $PK -C $W/z; D=$W/z/five/db; mkdir $D; echo 'begin; set local lock_timeout = '"'3s'"'; alter table plans add column drill_note text; commit;' > $D/up.sql; echo 'alter table plans drop column if exists drill_note;' > $D/back.sql; echo "select count(*), sum(monthly_price) from plans;" > $D/facts.sql; echo "select exists(select 1 from information_schema.columns where table_name = 'plans' and column_name = 'drill_note');" > $D/done.sql; echo "select 'plans' from plans where drill_note is not null limit 1;" > $D/may_return.sql
t=$(mark); fresh; run db $LIVE go $W/z/five; ok $? "an addition to the database, without artisan" $W/db; [ "$(S "select tableowner from pg_tables where tablename = 'plans'")" = abaad ]; ok $? "the tables are the application's own"; sleep 2; [ "$(faults "$t")" = 0 ]; ok $? "no request of the shop failed" $F
S "update plans set drill_note = 'x' where id = (select min(id) from plans)" > /dev/null; run bad $LIVE back; [ $? != 0 ] && grep -q 'does not know what was written' $W/bad; ok $? "back is refused when the one before would misread" $W/bad; S "update plans set drill_note = null" > /dev/null
fi
[ -z "$LOAD" ] || { touch /tmp/load.stop; wait $LOAD; r=$?; ok $r "all day: nothing lost and nothing twice" /tmp/load.result; cat /tmp/load.result; }
if [ $PART = database ]; then
run ps $LIVE pause; ok $? "pause: nothing of Abaad writes" $W/ps; [ "$(curl -sk -o /dev/null -w '%{http_code}' https://app.abaadapp.om/login)" = 503 ]; ok $? "a page of rest is shown"; run cr $LIVE can-read; ok $? "the code reads the database while it rests" $W/cr; sleep 20; [ "$(systemctl is-active abaad-worker)" != active ]; ok $? "the watch leaves it at rest"
S "alter table plans drop column drill_note" > /dev/null; run rs $LIVE resume; ok $? "resume" $W/rs; [ "$(S "select count(*) from information_schema.columns where table_name = 'plans' and column_name = 'drill_note'")" = 1 ]; ok $? "a restored older database gets the addition again"; sleep 15; owned; ok $? "one owner for each" $W/show

fi
if [ $PART = ways ]; then
echo "── 9. papers, by the browser of the package, in its own sandbox ──"
cat > $W/pdf.mjs <<'I'
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; const B = 'https://app.abaadapp.om'; let j = {}; const go = async (p, o = {}) => { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(j).map(([k, v]) => k + '=' + v).join('; '), 'x-xsrf-token': decodeURIComponent(j['XSRF-TOKEN'] ?? ''), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); j[k] = v.join('=') } return r }
await go('/login'); await go('/login', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ email: 'admin_a@poc.test', password: 'test-only' }) }); await go('/admin/branch/1/switch'); let bad = 0; for (const k of ['pdf', 'receipt', 'tax-invoice']) { const r = await go(`/admin/orders/${encodeURIComponent(process.argv[2])}/${k}`), b = Buffer.from(await r.arrayBuffer()), ok = r.status === 200 && b.subarray(0, 5).toString() === '%PDF-' && b.includes('/FontFile'); console.log(k, r.status, b.length, ok); if (!ok) bad = 1 } process.exit(bad)
I
$H/current/runtime/node $W/pdf.mjs "$(S "select number from orders where business_id = 1 and branch_id = 1 order by id desc limit 1")" > $W/pdf 2>&1; ok $? "an invoice, a receipt and a tax invoice are drawn" $W/pdf

fi
journalctl -u abaad-worker -o cat --no-pager | grep '"event":"schedule"' | grep '"result":"error"' | head -5; ! journalctl -u abaad-worker -o cat --no-pager | grep '"event":"schedule"' | grep -q '"result":"error"'; ok $? "no command of the schedule failed in the live worker"
echo "$([ $bad = 0 ] && echo PASS || echo FAIL)  $n checks, $bad failed, $((SECONDS - T0))s"; exit $((bad > 0))
