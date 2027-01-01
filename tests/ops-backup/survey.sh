#!/bin/bash
# survey.sh على جهازٍ مؤقّت: يعدّ ما وُضع له، ولا ينقل محتوى ولا سرًّا، ولا يترك أثرًا.   sudo bash tests/ops-backup/survey.sh
set -uo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || { echo "only on a throwaway GitHub machine, as root"; exit 1; }
R="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"; W=$(mktemp -d); bad=0; ok() { if [ "$1" = 0 ]; then echo "PASS  $2"; else echo "FAIL  $2"; bad=1; fi; }
mkdir -p "$W/bin" /root/old /srv/board/public /srv/board/uploads /etc/nginx/sites-available; printf '#!/bin/bash\nshift; exec bash -c "$*"\n' > "$W/bin/ssh"; chmod +x "$W/bin/ssh"
printf 'PGDMP\001secret-row' > /root/old/a.dump; { for i in $(seq 30); do echo "INSERT INTO t VALUES ('secret-row');"; done; } > "/root/old/b with space.sql"; gzip -c "/root/old/b with space.sql" > /root/old/c.sql.gz; echo 'alter table x add y int;' > /root/old/up.sql
echo '<?php echo 1;' > /srv/board/public/index.php; echo 'DB_PASSWORD=secret-row' > /srv/board/.env; echo secret-row > /srv/board/uploads/x.txt
printf 'location ^~ /Board {\n  alias /srv/board/public;\n}\n' > /etc/nginx/sites-available/x
systemctl start postgresql; for _ in $(seq 20); do runuser -u postgres -- psql -qXc 'select 1' > /dev/null 2>&1 && break; sleep 1; done; (cd / && runuser -u postgres -- psql -qXc 'create database board' && runuser -u postgres -- psql -qX -d board -c 'create table cards (id int, title text)' -c "insert into cards values (1, 'secret-row')"); ok $? "a database of the site is there"
before=$(find /root/old /srv/board -type f -exec sha256sum {} + | sha256sum)
# قرصُ أجهزة GitHub فيه ملايينُ الملفّات لا شأنَ لنا بها: يُمشى فيه حيث وُضع ما يُختبر، وبقيّةُ السكربت كما هو
sed -E 's#^find / -xdev#find /root /srv /etc /var -xdev#; s#find /usr/local /root /opt -maxdepth#find /root -maxdepth#; s#(/usr/local/lib/abaad\* /root) /opt#\1#' "$R/node-migration/deploy/mac-backup/survey.sh" > "$W/survey.sh"; [ "$(diff "$R/node-migration/deploy/mac-backup/survey.sh" "$W/survey.sh" | grep -c '^>')" = 3 ]; ok $? "only where it walks is changed"
PATH="$W/bin:$PATH" bash "$W/survey.sh" "$W/o" /Board > "$W/say" 2>&1; ok $? "it runs"; cat "$W/say"; D=$(ls -d "$W"/o/survey-*)
k() { awk -F'\t' -v p="$1" '$7==p{print $1}' "$D/copies.tsv"; }
[ "$(k /root/old/a.dump)" = full-dump ]; ok $? "a dump is known"; [ "$(k '/root/old/b with space.sql')" = sql-data ]; ok $? "data in SQL is known, and a name with a space"; [ "$(k /root/old/c.sql.gz)" = sql-data ]; ok $? "and inside gzip"; [ "$(k /root/old/up.sql)" = script ]; ok $? "a script is not a copy"
! grep -rq secret-row "$D"; ok $? "no row and no secret in what is said"; tar -tzf "$D/site-code.tar.gz" | grep -q 'srv/board/public/index.php'; ok $? "the code of the site is taken"; ! tar -xzOf "$D/site-code.tar.gz" | grep -q secret-row; ok $? "without its settings and what people uploaded"
grep -q '^DB_PASSWORD=$' "$D/site.txt"; ok $? "the names of the settings, no value"; [ "$(find /root/old /srv/board -type f -exec sha256sum {} + | sha256sum)" = "$before" ]; ok $? "nothing was changed"; [ -z "$(ls -d /dev/shm/survey.* 2> /dev/null)" ]; ok $? "nothing was left"; [ "$(stat -c %a "$D")" = 700 ]; ok $? "only its owner reads it"
grep -q 'CREATE TABLE public.cards' "$D/site-schema.sql" && ! grep -qE '^(COPY|INSERT)' "$D/site-schema.sql"; ok $? "the shape of its database, no row"; (cd / && runuser -u postgres -- psql -qXc 'drop database board')
cat "$D/memory.txt" | head -30; exit $bad
