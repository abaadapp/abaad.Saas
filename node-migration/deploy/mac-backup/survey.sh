#!/bin/bash
# حصرٌ يشغّله المالك من جهازه. قراءةٌ وحدها: لا يحذف على الخادم ولا يكتب ولا يوقف. والناتجُ في مجلّدٍ على جهازه، لا يُرفع.
#   bash survey.sh <مجلّدُ الناتج> [مسارُ موقع PHP آخرَ على الخادم، مثل /board]
set -uo pipefail; umask 077
O="${1:?where to save?}/survey-$(date +%Y%m%d-%H%M%S)"; SITE="${2:-}"; S="${SERVER:-abaad-root}"; case "$SITE" in '' | /[A-Za-z0-9_-]*) ;; *) echo "STOP  a path like /board"; exit 1 ;; esac
mkdir -p "$O"
body() { cat <<'R'
set -uo pipefail; export LC_ALL=C; cd /; SITE="$1"; T=$(mktemp -d /dev/shm/survey.XXXXXX) || exit 1; trap 'rm -rf "${T:?}"' EXIT; mkdir "$T/out"; renice -n 19 $$ > /dev/null 2>&1
find / -xdev \( -path /proc -o -path /sys -o -path /dev -o -path /run -o -path /snap -o -path '*/node_modules' -o -path '*/vendor' -o -path /var/lib/postgresql -o -path /usr/share -o -path /usr/lib \) -prune -o -type f \( -name '*.dump' -o -name '*.sql' -o -name '*.sql.gz' -o -name '*.dump.gz' -o -name '*.backup' -o -name '*.pgdump' -o -name '*.sqlite' -o -name '*.sqlite3' \) -print0 2> /dev/null > "$T/list"
# نوعُ كلّ ملفٍّ من ترويسته وعدد أسطر البيانات فيه: ولا يُنقل من محتواه شيء
{ printf 'kind\tbytes\tmodified\tmode\towner\tsha256\tpath\n'; while IFS= read -r -d '' f; do
  case "$f" in *.gz) h=$(gzip -dc -- "$f" 2> /dev/null | head -c 16 | tr -d '\0'); r="gzip -dc --" ;; *) h=$(head -c 16 -- "$f" 2> /dev/null | tr -d '\0'); r="cat --" ;; esac
  case "$h" in PGDMP*) k=full-dump ;; "SQLite format 3"*) k=sqlite ;; *) c=$($r "$f" 2> /dev/null | grep -aicE '^(COPY [^ ]+ .*FROM stdin|INSERT INTO)' ); if [ "${c:-0}" -ge 20 ]; then k=sql-data; elif [ "${c:-0}" -gt 0 ]; then k=sql-some-rows; else k=script; fi ;; esac
  printf '%s\t%s\t%s\t%s\n' "$k" "$(stat -c '%s	%y	%a	%U' -- "$f" | sed -E 's/\.[0-9]+ [+-][0-9]+//')" "$(sha256sum < "$f" | cut -c1-16)" "$f"; done < "$T/list" | sort; } > "$T/out/copies.tsv"
{ echo "== who writes such files (names of the programs and units)"; find /etc/cron* /var/spool/cron /etc/systemd/system /usr/local/sbin /usr/local/bin /usr/local/lib/abaad* /root /opt -maxdepth 3 -type f -size -200k -not -name '*.sql' -not -name '*.dump' -print0 2> /dev/null | xargs -0 -r grep -lE 'pg_dump|\.dump\b' 2> /dev/null | head -80; echo "== open now"; command -v lsof > /dev/null && xargs -0 -r lsof -- < "$T/list" 2> /dev/null | awk 'NR>1{print $1, $2, $NF}' | sort -u | head -20; } > "$T/out/writers.txt"
{ echo "== memory"; free -m; echo "== swap"; swapon --show; sysctl -n vm.swappiness; echo "== by program (MB, shared memory counted once: PSS)"; for p in /proc/[0-9]*; do m=$(awk '/^Pss:/{print $2}' "$p/smaps_rollup" 2> /dev/null); [ -n "$m" ] && echo "$m $(cat "$p/comm" 2> /dev/null)"; done | awk '{a[$2]+=$1; n[$2]++} END{for (k in a) if (a[k] > 2048) printf "%6d %s (%d)\n", a[k]/1024, k, n[k]}' | sort -rn
  echo "== killed for memory"; journalctl -k --no-pager 2> /dev/null | grep -iE 'out of memory|oom-kill' | tail -5 | cut -c1-160; echo "== postgresql"; (cd / && runuser -u postgres -- psql -XAt -c "select name || ' = ' || setting || coalesce(unit, '') from pg_settings where name in ('shared_buffers', 'max_connections', 'work_mem', 'effective_cache_size')" -c "select datname || ' ' || pg_size_pretty(pg_database_size(datname)) from pg_database" 2> /dev/null); echo "== kernel"; uname -r; systemctl --version | head -1; } > "$T/out/memory.txt"
{ echo "== packages"; dpkg-query -W -f='${Package} ${Version}\n' 'php*' composer 2> /dev/null; echo "== services"; systemctl list-units --all --no-legend 'php*' 2> /dev/null; echo "== processes"; ps -eo user,rss,args --sort=-rss | grep -E '[p]hp' | cut -c1-140; echo "== pools"; grep -HE '^\s*(\[|user|listen|pm|chdir)' /etc/php/*/fpm/pool.d/*.conf 2> /dev/null
  echo "== nginx"; grep -rnE 'fastcgi_pass|location .*(php|'"${SITE:-php}"')' /etc/nginx 2> /dev/null | sed -E 's/[[:space:]]+/ /g'; echo "== cron and units"; grep -rnE '(^|[ /])php[0-9.]*( |$)|artisan' /etc/cron* /var/spool/cron /etc/systemd/system 2> /dev/null | grep -vE ':[[:space:]]*#' | cut -c1-200; echo "== scripts"; find /usr/local /root /opt -maxdepth 5 \( -name node_modules -o -name vendor -o -name assets \) -prune -o -type f -size -200k -perm /111 -print0 2> /dev/null | xargs -0 -r awk 'FNR==1{if (/^#!.*php/) print FILENAME; nextfile}' 2> /dev/null | head -40; } > "$T/out/php.txt"
if [ -n "$SITE" ]; then
  { echo "== nginx"; grep -rnE -A14 "location[^{]*$SITE" /etc/nginx/sites-available /etc/nginx/abaad /etc/nginx/conf.d 2> /dev/null; } > "$T/out/site.txt"
  mapfile -t D < <({ grep -hoE '(root|alias|SCRIPT_FILENAME|open_basedir[^=]*=?)[[:space:]]+[^;]*' "$T/out/site.txt"; grep -hE 'open_basedir|^\s*chdir' $(grep -lE "(${SITE#/}|$(echo "${SITE#/}" | tr 'A-Z' 'a-z'))" /etc/php/*/fpm/pool.d/*.conf 2> /dev/null) /dev/null 2> /dev/null; } | grep -oE '/[A-Za-z0-9_./-]+' | sed -E 's#/+$##; s#/(public|index\.php)$##' | sort -u | grep -vE '^/(tmp|run|var/www/abaad|var/lib/php|usr|etc|proc|dev)(/|$)|^/var/www$')
  for d in "${D[@]}"; do [ -d "$d" ] || continue; echo "== $d"; du -sh "$d" | cut -f1; find "$d" \( -name node_modules -o -name vendor -o -name .git \) -prune -o -type f -printf '%s %TY-%Tm-%Td %P\n' | head -400
    echo "-- names in .env (no value)"; [ -f "$d/.env" ] && grep -oE '^[A-Z_0-9]+=' "$d/.env"; [ -f "$d/composer.json" ] && { echo "-- composer.json"; cat "$d/composer.json"; }
    find "$d" -name '*.sqlite*' -o -name '*.db' | while IFS= read -r q; do echo "-- shape of $q"; command -v sqlite3 > /dev/null && sqlite3 -readonly "$q" .schema || echo "(no sqlite3 here)"; done; done >> "$T/out/site.txt"
  # مخطّطُ قاعدته في PostgreSQL إن كانت باسمه: جداولُ وأعمدةٌ بلا صفٍّ واحد
  db=$(echo "${SITE#/}" | tr 'A-Z' 'a-z'); runuser -u postgres -- pg_dump --schema-only --no-owner --no-privileges -d "$db" > "$T/out/site-schema.sql" 2> /dev/null || rm -f "$T/out/site-schema.sql"
  # الكودُ وحده: لا إعداد ولا قاعدة ولا ما رفعه الناس
  for d in "${D[@]}"; do [ -d "$d" ] && echo "${d#/}"; done > "$T/dirs"; [ ! -s "$T/dirs" ] || tar -C / --exclude=node_modules --exclude=vendor --exclude=.git --exclude='.env*' --exclude='*.sqlite*' --exclude='*.db' --exclude='*.log' --exclude='*.sql' --exclude='*.dump' --exclude=storage --exclude=uploads --exclude='*.zip' --exclude='*.tar*' -czf "$T/out/site-code.tar.gz" -T "$T/dirs" 2> /dev/null; [ "$(stat -c %s "$T/out/site-code.tar.gz" 2> /dev/null || echo 0)" -le 31457280 ] || { rm -f "$T/out/site-code.tar.gz"; echo "the code is over 30 MB: not taken" >> "$T/out/site.txt"; }
fi
tar -C "$T/out" -cf - .
R
}
body | ssh "$S" "bash -s -- '$SITE'" > "$O/out.tar" && tar -C "$O" -xf "$O/out.tar" && rm -f "$O/out.tar" && [ -s "$O/copies.tsv" ] || { echo "STOP  it did not arrive whole; nothing was changed on the server"; exit 1; }
echo "SURVEY-OK  $O"; echo "الملفّات: $(($(wc -l < "$O/copies.tsv") - 1))"; awk -F'\t' 'NR>1{n[$1]++; b[$1]+=$2} END{for (k in n) printf "  %-14s %4d   %.1f MB\n", k, n[k], b[k]/1048576}' "$O/copies.tsv" | sort
