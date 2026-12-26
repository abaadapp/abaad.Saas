#!/bin/bash
# تجهيزٌ مرّةً واحدة على خادم الاختبار: الإعدادُ والقاعدةُ والبذرةُ الاصطناعيّة وكلماتُ المرور. يرفض إن وُجد إعدادٌ أو قاعدةٌ من قبل.
#   bash setup.sh <عنوانُ الموقع، مثل http://127.0.0.1:3333>
# PSQL_ADMIN: كيف يُفتح psql بصلاحيّة إنشاء قاعدة (الأصل: sudo -u postgres psql)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; ROOT="$PWD"; URL="${1:?عنوان الموقع}"; URL="${URL%/}"; PSQL_ADMIN="${PSQL_ADMIN:-sudo -u postgres psql}"
E="data/laravel-ref/.env"; DB="${ABAAD_TEST_DB:-abaad_node_test}"; PORT_DB="${PGPORT:-5432}"
[ -e "$E" ] && { echo "يوجد إعدادٌ من قبل: $E"; exit 1; }
[[ "$DB" == abaad ]] && { echo "اسمُ قاعدة الإنتاج مرفوض"; exit 1; }
$PSQL_ADMIN -p "$PORT_DB" -d postgres -Atc "select 1" > /dev/null || { echo "لا يُفتح PostgreSQL على المنفذ $PORT_DB (PSQL_ADMIN=$PSQL_ADMIN)"; exit 1; }
for c in openssl psql; do command -v $c > /dev/null || { echo "ينقص: $c"; exit 1; }; done
[ "$($PSQL_ADMIN -p "$PORT_DB" -d postgres -Atc "select count(*) from pg_database where datname = '$DB'")" = 0 ] || { echo "القاعدةُ $DB موجودة؛ لا يُكتب فوقها"; exit 1; }
umask 077; P="$(openssl rand -hex 24)"; mkdir -p config
sed -e "s#^APP_KEY=.*#APP_KEY=base64:$(openssl rand -base64 32)#" -e "s#^APP_URL=.*#APP_URL=$URL#" -e "s#^DB_PASSWORD=.*#DB_PASSWORD=$P#" -e "s#^DB_DATABASE=.*#DB_DATABASE=$DB#" -e "s#^DB_USERNAME=.*#DB_USERNAME=$DB#" -e "s#^DB_PORT=.*#DB_PORT=$PORT_DB#" laravel.env.example > "$E"
cat > config/node.env <<X
TZ=UTC
NODE_ENV=production
HOST=127.0.0.1
PORT=${PORT:-3333}
LOG_LEVEL=info
APP_KEY=$(openssl rand -hex 24)
APP_URL=$URL
SESSION_DRIVER=cookie
DB_DATABASE=tmp/unused.sqlite3
ABAAD_LARAVEL_ENV=$ROOT/data/laravel-ref/.env
ABAAD_DATA_DIR=$ROOT/data
ABAAD_DB_POOL=8
ABAAD_NODE_DATABASE=$DB
T4_SESSION_OWNER=shared
C10_NODE_ENDS_SESSIONS=1
T5_PHP_UPLOAD_MAX_FILESIZE=5M
T5_PHP_POST_MAX_SIZE=48M
ABAAD_PDF_PARALLEL=1
ABAAD_PDF_PART=${ABAAD_PDF_PART:-200}
ABAAD_PDF_NICE=${ABAAD_PDF_NICE:-5}
ABAAD_PDF_IDLE_MS=${ABAAD_PDF_IDLE_MS:-20000}
ABAAD_PDF_CHROMIUM=${ABAAD_PDF_CHROMIUM:-$(command -v chromium-headless-shell || command -v chromium || command -v google-chrome || true)}
X
printf "create role %s login password '%s' connection limit 45;\ncreate database %s owner %s encoding 'UTF8' template template0;\n" "$DB" "$P" "$DB" "$DB" | $PSQL_ADMIN -p "$PORT_DB" -d postgres -v ON_ERROR_STOP=1 -q
PGPASSWORD="$P" psql -h 127.0.0.1 -p "$PORT_DB" -U "$DB" -d "$DB" -v ON_ERROR_STOP=1 -q -f seed.sql > /dev/null
set -a; . config/node.env; set +a; runtime/node tools/passwords.mjs
grep -q '^ABAAD_PDF_CHROMIUM=.' config/node.env || echo "تنبيه: لا Chromium — ملفّاتُ PDF لن تُرسم حتّى يُضبط ABAAD_PDF_CHROMIUM في config/node.env"
echo "تمّ. التشغيل: bash start.sh   ثمّ الفحص: bash start.sh check"
