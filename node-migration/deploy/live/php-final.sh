#!/bin/bash
# الحذفُ النهائيّ لما حفظه php-exit.sh على الخادم (كودُ Laravel وحزمُ PHP)، بيد المالك من جهازه. لا رجوعَ بعده إلا من النسخة المشفّرة على هذا الجهاز.
#   bash php-final.sh check  <مجلّد النسخة>     يقارن كلَّ ملفٍّ محفوظٍ ببصمته في النسخة، ويفحص الخادم. لا يحذف شيئًا
#   bash php-final.sh delete <مجلّد النسخة>     الفحصُ نفسُه، ثمّ يسأل، ثمّ يحذف المجلّدَ المحفوظَ وحدَه، ثمّ يفحص الموقع
# ملفٌّ واحدٌ ليس في النسخة بعينه يمنع الحذف. والمستثنى: node_modules (تُبنى من جديد) و‎.git (على GitHub، ويُفحص أنّ كلَّ ما فيه مدفوع) وسجلّاتُ الأداة.
# متوافقٌ مع bash 3.2 في macOS. لا يُكتب شيءٌ من محتوى النسخة على القرص: تُفكّ في الأنبوب، وتُحفظ البصماتُ والأسماءُ وحدَها، ثمّ تُمحى
set -uo pipefail
umask 077; export LC_ALL=C
HOST="${ABAAD_SSH_HOST:-abaad-root}"; SSH="${SSH_BIN:-ssh}"; SSL="${OPENSSL_BIN:-/usr/bin/openssl}"; ITER="${ABAAD_ITER:-600000}"; PY="${PYTHON_BIN:-/usr/bin/python3}"; REPO="${ABAAD_REPO:-$HOME/abaadapp/abaad-wt-exit}"; T=""; MASTER=0
die() { printf 'STOP  %s\n' "$*"; exit 1; }
clean() { local r=$?; [ "$MASTER" = 1 ] && "$SSH" -o ControlPath="$T/s" -O exit "$HOST" > /dev/null 2>&1; [ -z "$T" ] || rm -rf "${T:?}"; exit $r; }
MODE="${1:-}"; D="${2:-}"; case "$MODE" in check | delete) ;; *) sed -n '3,4p' "$0"; exit 1 ;; esac
[ -f "$D/files.tar.gz.enc" ] && [ -f "$D/SHA256SUMS" ] && [ -f "$D/VERIFIED" ] || die "not a proven copy: $D"
trap clean EXIT; trap 'exit 130' INT TERM HUP
T=$(mktemp -d /tmp/abf.XXXXXX) || die "no temporary folder"

read -r -d '' LISTER <<'PY'
import sys, tarfile, hashlib
n = 0; seen = {}
with tarfile.open(fileobj=sys.stdin.buffer, mode='r|gz') as t:
    for m in t:
        p = m.name.lstrip('./')
        if '\n' in p or '\t' in p: continue
        if m.isreg():
            h = hashlib.sha256(); f = t.extractfile(m)
            for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
            seen[p] = h.hexdigest()
        elif m.issym(): seen[p] = 'L:' + hashlib.sha256(m.linkname.encode('utf8', 'surrogateescape')).hexdigest()
        elif m.islnk() and m.linkname.lstrip('./') in seen: seen[p] = seen[m.linkname.lstrip('./')]
        else: continue
        if p.startswith(('var/www/abaad/', 'etc/', 'usr/local/bin/', 'root/abaad-php-exit/')) and not p.startswith('var/www/abaad/storage/'):
            sys.stdout.buffer.write(('%s\t%s\n' % (seen[p], p)).encode('utf8', 'surrogateescape')); n += 1
while sys.stdin.buffer.read(1 << 18): pass
sys.stdout.buffer.write(b'LIST-END\t%d\n' % n)
PY

