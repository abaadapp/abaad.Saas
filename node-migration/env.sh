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
# ── حارس الفتحة (slot) ──────────────────────────────────────────────────────────────────────────
# ‎.slot‎ (في ‎.gitignore‎) يسجّل قاعدة ومنفذَي المسار الذي بناه setup.sh في هذا المجلّد. غير المضبوط من المتغيّرات يُحمَّل منه (فيُحلّ
# المجلّد على فتحته دائمًا لا على الافتراضيّ abaad_poc_t4)؛ والمضبوط المخالِف له يُرفض: `source env.sh` يعيد 1 والسكربتات تتوقّف (`|| exit 1`).
_slot_err() { echo "slot-guard: $*" >&2; }
_slot_ok=1
if [ -f "$POC/.slot" ]; then
  for _k in ABAAD_POC_DB ABAAD_LARAVEL_PORT ABAAD_NODE_PORT; do
    _want=$(grep -E "^${_k}=" "$POC/.slot" | tail -1 | cut -d= -f2-)
    eval "_cur=\${$_k:-}"
    if [ -z "$_cur" ]; then export "$_k=$_want"
    elif [ "$_cur" != "$_want" ]; then _slot_err "$_k=$_cur يخالف فتحة هذا المجلّد ($POC/.slot: $_want) — ارفض التشغيل. أزل المتغيّر أو شغّل من مجلّد فتحتك."; _slot_ok=0; fi
  done
fi
unset _k _want _cur
export ABAAD_POC_DB="${ABAAD_POC_DB:-abaad_poc_t4}"
export ABAAD_LARAVEL_PORT="${ABAAD_LARAVEL_PORT:-8000}"
export ABAAD_NODE_PORT="${ABAAD_NODE_PORT:-3333}"
[ -f "$POC/secrets/pg-password.txt" ] && export PGPASSWORD="$(cat "$POC/secrets/pg-password.txt")"
export PGHOST=127.0.0.1 PGPORT=54329 PGUSER=abaad_poc PGDATABASE="$ABAAD_POC_DB"
# مطابقة ملفّات البيئة المبنيّة للفتحة: قاعدة Laravel ومنفذه ومنفذ AdonisJS (تُكتب مرّةً عند setup.sh، فلو تغيّر المتغيّر بعدها اختلط المساران)
_envval() { grep -E "^$2=" "$1" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"'"'"' '; }
if [ -f "$POC/laravel-ref/.env" ]; then
  _db=$(_envval "$POC/laravel-ref/.env" DB_DATABASE); _url=$(_envval "$POC/laravel-ref/.env" APP_URL); _lp=$(echo "$_url" | sed -E 's#^https?://[^:/]+:([0-9]+).*#\1#')
  [ "$_db" = "$ABAAD_POC_DB" ] || { _slot_err "laravel-ref/.env: DB_DATABASE=$_db ولا يطابق ABAAD_POC_DB=$ABAAD_POC_DB"; _slot_ok=0; }
  [ "$_lp" = "$ABAAD_LARAVEL_PORT" ] || { _slot_err "laravel-ref/.env: منفذ APP_URL=$_lp ولا يطابق ABAAD_LARAVEL_PORT=$ABAAD_LARAVEL_PORT"; _slot_ok=0; }
fi
if [ -f "$POC/server/.env" ]; then
  _np=$(_envval "$POC/server/.env" PORT)
  [ "$_np" = "$ABAAD_NODE_PORT" ] || { _slot_err "server/.env: PORT=$_np ولا يطابق ABAAD_NODE_PORT=$ABAAD_NODE_PORT"; _slot_ok=0; }
fi
unset _db _url _lp _np
if [ "$_slot_ok" != 1 ]; then unset _slot_ok; return 1 2>/dev/null || exit 1; fi
unset _slot_ok
# ط0: Node يسجّل (الطريقة، نمط المسار، الحالة، سبب 501) لكلّ طلبٍ على مسارٍ مسجَّل؛ خطوات run-all تقتطع شريحتها وتُدخلها في manifest/status.json.
# يُصدَّر هنا (لا في servers.sh وحده) لأنّ سكربتات الخطوات (t3/run.sh…) تُقلع Node بنفسها.
mkdir -p "$POC/results/evidence" 2>/dev/null
export MANIFEST_EVIDENCE_FILE="${MANIFEST_EVIDENCE_FILE-$POC/results/evidence/node-hits.jsonl}"
