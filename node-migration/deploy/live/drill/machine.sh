#!/bin/bash
# جهازٌ مؤقّتٌ على GitHub Actions يصير كخادم الإنتاج اليوم: Laravel مركَّب، وNode يخدم بالطريقة القديمة. بياناتٌ اصطناعيّة، ولا شيءَ يخرج منه.
#   sudo bash machine.sh <المستودع> <حزمةٌ مبنيّة: مجلّد>
set -euo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || { echo "only on a throwaway GitHub machine, as root"; exit 1; }
R="$1"; B="$2"; A=/var/www/abaad; N=/opt/abaad-node; HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
systemctl disable --now apache2 2> /dev/null || true; systemctl enable --quiet postgresql nginx; systemctl start postgresql; sed -i "s/^timezone.*/timezone = 'UTC'/" /etc/postgresql/16/main/postgresql.conf; systemctl restart postgresql
P=$(openssl rand -hex 16); KEY="base64:$(openssl rand -base64 32)"; (cd /tmp && runuser -u postgres -- psql -q -v ON_ERROR_STOP=1 -c "create role abaad login password '$P'" -c "create database abaad owner abaad encoding 'UTF8' template template0")
q() { PGPASSWORD="$P" psql -h 127.0.0.1 -U abaad -d abaad -X -q -v ON_ERROR_STOP=1 "$@"; }
HASH=$("$B/runtime/node" -e 'const b=require(process.argv[1]+"/app/node_modules/bcryptjs");console.log(b.hashSync("test-only",4).replace(/^\$2[ab]/,"$2y"))' "$B")
q -f "$R/node-migration/tests/world/schema.sql" > /dev/null
{ echo 'set session_replication_role = replica;'; HASH="$HASH" perl -pe 's/\@PASSWORD\@/$ENV{HASH}/g' "$R/node-migration/tests/world/world.sql"; echo "update public.businesses set starts_at = current_date - 365, ends_at = current_date + 365; analyze;"; } > /tmp/world.sql
chmod 644 /tmp/world.sql; (cd /tmp && runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -d abaad -f /tmp/world.sql > /dev/null)
# Laravel كما هو على الخادم
mkdir -p /var/www; cp -a "$R" "$A"; rm -rf "${A:?}/node_modules" "${A:?}/node-migration" "${A:?}/.git"; mkdir -p "$A/storage/app/public" "$A/storage/app/private" "$A/storage/framework/"{cache,sessions,views} "$A/storage/logs" "$A/public/build"; echo '{"resources/css/app.css":{"file":"assets/a.css","src":"resources/css/app.css","isEntry":true},"resources/js/app.tsx":{"file":"assets/a.js","src":"resources/js/app.tsx","isEntry":true}}' > "$A/public/build/manifest.json"
cat > "$A/.env" <<X
APP_NAME=Abaad
APP_ENV=production
APP_DEBUG=false
APP_KEY=$KEY
APP_URL=https://app.abaadapp.om
APP_LOCALE=ar
BCRYPT_ROUNDS=12
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=abaad
DB_USERNAME=abaad
DB_PASSWORD=$P
SESSION_DRIVER=database
SESSION_LIFETIME=120
CACHE_STORE=database
QUEUE_CONNECTION=database
FILESYSTEM_DISK=local
MAIL_MAILER=smtp
MAIL_HOST=127.0.0.1
MAIL_PORT=2525
MAIL_FROM_ADDRESS=no-reply@example.test
MAIL_FROM_NAME=Abaad
META_WHATSAPP_APP_ID=
META_WHATSAPP_APP_SECRET=
META_GRAPH_URL=http://127.0.0.1:9
INSTAGRAM_UNIFIED_GRAPH_URL=http://127.0.0.1:9
GOOGLE_BUSINESS_CLIENT_ID=
POS_PRINTING_AUDIT_ENABLED=true
IMAGES_BACKFILL=true
IMAGES_BACKLOG=true
X
# العالمُ المصطنع بلا سجلّ ترحيلات، وفي الإنتاج سجلُّها كاملٌ بما في مجلّد Laravel: بدونه تقول artisan وأداةُ الاستعادة إنّها كلَّها معلّقة
ls -1 "$R"/database/migrations/*.php | sed "s#.*/##; s/\\.php\$//; s/.*/insert into migrations (migration, batch) select '&', 1 where not exists (select 1 from migrations where migration = '&');/" | q > /dev/null
chown -R www-data:www-data "$A"; chmod 640 "$A/.env"; ln -sfn "$A/storage/app/public" "$A/public/storage"
as() { (cd "$A" && runuser -u www-data -- php artisan "$@"); }; as config:cache --quiet
sed '/^\[Unit\]/,$!d' "$R/deploy/abaad-queue.service.example" > /etc/systemd/system/abaad-queue.service; systemctl daemon-reload; systemctl enable --now --quiet abaad-queue
echo '* * * * * www-data cd /var/www/abaad && php artisan schedule:run >> /dev/null 2>&1' > /etc/cron.d/abaad; chmod 644 /etc/cron.d/abaad; systemctl enable --now cron
# nginx بشكل ملفّ الخادم. وعلى 127.0.0.1 وحده: على بعض أجهزة GitHub برنامجٌ لها (outbound-proxy) يشغل 127.0.0.2:443
openssl req -x509 -newkey rsa:2048 -nodes -days 60 -subj /CN=app.abaadapp.om -addext subjectAltName=DNS:app.abaadapp.om -keyout /etc/ssl/private/drill.key -out /etc/ssl/certs/drill.crt 2> /dev/null; cp /etc/ssl/certs/drill.crt /usr/local/share/ca-certificates/drill.crt; update-ca-certificates > /dev/null 2>&1
cat > /etc/nginx/sites-available/abaad <<'X'
server {
    listen 127.0.0.1:443 ssl http2;
    server_name app.abaadapp.om;
    ssl_certificate /etc/ssl/certs/drill.crt;
    ssl_certificate_key /etc/ssl/private/drill.key;
    root /var/www/abaad/public;
    index index.php;
    client_max_body_size 50M;
    location / { try_files $uri $uri/ /index.php?$query_string; }
    location ~ \.php$ {
        include fastcgi_params;
        fastcgi_pass unix:/run/php/php8.4-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        fastcgi_buffer_size 32k;
        fastcgi_buffers 16 16k;
    }
}
X
sed -i "s/listen 127.0.0.1:443/listen ${LISTEN:-127.0.0.1:443}/" /etc/nginx/sites-available/abaad; ln -sfn ../sites-available/abaad /etc/nginx/sites-enabled/abaad; rm -f /etc/nginx/sites-enabled/default; nginx -t -q; systemctl restart nginx php8.4-fpm || { echo "who holds the ports:"; ss -ltnp "( sport = :443 or sport = :80 )"; exit 1; }
grep -q app.abaadapp.om /etc/hosts || echo '127.0.0.1 app.abaadapp.om' >> /etc/hosts
for p in health login admin/orders; do echo "Laravel /$p: $(curl -s -o /tmp/lar.html -w '%{http_code}' https://app.abaadapp.om/$p)"; done; [ "$(curl -s -o /dev/null -w '%{http_code}' https://app.abaadapp.om/login)" = 200 ] || { curl -s https://app.abaadapp.om/health; tail -c 1500 "$A/storage/logs/"*.log; }
mkdir -p /var/backups/abaad; touch /var/backups/abaad/abaad-drill.dump.cms; echo "OK drill" > /var/log/abaad-backup.status
# Node بالطريقة القديمة، بأدواتها هي
cp -a "$B" "$N"; bash "$N/install.sh" install; systemctl start abaad-node
for _ in $(seq 60); do [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3333/login)" = 200 ] && break; sleep 1; done
bash "$N/full.sh" go | tail -8; bash "$N/full.sh" show | grep -q 'ONE OWNER FOR EACH: yes'
echo "MACHINE-OK: as production is today"