# ── على الخادم. تصله القائمةُ على stdin، وهو وسيط ──
read -r -d '' REMOTE <<'SERVER'
set -uo pipefail; umask 077; export LC_ALL=C; cd /; trap '' HUP
K=/root/abaad-php-exit; A=/var/www/abaad; H=/opt/abaad; LIVE=/usr/local/lib/abaad-node/live.sh; HOST=app.abaadapp.om; bad=0
ck() { if [ "$1" = 0 ]; then echo "OK    $2"; else echo "STOP  $2"; bad=1; fi; }
exec 7> /run/abaad-node-install.lock; flock -n 7 || { echo "STOP  an install, a backup or a restore is running. Nothing was changed"; exit 1; }
mkdir -p /root/abaad-node-deploy; exec 8>> /root/abaad-node-deploy/lock; flock -n 8 || { echo "STOP  an install is running. Nothing was changed"; exit 1; }
L=$(mktemp) || exit 1; trap 'rm -f "$L"' EXIT; cat > "$L"; [ "$(tail -1 "$L" | cut -f1)" = LIST-END ] && [ "$(tail -1 "$L" | cut -f2)" = "$(($(wc -l < "$L") - 1))" ] && [ "$(wc -l < "$L")" -gt 1000 ] || { echo "STOP  the list of the copy did not arrive whole. Nothing was changed"; exit 1; }
[ -e "$K" ] || { echo "NOTHING-KEPT: the kept folder is not here"; exit 0; }
site() { curl -sk --noproxy '*' -o /dev/null -m 20 --resolve "$HOST:443:127.0.0.1" -w '%{http_code}' "https://$HOST$1"; }
image() { local f; f=$(find "$A/storage/app/public" -type f \( -name '*.webp' -o -name '*.jpg' -o -name '*.png' \) -print -quit 2> /dev/null); [ -z "$f" ] && echo 200 || site "/storage/$(sed "s#^$A/storage/app/public/##; s# #%20#g" <<< "$f")"; }
running() { local u; for u in $(systemctl list-units --type=service --state=running --no-legend --plain 'abaad-web@*' abaad-worker.service abaad-watch.service nginx.service 'postgresql@*' cron.service | awk '{print $1}'); do echo "$u $(systemctl show -p MainPID --value "$u")"; done | sort; }
whole() {
  local i r; for i in 1 2 3 4 5; do r="$(site /health) $(site /login) $(site /admin/orders) $(image)"; [ "$r" = '200 200 302 200' ] && break; sleep 2; done; [ "$r" = '200 200 302 200' ]; ck $? "the site: health, login, orders, an image ($r)"
  nginx -t -q 2> /dev/null; ck $? "nginx reads its settings"; bash "$LIVE" show | grep -q '^ONE OWNER FOR EACH: yes'; ck $? "one owner for each"; bash "$LIVE" can-read > /dev/null 2>&1; ck $? "Node reads the database"; }
[ -d "$K" ] && [ ! -L "$K" ] && ! mountpoint -q "$K" && [ "$(stat -c '%u %d' "$K")" = "0 $(stat -c %d /root)" ]; ck $? "the kept folder is a plain folder of root"
[ -z "$(dpkg-query -W -f='${db:Status-Abbrev}\n' 'php*' 2> /dev/null | grep '^.i')" ] && [ -z "$(ps -eo comm= | grep '^php')" ] && [ ! -e "$A/artisan" ]; ck $? "PHP and Laravel are out already; what is here is the kept copy alone"
[ -f "$A/.env" ] && [ -d "$A/storage/app" ] && [ -d "$A/public" ]; ck $? ".env, storage and public are in their place, outside it"
[ ! -e "$H/PAUSED" ] && [ ! -s /var/lib/abaad-backup/restore.state ]; ck $? "nothing is paused, and no restore is in the middle"
t=$(readlink -f "$H/previous" 2> /dev/null); [ -n "$t" ] && [ -d "$t" ] && (cd "$t" && nice -n 19 sha256sum -c --quiet SHA256SUMS > /dev/null 2>&1); ck $? "the way back of Node does not need it, and is whole ($(basename "${t:-none}"))"
x=$({ nginx -T 2> /dev/null; grep -rhsI '' /etc/systemd/system /etc/cron.d /etc/crontab /var/spool/cron /etc/cron.daily /etc/cron.hourly /etc/cron.weekly /etc/cron.monthly /etc/logrotate.d /etc/sudoers.d /usr/local/sbin /usr/local/bin /usr/local/lib "$H/config"; } | grep -v '^[[:space:]]*#' | grep -cF "$K"); [ "$x" = 0 ]; ck $? "no live setting names it ($x)"
x=$(find /etc /opt /usr/local /srv /home /var/www /root -xdev -path "$K" -prune -o -type l -printf '%l\n' 2> /dev/null | grep -cE "^$K(/|\$)"); [ "$x" = 0 ]; ck $? "no link leads into it ($x)"
x=$(for p in /proc/[0-9]*; do { readlink "$p/cwd" "$p/exe" "$p"/fd/*; awk '{print $6}' "$p/maps"; } 2> /dev/null; done | grep -cE "^$K(/|\$)"); [ "$x" = 0 ]; ck $? "nobody holds a file of it ($x)"
# ‎.git‎ ليس في النسخة: لا يُحذف وفيه ما لم يُدفع
G="$K/code$A/.git"; if [ -e "$G" ]; then g() { git -c safe.directory='*' -C "$K/code$A" --no-optional-locks "$@" 2> /dev/null; };   # ما لا تعرفه فروعُ الخادم (قديمة) يُسأل عنه ما على GitHub الآن، وقد جاء مع القائمة. ومعه سجلُّ الحركات وما وُضع جانبًا
  n=""; g rev-list --all --reflog HEAD --not --remotes > "$L.c" && a=$(wc -l < "$L.c") && n=$(sort -u "$L.c" | comm -23 - <(sed -n 's/^G\t//p' "$L" | sort -u) | wc -l); rm -f "$L.c"; s=$(g stash list | wc -l); [ "$n" = 0 ] && [ "$s" = 0 ]; ck $? "its history is on GitHub (commits not pushed: ${n:-unknown}, set aside: ${s:-unknown}; asked of GitHub itself: ${a:-none})"; fi
nice -n 19 python3 - "$L" <<'PY'
import sys, os, re, hashlib
K = '/root/abaad-php-exit'; have = {}
for l in open(sys.argv[1], 'rb').read().split(b'\n'):
    if b'\t' in l: h, p = l.split(b'\t', 1); have.setdefault(os.fsdecode(p), h.decode())
own = re.compile(r'^(moved|code\.done|packages\.done|audit|purge\.log|back\.log|back\.diff|missing|policy|(plan|keep|code|packages|undo)\.\d{8}-\d{6})$')
skip = tuple('code/var/www/abaad/' + x + '/' for x in ('node_modules', '.git'))
n = size = 0; wrong = []
for d, ds, fs in os.walk(K):
    for f in fs + [x for x in ds if os.path.islink(os.path.join(d, x))]:
        q = os.path.join(d, f); r = os.path.relpath(q, K)
        if own.match(r) or r.startswith(skip): continue
        if os.path.islink(q): h = 'L:' + hashlib.sha256(os.fsencode(os.readlink(q))).hexdigest()
        elif os.path.isfile(q):
            m = hashlib.sha256()
            with open(q, 'rb') as s:
                for b in iter(lambda: s.read(1 << 20), b''): m.update(b)
            h = m.hexdigest(); size += os.path.getsize(q)
        else: wrong.append('not a file: ' + r); continue
        n += 1; at = ['root/abaad-php-exit/' + r]
        if r.startswith('code/'): at.append(r[5:])
        if r == 'bin/composer': at.append('usr/local/bin/composer')
        if h not in [have.get(a) for a in at]: wrong.append(('differs: ' if any(a in have for a in at) else 'not in the copy: ') + r)
print('%s  every kept file is in the copy, the same byte for byte: %d files, %d MB, and %d are not' % ('STOP' if wrong or not n else 'OK  ', n, size >> 20, len(wrong)))
for w in wrong[:15]: print('      ' + ascii(w))
sys.exit(1 if wrong or not n else 0)
PY
[ $? = 0 ] || bad=1; whole; [ $bad = 0 ] || { echo "NOT-READY: nothing was deleted"; exit 1; }
echo "      it holds $(du -sm "$K" | cut -f1) MB"; [ "$1" = delete ] || { echo "FINAL-READY: nothing was deleted"; exit 0; }
was=$(running); rm -rf --one-file-system -- /root/abaad-php-exit; [ ! -e "$K" ]; ck $? "the kept folder is gone"
[ -f "$A/.env" ] && [ -d "$A/storage/app" ] && [ -d "$A/public" ]; ck $? ".env, storage and public stay"; whole; [ "$was" = "$(running)" ]; ck $? "nothing of what runs was started again"; echo "      free disk: $(df -m --output=avail /root | tail -1 | tr -d ' ') MB"
[ $bad = 0 ] && echo "FINAL-OK: PHP and Laravel are deleted from the server. What is left of them is in the copy on your machine" || { echo "FINAL-LOOK: it is deleted, and a line above asks for a look. Send all of this"; exit 3; }
SERVER

read -r -s -p "كلمة مرور النسخة: " P; echo; echo "يقرأ النسخةَ ويحسب بصماتِها (دقيقة أو دقيقتان)…"
(cd "$D" && shasum -a 256 -c SHA256SUMS > /dev/null 2>&1) || die "a file of the copy has changed on this disk"
"$SSL" enc -d -aes-256-cbc -pbkdf2 -iter "$ITER" -md sha256 -pass fd:9 -in "$D/files.tar.gz.enc" 9<<< "$P" 2> /dev/null | "$PY" -I -c "$LISTER" > "$T/list" 2> "$T/err"; s=("${PIPESTATUS[@]}"); P=""
[ "${s[0]}" = 0 ] && [ "${s[1]}" = 0 ] && [ "$(tail -1 "$T/list" | cut -f1)" = LIST-END ] || die "the password is wrong, or the copy does not open. Nothing was changed"
echo "OK    النسخةُ تُفتح: $(tail -1 "$T/list" | cut -f2) ملفًّا فيها يخصّ المقارنة ($(basename "$D"))"
# ما على GitHub الآن: رؤوسُ فروعه وعلاماتِه كما يقولها هو، وما يبلغه كلٌّ منها في نسخة المستودع هنا
n=0; if git -C "$REPO" ls-remote origin 2> /dev/null | cut -f1 | sort -u > "$T/tips" && [ -s "$T/tips" ]; then
  git -C "$REPO" cat-file --batch-check='%(objectname) %(objecttype)' < "$T/tips" 2> /dev/null | awk '$2 == "commit" || $2 == "tag" {print $1}' | git -C "$REPO" rev-list --stdin 2> /dev/null | sort -u | sed "s/^/G$(printf '\t')/" > "$T/g"; n=$(wc -l < "$T/g" | tr -d ' ')
  sed '$d' "$T/list" > "$T/l2"; cat "$T/g" >> "$T/l2"; printf 'LIST-END\t%d\n' "$(wc -l < "$T/l2" | tr -d ' ')" >> "$T/l2"; mv "$T/l2" "$T/list"; fi
echo "OK    سُئل GitHub عن تاريخ الكود: $n تعديلًا معروفًا عنده"
echo "الاتّصال بالخادم. تُطلب كلمةُ مرور مفتاح SSH مرّةً واحدة."; "$SSH" -o ControlMaster=yes -o ControlPath="$T/s" -o ControlPersist=yes -o ServerAliveInterval=15 -o ConnectTimeout=20 -fN "$HOST" < /dev/null || die "the server was not reached"; MASTER=1
B64=$(printf '%s' "$REMOTE" | base64 | tr -d '\n'); remote() { "$SSH" -o ControlPath="$T/s" "$HOST" "bash -c \"\$(echo $B64 | base64 -d)\" php-final $1" < "$T/list"; }
remote check | tee "$T/out"; grep -q '^FINAL-READY' "$T/out" || exit 1; [ "$MODE" = delete ] || exit 0
echo; read -r -p "الحذفُ نهائيّ. اكتب DELETE للمتابعة: " a; [ "$a" = DELETE ] || die "nothing was deleted"
remote delete | tee "$T/out"; grep -q '^FINAL-OK' "$T/out"
