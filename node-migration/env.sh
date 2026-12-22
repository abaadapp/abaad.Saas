# بيئة مسار تحويل Node.js — تُستورد (source) ولا تُنفَّذ. كلّ شيء محلّيّ ومعزول: 127.0.0.1 فقط.
#   ABAAD_POC_DB   اسم قاعدة التجربة (الافتراضيّ abaad_poc_t4)
#   ABAAD_LARAVEL_PORT  منفذ Laravel المرجعيّ (الافتراضيّ 8000)
#   ABAAD_NODE_PORT     منفذ AdonisJS (الافتراضيّ 3333)
#   (لكلّ مسارٍ متوازٍ: مجلّد عمل git خاصّ + قاعدة + منفذان — انظر README «تشغيل أكثر من مسار بالتوازي»)
#   PGBIN          مجلّد برامج PostgreSQL 16 (يُكتشف من Homebrew إن لم يُحدَّد)
POC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export POC
# Node من مجلّد runtime/ إن وُجد (لا يغيّر إصدار الجهاز)، وإلّا Node الجهاز (≥ 24)
for d in "$POC"/runtime/node-*/bin; do [ -d "$d" ] && export PATH="$d:$PATH"; done
if [ -z "${PGBIN:-}" ]; then
  for d in /opt/homebrew/opt/postgresql@16/bin /usr/local/opt/postgresql@16/bin /usr/lib/postgresql/16/bin; do [ -x "$d/pg_ctl" ] && PGBIN="$d" && break; done
fi
export PGBIN="${PGBIN:-}"
export ABAAD_POC_DB="${ABAAD_POC_DB:-abaad_poc_t4}"
export ABAAD_LARAVEL_PORT="${ABAAD_LARAVEL_PORT:-8000}"
export ABAAD_NODE_PORT="${ABAAD_NODE_PORT:-3333}"
[ -f "$POC/secrets/pg-password.txt" ] && export PGPASSWORD="$(cat "$POC/secrets/pg-password.txt")"
export PGHOST=127.0.0.1 PGPORT=54329 PGUSER=abaad_poc PGDATABASE="$ABAAD_POC_DB"
