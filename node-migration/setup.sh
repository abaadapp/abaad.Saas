#!/bin/bash
# يبني مساحة العمل المحلّيّة المعزولة لمسار تحويل Node.js من هذا الفرع نفسه. يُعاد تشغيله بأمان: لا يكرّر ما اكتمل.
#
#   bash node-migration/setup.sh
#   مسارٌ متوازٍ: ABAAD_POC_DB=abaad_t11 ABAAD_LARAVEL_PORT=8011 ABAAD_NODE_PORT=3411 bash node-migration/setup.sh   (من مجلّد عمل git آخر)
#
# ما يبنيه (كلّه داخل node-migration/ وكلّه في ‎.gitignore‎):
#   secrets/      كلمتا مرور عشوائيّتان جديدتان (قاعدة التجربة، ومستخدمو الاختبار) — لا تُطبعان
#   pg-data/      عنقود PostgreSQL 16 خاصّ بالتجربة على 127.0.0.1:54329 (إن لم يكن موجودًا)
#   laravel-ref/  نسخة من شيفرة Laravel في هذا الفرع (المرجع الذي يُقارَن به) + ‎.env‎ معزول + تعديلات T4C
#   server/       حزم AdonisJS، ‎.env‎ بمفتاح جديد، وبناء الواجهة
# ثمّ البذور الاصطناعيّة والثوابت المولَّدة من شيفرة Laravel.
#
# لا يتّصل بالإنتاج، ولا يثبّت شيئًا على مستوى الجهاز، ولا يستعمل بيانات حقيقيّة.
# المتطلّبات على الجهاز: PHP 8.4 + composer، Node ≥ 24 (أو ضعه في runtime/)، PostgreSQL 16 (برامجه فقط).
set -euo pipefail
export ABAAD_DOWNLOADS=1   # الحزمُ تُنزَّل؛ وما يشغّل شيفرةَ النظام بعدها خلف outbound_guard (env.sh)
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/env.sh" || exit 1
REPO="$(cd "$POC/.." && pwd)"
cd "$POC"
say() { printf '\n== %s\n' "$*"; }
[ -n "${PGBIN:-}" ] || { echo "PostgreSQL 16 غير موجود — حدّد PGBIN"; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)' || { echo "Node ≥ 24 مطلوب (أو ضعه في runtime/)"; exit 1; }

say "الأسرار (تُولَّد مرّةً واحدة، لا تُطبع)"
mkdir -p secrets results && chmod 700 secrets
for f in pg-password test-user-password; do
  [ -s "secrets/$f.txt" ] || { (umask 077; openssl rand -hex 24 > "secrets/$f.txt"); echo "created secrets/$f.txt"; }
done
source "$POC/env.sh" || exit 1
# تسجيل فتحة هذا المجلّد (قاعدة + منفذان): كلّ تشغيل لاحق يُحلّ عليها ويُرفض ما يخالفها (انظر env.sh)
[ -f "$POC/.slot" ] || printf 'ABAAD_POC_DB=%s\nABAAD_LARAVEL_PORT=%s\nABAAD_NODE_PORT=%s\n' "$ABAAD_POC_DB" "$ABAAD_LARAVEL_PORT" "$ABAAD_NODE_PORT" > "$POC/.slot"
say "PostgreSQL المعزول (127.0.0.1:54329)"
if [ ! -d pg-data ]; then
  # عنقود 54329 مشترك بين المسارات: إن كان يعمل ولا رابط pg-data هنا فالمجلّد جديد لم تُنشأ له الروابط الرمزيّة — لا تُنشئ عنقودًا ثانيًا على المنفذ نفسه
  if "$PGBIN/pg_isready" -h 127.0.0.1 -p 54329 -q; then echo "العنقود المشترك يعمل على 54329 لكن pg-data/ مفقود هنا — أنشئ الروابط الرمزيّة أوّلًا (README: تشغيل أكثر من مسار بالتوازي)"; exit 1; fi
  "$PGBIN/initdb" -D pg-data -U abaad_poc --pwfile=secrets/pg-password.txt --auth=scram-sha-256 -E UTF8 --locale=C >/dev/null
  printf "listen_addresses = '127.0.0.1'\nport = 54329\nunix_socket_directories = ''\n" >> pg-data/postgresql.conf
fi
"$PGBIN/pg_ctl" -D pg-data status >/dev/null 2>&1 || "$PGBIN/pg_ctl" -D pg-data -l results/postgres.log -w start >/dev/null
"$PGBIN/psql" -d postgres -Atc "select 1 from pg_database where datname = '$ABAAD_POC_DB'" | grep -q 1 || "$PGBIN/psql" -d postgres -Atc "create database \"$ABAAD_POC_DB\"" >/dev/null
echo "database: $ABAAD_POC_DB"

