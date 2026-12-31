#!/bin/bash
# داخلَ الآلة (bio.sh): أمرُ المالك نفسُه (launch.sh) بحزمةٍ حقيقيّة، على حالٍ كحال الخادم: الجداولُ مركَّبةٌ فارغة
set -uo pipefail; [ -f /etc/abaad-drill-vm ] && [ "$(id -u)" = 0 ] || exit 1
B=/home/drill/repo/.bio; H=/opt/abaad; cd /; S() { runuser -u postgres -- psql -X -At -d abaad -v ON_ERROR_STOP=1 "$@"; }
export MIN_ADDRESSES="${ADDR:-10}" MAX_TOP="${TOP:-90}"
case "$1" in
  tables) { echo 'set role abaad;'; cat $B/up.sql; } | S -f - | tail -1; S -c "select count(*) || ' tables of the page, of ' || string_agg(distinct tableowner, ',') from pg_tables where tablename like 'bio\_%'" ;;
  install) bash $B/launch.sh install $B/bio.txz "$(cat $B/sum)" ;;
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
