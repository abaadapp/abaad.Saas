#!/bin/bash
# داخلَ الآلة (bio.sh): أمرُ المالك نفسُه (launch.sh) بحزمةٍ حقيقيّة، على حالٍ كحال الخادم: الجداولُ مركَّبةٌ فارغة
set -uo pipefail; [ -f /etc/abaad-drill-vm ] && [ "$(id -u)" = 0 ] || exit 1
B=/home/drill/repo/.bio; H=/opt/abaad; cd /; S() { runuser -u postgres -- psql -X -At -d abaad -v ON_ERROR_STOP=1 "$@"; }
[ "$1" != install ] || exec bash $B/launch.sh install $B/bio.txz "$(cat $B/sum)"
export MIN_ADDRESSES="${ADDR:-10}" MAX_TOP="${TOP:-90}"
U=$B/update.sh; J() { S -c "insert into failed_jobs (uuid, connection, queue, payload, exception, failed_at) values ('drill-failed', 'database', 'default', '{}', 'x', now())"; }
case "$1" in
  u-install) bash $U install ;; u-back) bash $U back ;; u-check) bash $U check ;;
  # من مجلّده وباسمه وحدَه، كما قد يكتبه المالك
  u-relative) cd $B && bash update.sh check ;;
  u-failed) J; bash $U install; r=$?; S -c "delete from failed_jobs where uuid = 'drill-failed'"; exit $r ;;
  u-spoiled) cp $B/main.txz /tmp/m; printf x >> $B/main.txz; bash $U install; r=$?; cp /tmp/m $B/main.txz; exit $r ;;
  visits) S -c "select coalesce(sum(count), 0) || ' in ' || count(*) || ' rows' from bio_visits" ;;
  draft) S -c "select md5(draft::text) from bio_pages where handle = 'drill-a'" ;;
  hole) S -c "select to_regclass('public.bio_visits') is not null" ;;
  swap) fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile > /dev/null && swapon /swapfile && free -m | sed -n '1,3p' ;;
  seed) S -f - < /home/drill/repo/node-migration/deploy/live/drill/mix-seed.sql ;;
  shops) S -f - < /home/drill/repo/node-migration/deploy/live/drill/mix-shops.sql ;;
  # ذاكرةٌ مقفلةٌ لا تنتقل إلى swap: يبقى المتاحُ دون المطلوب ولو نقلت النواةُ غيرَها
  tight) for _ in 1 2 3 4 5 6; do a=$(awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo); n=$((a - $2)); [ $n -gt 5 ] || break; systemd-run --quiet --collect -p OOMScoreAdjust=-1000 -p LimitMEMLOCK=infinity --unit="tight-$RANDOM" python3 -c "import ctypes, time; x = bytearray(b'\\x01') * ($n * 1048576); ctypes.CDLL(None).mlockall(1); time.sleep(1e6)"; sleep 4; done; echo "available: $(awk '/^MemAvailable/{print int($2/1024)}' /proc/meminfo) MB (asked $2)" ;;
  loose) systemctl stop 'tight-*'; sleep 2 ;;
  # ما يجب أن يوقفه
  pending) mkdir -p /var/lib/abaad-backup; echo phase=verified > /var/lib/abaad-backup/restore.state; bash $B/launch.sh install $B/bio.txz "$(cat $B/sum)"; r=$?; rm -f /var/lib/abaad-backup/restore.state; exit $r ;;
  removing) (exec -a 'bash php-exit.sh packages' sleep 40) & w=$!; sleep 0.5; bash $B/launch.sh install $B/bio.txz "$(cat $B/sum)"; r=$?; kill $w; exit $r ;;
  locked) mkdir -p /root/abaad-node-deploy; flock -o /root/abaad-node-deploy/lock sleep 6 & sleep 0.5; bash $B/launch.sh install $B/bio.txz "$(cat $B/sum)"; r=$?; wait; exit $r ;;
  failedjob) S -c "insert into failed_jobs (uuid, connection, queue, payload, exception, failed_at) values ('drill-failed', 'database', 'default', '{}', 'x', now())"; bash $B/launch.sh install $B/bio.txz "$(cat $B/sum)"; r=$?; S -c "delete from failed_jobs where uuid = 'drill-failed'"; exit $r ;;
  tables) { echo 'set role abaad;'; cat $B/up.sql; } | S -f - | tail -1; S -c "select count(*) || ' tables of the page, of ' || string_agg(distinct tableowner, ',') from pg_tables where tablename like 'bio\_%'" ;;
  wrong) bash $B/launch.sh install $B/bio.txz "$(printf '0%.0s' {1..64})" ;;
  open1) ADDR=1; MIN_ADDRESSES=1 MAX_TOP=100 bash $B/launch.sh open ;;
  open | close | back | show) bash $B/launch.sh "$1" ;;
  env) stat -c '%U:%G %a' "$(readlink -f $H/current/data/laravel-ref/.env)"; sed 's/^BIO_OPEN=true$//' "$(readlink -f $H/current/data/laravel-ref/.env)" | grep . | sha256sum | cut -c1-16 ;;
  grant) S -c "update users set permissions = '[\"pos\",\"bio\",\"dashboard\",\"bio.configure\"]' where email = 'accountant_a@poc.test'; update users set permissions = '[\"pos\"]' where email = 'cashier_a@poc.test'" ;;
  granted) S -c "select permissions from users where email = 'accountant_a@poc.test'" ;;
  rows) S -c "select (select count(*) from bio_pages) || ' pages, ' || (select count(*) from bio_versions) || ' versions'" ;;
  installed) cat $H/current/SOURCE_COMMIT ;;
  db) ls $H/db ;;
  readings) /usr/local/sbin/abaad-node-deploy readings ;;
  php) pgrep -c php-fpm; ls /var/www/abaad/artisan ;;
esac
