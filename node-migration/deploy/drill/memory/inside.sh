#!/bin/bash
# داخلَ الآلة الافتراضيّة وحدها (vm.sh): خطوةٌ في كلّ نداء.   sudo bash inside.sh <خطوة> …
set -uo pipefail
[ -f /etc/abaad-drill-vm ] && [ "$(id -u)" = 0 ] || { echo "only inside the drill's virtual machine"; exit 1; }
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; R="$(cd "$HERE/../../../.." && pwd)"; LV="$R/node-migration/deploy/live/drill"; W=/tmp/drill; H=$W/h; A=/var/www/abaad; O=/opt/abaad-node; WK=/root/abaad-node-deploy; export GITHUB_ACTIONS=true LISTEN=443; mkdir -p $W $H; ln -sfn $O $H/current; cd /
S() { runuser -u postgres -- psql -X -At -d abaad -c "$1"; }
fresh() { :; }
avail() { awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo; }
. "$LV/lib.sh"
# حزمةٌ من المركَّبة وعليها تعديل. وما يخصّ هذا الجهازَ وحدَه (config) ليس فيها
pack() { local t=$W/tree; [ ! -d $t ] || rm -rf "${t:?}"; cp -al $O $t; rm -rf "${t:?}/app/tmp" "${t:?}/config" "${t:?}/data/laravel-ref"; g commit -q --allow-empty -m "$1"; SHA=$(g rev-parse HEAD); rm -f "${t:?}/SOURCE_COMMIT" "${t:?}/SHA256SUMS"; echo "$SHA" > $t/SOURCE_COMMIT; echo "$1" > "$t/app/public/$1.txt"; (cd $t && find . -type f ! -name SHA256SUMS -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS); bash "$R/node-migration/deploy/server/next/mknext.sh" $O $t "$1" $W > $W/mk 2>&1 || { cat $W/mk; return 1; }; echo "SHA=$SHA PK=$W/$1.txz" > $W/pack-$1; }
fp() { openssl x509 -in "$1" -noout -fingerprint -sha256 | cut -d= -f2; }
rows() { S "select string_agg(format('select %L t, count(*) n from %I', tablename, tablename), ' union all ' order by tablename) from pg_tables where schemaname = 'public' and tablename !~ '^(cache|cache_locks|sessions|jobs|failed_jobs|activity_logs|notification_states|migrations)$'" | runuser -u postgres -- psql -X -At -d abaad | sort; }
type_() { { sleep 3; echo "$1"; sleep 1; } | script -qec "$2" /dev/null; }
case "$1" in
  ready)
    bash "$LV/machine.sh" "$R" /home/drill/pack && bash "$R/.old/node-migration/deploy/github/setup.sh" install "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGRyaWxsZHJpbGxkcmlsbGRyaWxsZHJpbGxkcmlsbGRyaWw drill" > $W/setup && letter && install -o drill -m 600 /tmp/job.json /home/drill/job.json && install -o drill -m 600 $A/.env /home/drill/env && packs || exit 1
    # القاعدةُ هنا من schema.sql: سجلُّ هجراتها فارغ، وعلى الخادم كاملٌ
    ls $A/database/migrations/*.php | sed 's#.*/##; s/\.php$//' | runuser -u postgres -- psql -X -q -d abaad -v ON_ERROR_STOP=1 -c 'create temp table m (n text)' -c '\copy m from stdin' -c 'insert into migrations (migration, batch) select n, 1 from m where n not in (select migration from migrations)' || exit 1; [ "$(S 'select count(*) from migrations')" -gt 100 ] || exit 1
    # أداةُ النسخ الحقيقيّة، بشهادتين مصطنعتين: بصمةُ المالك وحدَها تُبدَّل
    K=/root/.abaad-backup; mkdir -p -m 700 $K; for k in backup server; do openssl req -x509 -newkey rsa:2048 -nodes -keyout $K/$k-key.pem -out $K/$k-cert.pem -days 3650 -subj /CN=drill-$k 2> /dev/null; done; mv $K/backup-key.pem /home/drill/; chmod 400 $K/server-key.pem; fp $K/server-cert.pem > $K/server-cert.fp
    for f in abaad-backup abaad-backup.sh abaad-backup-daily.sh; do install -m 755 "$R/.old/ops/backup/$f" /usr/local/sbin/; done; sed -i "s#^EXPECT_FP=.*#EXPECT_FP=\"$(fp $K/backup-cert.pem)\"#" /usr/local/sbin/abaad-backup.sh; printf 'DB=abaad\nAPP_USER=abaad\n' > /etc/abaad-backup.conf; chmod 600 /etc/abaad-backup.conf; rm -f /var/backups/abaad/abaad-drill.dump.cms ;;
  # أمرُ المالك الواحدُ على الأدوات القديمة، ورجوعُه، ثمّ هو من جديد. وبصمةُ المالك وحدَها غيرُها هنا
  tools) c=$(printf 'd%.0s' {1..40}); s=$W/st.sh; cp "$R/node-migration/deploy/github/server-tools.sh" $s; sed -n '/^# SUMS$/,$s/^# [0-9a-f]\{64\}  //p' $s | while read -r f; do mkdir -p "$W/raw/$c/${f%/*}"; cp "$R/$f" "$W/raw/$c/$f"; done; f=ops/backup/abaad-backup.sh; a=$(sha256sum < "$W/raw/$c/$f" | cut -c1-64)
    out=$(RAW=file://$W/raw bash $s go $c 2>&1); r1=$?; grep STOP <<< "$out"; sed -i "s#^EXPECT_FP=.*#EXPECT_FP=\"$(fp /root/.abaad-backup/backup-cert.pem)\"#" "$W/raw/$c/$f"; sed -i "s/$a/$(sha256sum < "$W/raw/$c/$f" | cut -c1-64)/" $s
    old=$(cat /usr/local/sbin/abaad-backup* /usr/local/lib/abaad-node/install.sh /usr/local/sbin/abaad-node-deploy | sha256sum); RAW=file://$W/raw bash $s go $c; r2=$?; RAW=file://$W/raw bash $s go $c | grep -E "kept|TOOLS-OK"; mid=$(cat /usr/local/sbin/abaad-backup* /usr/local/lib/abaad-node/install.sh /usr/local/sbin/abaad-node-deploy | sha256sum); bash $s undo; back=$(cat /usr/local/sbin/abaad-backup* /usr/local/lib/abaad-node/install.sh /usr/local/sbin/abaad-node-deploy | sha256sum); RAW=file://$W/raw bash $s go $c | tail -1; r3=${PIPESTATUS[0]}
    [ $r1 != 0 ] && grep -q "owner's key" <<< "$out" && [ $r2 = 0 ] && [ "$old" != "$mid" ] && [ "$old" = "$back" ] && [ $r3 = 0 ] ;;
  # (وما نقلته تجربةٌ سابقةٌ إلى swap يعود أوّلًا: وإلّا حُسب مرّتين، فلا يبقى بعد إعادة تشغيل Node ما يبقى على الخادم)
  # ما يشغل الذاكرةَ على الخادم وليس في الآلة: ذاكرةٌ مقفلةٌ لا تنتقل إلى swap، حتى يبقى المتاحُ قريبًا من الرقم
  # الرقمُ يُضبط حتّى يكون هو المطلوب (±5) لا قريبًا منه: طُلب 232 مرّةً فكان 215
  leave) systemctl stop hog 2> /dev/null; sleep 2; swapoff -a && swapon -a; sleep 2; n=$(($(avail) - $2))
    for _ in 1 2 3 4 5 6; do systemctl stop hog 2> /dev/null; sleep 1; [ $n -gt 4 ] && systemd-run --quiet --collect --unit=hog -p OOMScoreAdjust=-1000 -p LimitMEMLOCK=infinity python3 -c "import ctypes, time; x = bytearray(b'\\x01') * ($n * 1048576); ctypes.CDLL(None).mlockall(1); time.sleep(1e6)"; sleep 5; d=$(($(avail) - $2)); [ ${d#-} -gt 5 ] || break; n=$((n + d)); done; echo "available: $(avail) MB (asked $2, $n MB taken)" ;;
  free) systemctl stop hog 2> /dev/null; swapon -a; sleep 2; echo "available: $(avail) MB" ;;
  watch) systemd-run --quiet --unit=meter bash -c 'while sleep 0.5; do echo "$(date +%s%3N) $(awk "/^MemAvailable/{print int(\$2/1024)}" /proc/meminfo) $(awk -F"[= ]" "/^full/{print \$3}" /proc/pressure/memory) $(awk "/^oom_kill /{print \$2}" /proc/vmstat) $(awk "/^SwapFree/{f=\$2}/^SwapTotal/{t=\$2}END{print int((t-f)/1024)}" /proc/meminfo)"; done >> /var/tmp/meter' ;;
  low) awk -v s="$2" '$1>=s{n++; if(m==""||$2<m) m=$2; if($3>p) p=$3; k=$4; if($5>w) w=$5} END{printf "lowest available %d MB, swap in use at most %d MB, memory pressure %.1f%%, killed by the system %d\n", m, w, p, k; exit (k>0)}' /var/tmp/meter ;;
  now) date +%s%3N ;;
  pack) pack "$2" && [ -s "$W/$2.txz" ] ;;
  # من باب GitHub نفسِه، ومعه النسخةُ الاحتياطيّةُ الحقيقيّة
  install) . "$W/pack-$2"; env REMOTE_URL=$q bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < "$PK" | cut -c1-64)" < "$PK" > "$W/out-$2" 2>&1; r=$?; grep -E 'memory available|^STOP|Node answers|waiting|BACKUP-OK|INSTALLED-OK|NOT-INST|NOT READY' "$W/out-$2"; [ $r = 0 ] && [ "$(cat $O/SOURCE_COMMIT)" = "$SHA" ] ;;
  # الذاكرةُ على الحافّة: يُركَّب كاملًا أو يُرفض قبل أن يُمسّ شيء. ولا ثالثَ: لا يبدأ ثمّ يترك الناسَ على Laravel
  edge) . "$W/pack-$2"; b=$(cat $O/SOURCE_COMMIT); env REMOTE_URL=$q bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < "$PK" | cut -c1-64)" < "$PK" > "$W/out-$2" 2>&1; r=$?; grep -E 'memory available|^STOP|^CHANGE|NOT READY|NOT-INST|INSTALLED-OK|FAILED|EVERYONE' "$W/out-$2"; now=$(cat $O/SOURCE_COMMIT); if [ $r = 0 ]; then echo "it was installed"; [ "$now" = "$SHA" ]; else echo "it was refused"; [ "$now" = "$b" ] && ! grep -q '^CHANGE' "$W/out-$2"; fi ;;
  # الحالةُ الثابتة: يجتاز الشرطَ قبل التبديل، ثمّ تضيق الذاكرةُ وLaravel يخدم حتّى يُردّ Node مرّة، ثمّ تنفرج. يجب أن يعود Node بالحزمة الجديدة
  squeeze) . "$W/pack-$2"; : > "$W/out-$2"; env REMOTE_URL=$q bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < "$PK" | cut -c1-64)" < "$PK" >> "$W/out-$2" 2>&1 & w=$!
    until grep -q '^CHANGE' "$W/out-$2" || ! kill -0 $w 2> /dev/null; do sleep 0.2; done; n=$(($(avail) - 110)); [ $n -gt 4 ] && systemd-run --quiet --collect --unit=squeeze -p OOMScoreAdjust=-1000 -p LimitMEMLOCK=infinity python3 -c "import ctypes, time; x = bytearray(b'\\x01') * ($n * 1048576); ctypes.CDLL(None).mlockall(1); time.sleep(1e6)"; echo "squeezed while Laravel serves: $n MB taken"
    until grep -q 'asked again' "$W/out-$2" || ! kill -0 $w 2> /dev/null; do sleep 0.2; done; systemctl stop squeeze; wait $w; r=$?; grep -E 'memory available|^STOP|^CHANGE|asked again|FAILED|EVERYONE|INSTALLED-OK' "$W/out-$2"; [ $r = 0 ] && grep -q 'asked again' "$W/out-$2" && ! grep -qE 'FAILED|EVERYONE' "$W/out-$2" && [ "$(cat $O/SOURCE_COMMIT)" = "$SHA" ] ;;
  # بلا swap لا يُفسَح شيء: الحدُّ وحدَه يقرّر
  noswap) swapoff -a; echo "available: $(avail) MB, without swap" ;;
  # رُفض، وما يخدم كما هو
  refused) . "$W/pack-$2"; b=$(cat $O/SOURCE_COMMIT); env REMOTE_URL=$q bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < "$PK" | cut -c1-64)" < "$PK" > "$W/out-$2" 2>&1; r=$?; grep -E 'memory available|^STOP|NOT READY|NOT-INST' "$W/out-$2"; [ $r != 0 ] && grep -qE "${3:-^STOP  memory available}" "$W/out-$2" && ! grep -q "^CHANGE" "$W/out-$2" && [ "$(cat $O/SOURCE_COMMIT)" = "$b" ] ;;
  back) . "$W/pack-$2"; b=$(cat $O/SOURCE_COMMIT); bash "$WK/$SHA/install.sh" back > $W/back 2>&1; r=$?; grep -E 'memory available|^STOP|FAILED|NODE SERVES|EVERYONE|BACK-OK' $W/back; [ $r = 0 ] && grep -q '^BACK-OK' $W/back && [ "$(cat $O/SOURCE_COMMIT)" != "$b" ] ;;
  one) for _ in $(seq "${2:-1}"); do bash $O/full.sh show > $W/show; [ "$(grep -c -e '^screens: *node' -e '^ONE OWNER FOR EACH: yes' $W/show)" = 2 ] && exit 0; sleep 1; done; cat $W/show; exit 1 ;;
  room) bash /usr/local/lib/abaad-node/install.sh room ;;
  # ما عملته المهامُّ الخلفيّةُ منذ لحظة: مواعيدُ جرت وبريدٌ خرج، وأخطاؤها
  works) journalctl -u abaad-node-background --since "@$(($2 / 1000))" -o cat --no-pager > $W/bg; a=$(grep -c '"event":"schedule".*"result":"ran"' $W/bg); b=$(grep -c '"event":"job".*"result":"done"' $W/bg); e=$(grep -cE '"result":"(error|failed)"|"exit":[1-9]' $W/bg); echo "scheduled commands run: $a, letters sent: $b, errors: $e, restarts: $(systemctl show -p NRestarts --value abaad-node-background)"; [ "$a" -gt 0 ] && [ "$b" -gt 0 ] && [ "$e" = 0 ] && [ "$(systemctl show -p NRestarts --value abaad-node-background)" = 0 ] ;;
  calm) for _ in 1 2 3; do sleep 55; echo "available: $(avail) MB"; done ;;
  readings) /usr/local/sbin/abaad-node-deploy readings; r=$?; [ $r = 0 ] ;;
  sizes) for u in abaad-node abaad-node-background postgresql@16-main nginx php8.4-fpm abaad-queue; do systemctl is-active -q $u && echo "$u $(($(systemctl show -p MemoryCurrent --value $u) / 1048576))MB"; done; free -m | sed -n 2,3p; cat /proc/sys/vm/percpu_pagelist_high_fraction /sys/fs/cgroup/system.slice/abaad-node.service/memory.swap.max | tr '\n' ' '; echo ;;
  # ── واحدٌ في كلّ مرّة ──
  # نسخةٌ تُطلب في وسط التركيب: تنتظره ثمّ تُصنع
  beside) . "$W/pack-$2"; bash $O/full.sh show > $W/show; grep -q "^screens: *node" $W/show || { echo "Node does not serve: nothing is restored, the trial stops here"; exit 1; }; n=$(ls /var/backups/abaad/abaad-*.dump.cms | wc -l); (env REMOTE_URL=$q bash /usr/local/sbin/abaad-node-deploy "deploy $SHA $(sha256sum < "$PK" | cut -c1-64)" < "$PK" > "$W/out-$2" 2>&1; echo $? > $W/rc) & for _ in $(seq 300); do grep -q '^BACKUP-OK' "$W/out-$2" 2> /dev/null && ! flock -s -n /run/abaad-node-install.lock true && break; sleep 0.2; done
    t=$(date +%s); type_ "RESTORE abaad FROM $(ls /var/backups/abaad/abaad-*.dump.cms | tail -1 | sed 's/.*abaad-\(.*\)\.dump.cms/\1/')" "abaad-backup restore latest" > $W/rs 2>&1; grep -E 'FAIL' $W/rs | cut -c1-200; grep -qE 'install of Node is running|Node serves the shops' $W/rs; r1=$?
    abaad-backup create > $W/cr 2>&1; r2=$?; grep -E 'waiting|^OK abaad' $W/cr; echo "the backup waited $(($(date +%s) - t))s"; wait; r3=$(cat $W/rc); grep -E 'INSTALLED-OK|STOP' "$W/out-$2"; [ $r1 = 0 ] && [ $r2 = 0 ] && [ "$r3" = 0 ] && grep -q waiting $W/cr && [ "$(ls /var/backups/abaad/abaad-*.dump.cms | wc -l)" = $((n + 2)) ] ;;
  # تحريرُ الذاكرة والرجوعُ يُطلبان ونسخةٌ تُصنع (قفلُها مشترَك): الأوّلُ يُردّ، والرجوعُ ينتظر
  duringbackup) . "$W/pack-$2"; (flock -s /run/abaad-node-install.lock sleep 12) & sleep 0.5; bash /usr/local/lib/abaad-node/install.sh room > $W/rm 2>&1; a=$?; tail -1 $W/rm; t=$(date +%s); bash "$WK/$SHA/install.sh" back > $W/back 2>&1; b=$?; grep -E 'waiting|BACK-OK' $W/back; w=$(($(date +%s) - t)); wait; [ $a != 0 ] && grep -q 'a backup or a restore, is running' $W/rm && [ $b = 0 ] && [ $w -ge 10 ] ;;
  # ── النسخةُ وسلامتُها وNode ──
  backup) rows > $W/rows.before; abaad-backup create | tail -1; ls -la /var/backups/abaad | tail -3 | cut -c20-; abaad-backup verify latest --decrypt; r=$?; [ $r = 0 ] ;;
  # الأداةُ لا تبدأ والحملُ فوق حدّها، وهو يُقرأ منها: يُنتظر أن يهدأ دونه (ثلاثَ دقائق على الأكثر)، ويُطلب مرّةً واحدة
  restoretest) m=$(sed -n 's/^START_LOAD_PCT=//p' /usr/local/sbin/abaad-backup); for _ in $(seq 36); do awk -v m="$m" '{exit !($1 * 100 < m - 10)}' /proc/loadavg && break; sleep 5; done; echo "load $(cut -d' ' -f1 /proc/loadavg)"; abaad-backup restore-test latest > $W/rt 2>&1; r=$?; tail -4 $W/rt | cut -c1-260; [ $r = 0 ] && grep -q 'invariants=clean' $W/rt ;;
  daily) abaad-backup-daily.sh > $W/daily 2>&1; r=$?; tail -2 $W/daily | cut -c1-200; cat /var/log/abaad-backup.status ;;
  stamp) ls /var/backups/abaad/abaad-*.dump.cms | tail -1 | sed 's/.*abaad-\(.*\)\.dump.cms/\1/' ;;
  restorerefused) type_ "RESTORE abaad FROM $2" "abaad-backup restore $2" > $W/rs 2>&1; grep FAIL $W/rs | cut -c1-220; grep -q 'Node serves the shops' $W/rs && [ ! -s /var/lib/abaad-backup/restore.state ] ;;
  fullback) bash $O/full.sh back | tail -1; bash $O/full.sh show > $W/show; head -2 $W/show; grep -q '^screens: *laravel' $W/show && grep -q 'ONE OWNER FOR EACH: yes' $W/show ;;
  restore) type_ "RESTORE abaad FROM $2" "abaad-backup restore $2" > $W/rs 2>&1; grep -aE '6/6|FAIL|migrations' $W/rs | cut -c1-240; grep -aq '6/6 DONE' $W/rs ;;
  # وبين الاستعادة وresume: لا تركيبَ ولا تحريرَ ذاكرة
  pending) bash /usr/local/lib/abaad-node/install.sh room > $W/rm 2>&1; cat $W/rm; . $W/pack-two; bash "$WK/$SHA/install.sh" back > $W/back 2>&1; r=$?; grep -E 'STOP|BACK' $W/back; [ $r != 0 ] && [ -s /var/lib/abaad-backup/restore.state ] && ! systemctl is-active -q abaad-node-background && ! systemctl is-active -q abaad-queue && bash $O/full.sh show > $W/show && grep '^screens: *laravel' $W/show ;;
  resume) type_ "RESUME abaad" "abaad-backup resume" > $W/rs 2>&1; grep -aE 'FAIL|are on|pending' $W/rs | cut -c1-240; grep -aq 'the site and the queue are on' $W/rs ;;
  samerows) rows > $W/rows.after; diff $W/rows.before $W/rows.after > $W/rows.diff; r=$?; echo "$(wc -l < $W/rows.after) tables compared, $(grep -c '^>' $W/rows.diff) differ"; head -6 $W/rows.diff; [ $r = 0 ] && [ "$(wc -l < $W/rows.after)" -gt 100 ] ;;
  fullgo) NEED_MB=250 bash $O/full.sh go | grep -E 'STOP|FULL|FAILED|memory' ; bash $O/full.sh show > $W/show; head -1 $W/show; grep -q '^screens: *node' $W/show ;;
  opens) install -m 600 /home/drill/backup-key.pem $W/ok.pem; f=$(ls /var/backups/abaad/abaad-*.dump.cms | tail -1); openssl cms -decrypt -inform DER -in "$f" -inkey $W/ok.pem -binary 2> /dev/null | pg_restore -l 2> /dev/null | grep -c 'TABLE DATA'; rm -f $W/ok.pem ;;
  logs) for f in $W/out-* $W/back $W/rs $W/cr $W/rt; do echo "## $f"; tail -25 "$f" 2> /dev/null; done; journalctl -b -u 'abaad-*' --no-pager -o short-iso | grep -v '"event":"\(job\|schedule\)"' | tail -40; journalctl -k --no-pager | grep -iE 'oom|killed' | tail -10 ;;
  *) exit 2 ;;
esac
