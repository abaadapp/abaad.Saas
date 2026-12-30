#!/usr/bin/env bash
# Starts Abaad on http://127.0.0.1:8090 with invented demo data, for checks in a browser. Cloud session only.
#
#   bash .claude/skills/verify/scripts/demo-server.sh start [--fresh]     # --fresh rebuilds the demo database
#   bash .claude/skills/verify/scripts/demo-server.sh stop
#
# `php artisan serve` does not hand shell variables to its workers, so every setting it needs is in .env.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
PORT=8090; PIDFILE=storage/logs/demo-server.pid; DB=database/database.sqlite
export PATH=/opt/abaad-harness/php/bin:/opt/abaad-harness/composer/bin:$PATH
unset DB_CONNECTION DB_DATABASE DB_HOST DB_PORT DB_USERNAME DB_PASSWORD DB_URL APP_ENV || true

stop() { [ -f "$PIDFILE" ] || return 0; pkill -P "$(cat "$PIDFILE")" 2>/dev/null || true; kill "$(cat "$PIDFILE")" 2>/dev/null || true; rm -f "$PIDFILE"; }
case "${1:-}" in
  stop) stop; echo stopped; exit 0 ;;
  start) ;;
  *) echo "usage: $0 start [--fresh] | stop"; exit 2 ;;
esac
[ "${CLAUDE_CODE_REMOTE:-}" = true ] || { echo "Cloud session only: --fresh would replace a laptop's own database/database.sqlite."; exit 1; }
[ -f vendor/autoload.php ] && [ -f .env ] || { echo "Run cloud-setup.sh first."; exit 1; }
grep -qx 'APP_ENV=local' .env && grep -qx 'DB_CONNECTION=sqlite' .env || { echo ".env is not the local SQLite one: refused."; exit 1; }
# No mail provider and no outside call from a demo.
sed -i "s#^APP_URL=.*#APP_URL=http://127.0.0.1:$PORT#; s#^MAIL_MAILER=.*#MAIL_MAILER=log#" .env
stop
if [ "${2:-}" = --fresh ] || [ ! -s "$DB" ]; then
  : > "$DB"
  php artisan migrate --force --quiet
  php artisan db:seed --class=DemoSeeder --force --quiet
  # SeedData gives the first shop the status «معطل», so /demo-login/admin is refused. Opened here, in this throwaway file
  # only, on the largest plan so that every section shows.
  DEMO_DB="$DB" php <<'PHP'
<?php
$d = new PDO('sqlite:'.getenv('DEMO_DB'));
$d->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$plan = $d->query('select id from plans order by monthly_price desc limit 1')->fetchColumn();
$d->exec("update businesses set status = 'نشط', plan_id = $plan where id = 1");
$d->exec("update subscriptions set status = 'نشط', plan_id = $plan, ends_at = '2099-01-01 00:00:00' where business_id = 1");
PHP
fi
[ -e public/storage ] || php artisan storage:link --quiet
PHP_CLI_SERVER_WORKERS=4 nohup php artisan serve --host=127.0.0.1 --port=$PORT --no-reload > storage/logs/demo-server.log 2>&1 &
echo $! > "$PIDFILE"
for _ in $(seq 1 30); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/up" 2>/dev/null && break; sleep 0.5; done
curl -fsS -o /dev/null "http://127.0.0.1:$PORT/up" || { tail -5 storage/logs/demo-server.log; exit 1; }
echo "ready: http://127.0.0.1:$PORT  sign in: /demo-login/{super-admin,admin,pos}"
