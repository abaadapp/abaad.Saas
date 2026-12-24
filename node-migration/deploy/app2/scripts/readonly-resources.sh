#!/bin/bash
# فحص موارد خادم أبعاد — قراءة فقط. لا يكتب ملفًّا، لا يعدّل إعدادًا، لا يعيد تشغيل خدمة، لا يقرأ بيانات تجّار.
# يُشغَّل على الخادم من طرفيّة root (المالك):   bash app2-readonly-resources-2026-12-19.sh
# الغرض: الحكم على إمكان استضافة app2.abaadapp.om على الخادم نفسه.
set -u
line() { printf '\n===== %s =====\n' "$*"; }

line "CPU والحمل"
nproc; uptime
line "الذاكرة والـswap"
free -m; swapon --show 2>/dev/null || true
line "أكبر 12 عمليّة بالذاكرة (RSS MB)"
ps -eo rss,comm --sort=-rss | head -13 | awk 'NR==1{print;next}{printf "%7.0f MB  %s\n",$1/1024,$2}'
line "مجموع الذاكرة لكلّ خدمة (RSS MB)"
for p in php-fpm8.4 postgres nginx; do ps -C "$p" -o rss= | awk -v n="$p" '{s+=$1;c++} END{printf "%-12s %3d عمليّة  %6.0f MB\n",n,c,s/1024}'; done
line "عمّال PHP-FPM: العدد ومتوسّط الذاكرة وأكبرها (لحساب هامش الإنتاج)"
ps -C php-fpm8.4 -o rss= | awk '{s+=$1; if ($1>m) m=$1; c++} END {if (c) printf "workers+master=%d  avg=%.0f MB  max=%.0f MB\n", c, s/c/1024, m/1024}'
line "ضغط الذاكرة (PSI) وإعداد النواة — قراءة"
cat /proc/pressure/memory 2>/dev/null || echo "PSI غير متاح"
sysctl -n vm.swappiness vm.overcommit_memory 2>/dev/null | paste -sd' ' -
line "cgroup وsystemd (هل تعمل حدود MemoryMax)"
stat -fc %T /sys/fs/cgroup 2>/dev/null; systemctl --version | head -1
line "القرص"
df -h / | tail -1; df -i / | tail -1
line "PHP-FPM: إعداد الحوض"
grep -hE '^(pm|pm\.[a-z_]+|php_admin_value\[memory_limit\])\s*=' /etc/php/8.4/fpm/pool.d/*.conf 2>/dev/null
grep -hE '^memory_limit' /etc/php/8.4/fpm/php.ini 2>/dev/null
line "PostgreSQL: الإعداد والاتّصالات وحجم القواعد"
sudo -u postgres psql -Atc "select name||' = '||setting||coalesce(' '||unit,'') from pg_settings where name in ('max_connections','shared_buffers','work_mem','maintenance_work_mem','effective_cache_size')"
sudo -u postgres psql -Atc "select 'connections: '||count(*)||' (active '||count(*) filter (where state='active')||')' from pg_stat_activity where backend_type='client backend'"
sudo -u postgres psql -Atc "select datname||'  '||pg_size_pretty(pg_database_size(datname)) from pg_database where not datistemplate order by pg_database_size(datname) desc"
sudo -u postgres psql -Atc "select 'role: '||rolname||'  super='||rolsuper||' createdb='||rolcreatedb from pg_roles where rolname !~ '^pg_' order by 1"
sudo -u postgres psql -Atc "select 'PUBLIC may connect to '||datname||': '||has_database_privilege('public', datname, 'CONNECT') from pg_database where not datistemplate"
line "pg_hba (القواعد الفعّالة، بلا أسرار)"
sudo -u postgres psql -Atc "select type||' '||array_to_string(database,',')||' '||array_to_string(user_name,',')||' '||coalesce(address,'-')||' '||auth_method from pg_hba_file_rules where error is null"
line "Nginx: المواقع المفعّلة وأسماؤها"
ls /etc/nginx/sites-enabled/ 2>/dev/null
grep -rhE '^\s*server_name' /etc/nginx/sites-enabled/ 2>/dev/null | sort -u
line "Node على الخادم"
command -v node >/dev/null && node -v || echo "node غير مثبّت"
line "المنافذ المستمعة محلّيًّا"
ss -ltnp 2>/dev/null | awk 'NR==1||/LISTEN/' | awk '{print $4, $6}' | sort -u | head -20
line "آخر ضغط ذاكرة (OOM) في سجلّ النواة"
journalctl -k --since "-30 days" 2>/dev/null | grep -ci "out of memory" || true
line "عدد مرّات قتل عمليّة لضيق الذاكرة في 30 يومًا"
journalctl -k --since "-30 days" 2>/dev/null | grep -ci "killed process" || true
echo; echo "انتهى — لم يُكتب أو يُعدَّل شيء."