say "نسخة Laravel المرجعيّة (من شيفرة هذا الفرع)"
if [ -f laravel-ref/artisan ] && [ "$(cat laravel-ref/.source-commit 2>/dev/null)" != "$(git -C "$REPO" rev-parse HEAD)" ]; then
  # بعد مزامنة main: كان laravel-ref يبقى على الكود القديم لأنّ البناء مشروطٌ بغياب artisan. نحذف الملفّات المتتبَّعة المحذوفة ونعيد الاستخراج
  # (الأسرار .env وvendor تبقى). إن تغيّر composer.lock فاحذف laravel-ref/vendor يدويًّا قبل setup.sh؛ ويُعاد بناء الواجهة.
  old="$(cat laravel-ref/.source-commit 2>/dev/null || true)"
  if [ -n "$old" ]; then git -C "$REPO" diff --diff-filter=D --name-only "$old" HEAD -- . ':(exclude)node-migration' 2>/dev/null | while read -r f; do rm -f "laravel-ref/$f"; done; fi
  (cd "$REPO" && git archive HEAD -- . ':(exclude)node-migration') | tar -x -C laravel-ref
  git -C "$REPO" rev-parse HEAD > laravel-ref/.source-commit
  rm -rf laravel-ref/public/build laravel-ref/bootstrap/cache/*.php server/public/assets/.vite/manifest.json
fi
if [ ! -f laravel-ref/artisan ]; then
  mkdir -p laravel-ref
  # الملفّات المتتبَّعة فقط، بلا node-migration نفسه
  (cd "$REPO" && git archive HEAD -- . ':(exclude)node-migration') | tar -x -C laravel-ref
  git -C "$REPO" rev-parse HEAD > laravel-ref/.source-commit
fi
cd laravel-ref
[ -d vendor ] || composer install --prefer-dist --no-interaction --no-progress -q
if [ ! -f .env ]; then
  cp .env.example .env
  python3 - "$ABAAD_POC_DB" "$ABAAD_LARAVEL_PORT" <<'EOF'
import re, sys
p = '.env'; s = open(p, encoding='utf-8').read()
want = {
    'APP_ENV': 'local', 'APP_DEBUG': 'true', 'APP_URL': f'http://127.0.0.1:{sys.argv[2]}',
    'DB_CONNECTION': 'pgsql', 'DB_HOST': '127.0.0.1', 'DB_PORT': '54329', 'DB_DATABASE': sys.argv[1], 'DB_USERNAME': 'abaad_poc',
    'SESSION_DRIVER': 'database', 'CACHE_STORE': 'database', 'QUEUE_CONNECTION': 'sync',
    'MAIL_MAILER': 'log', 'BROADCAST_CONNECTION': 'log', 'FILESYSTEM_DISK': 'local',
    # كلّ تكاملٍ خارجيّ مطفأ في التجربة
    'WHATSAPP_INVOICE_SEND_ENABLED': 'false', 'WEBSITE_LEAD_WHATSAPP_ENABLED': 'false', 'BUSINESS_PURGE_ENABLED': 'false',
    'T4C_TEST_ROUTES': '1', 'SESSION_MERGE': '1',
    'META_GRAPH_URL': 'http://127.0.0.1:9', 'INSTAGRAM_UNIFIED_GRAPH_URL': 'http://127.0.0.1:9',
}
for k, v in want.items():
    line = f'{k}={v}'
    s, n = re.subn(rf'(?m)^#?\s*{k}=.*$', line, s, count=1)
    if not n:
        s += '\n' + line
open(p, 'w', encoding='utf-8').write(s + '\n')
EOF
  # كلمة المرور تُكتب من الملفّ مباشرةً — لا تمرّ بسطر أوامر ولا بمخرج
  python3 - <<'EOF'
import re
pw = open('../secrets/pg-password.txt').read().strip()
s = open('.env', encoding='utf-8').read()
s, n = re.subn(r'(?m)^#?\s*DB_PASSWORD=.*$', 'DB_PASSWORD=' + pw, s, count=1)
open('.env', 'w', encoding='utf-8').write(s if n else s + 'DB_PASSWORD=' + pw + '\n')
EOF
  chmod 600 .env
  php artisan key:generate --force -q
fi
cd "$POC"
python3 laravel-patches/apply.py
(outbound_guard; cd laravel-ref && php artisan migrate --force -q && echo "migrated")
if [ ! -f laravel-ref/public/build/manifest.json ]; then
  (cd laravel-ref && npm ci --no-audit --no-fund --silent && npm run build --silent >/dev/null && echo "laravel frontend built")
fi

say "AdonisJS"
cd server
[ -d node_modules ] || npm ci --no-audit --no-fund --silent
if [ ! -f .env ]; then
  (umask 077; printf 'TZ=UTC\nPORT=%s\nHOST=127.0.0.1\nNODE_ENV=development\nLOG_LEVEL=info\nAPP_KEY=%s\nAPP_URL=http://${HOST}:${PORT}\nSESSION_DRIVER=cookie\nDB_DATABASE=db.sqlite3\n' "$ABAAD_NODE_PORT" "$(openssl rand -hex 24)" > .env)
  echo "created server/.env"
fi
mkdir -p tmp
# واجهة AdonisJS تستورد من resources/js المشترك (رابط رمزيّ)، فتُحَلّ حزمها من node_modules في جذر المستودع
[ -d "$REPO/node_modules/@inertiajs/react" ] || (cd "$REPO" && npm ci --no-audit --no-fund --silent)
if [ ! -f public/assets/.vite/manifest.json ]; then
  # فشلُ البناء يوقف الإعداد — لا يُبتلع
  npx vite build > "$POC/results/adonis-vite.log" 2>&1 || { tail -20 "$POC/results/adonis-vite.log"; echo "adonis frontend build FAILED"; exit 1; }
  echo "adonis frontend built"
fi
say "قاموس الإنجليزيّة (خطوة بناء: lang/en.json → server/lang/en.json)"
node scripts/prepare-lang.mjs
cd "$POC"
unset ABAAD_DOWNLOADS; outbound_guard

say "البذور الاصطناعيّة والثوابت المولَّدة من Laravel"
php t4/seed.php
php t4/oracle.php
php t2/seed.php
php t2/oracle.php
php t3/seed.php > /dev/null
php t3/oracle.php
php t5/oracle.php > /dev/null
php t12/oracle.php > /dev/null

say "تمّ. التشغيل: bash node-migration/servers.sh start   ثمّ   bash node-migration/run-all.sh"
