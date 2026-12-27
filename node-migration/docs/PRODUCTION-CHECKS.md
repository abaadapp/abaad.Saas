# فحوصُ الإنتاج — قراءةٌ فقط، يشغّلها المالك على الخادم بالترتيب

لا وصولَ من بيئة العمل إلى الإنتاج. **لا شيءَ هنا يكتب أو يغيّر إعدادًا أو يعيد تشغيلَ خدمة،** ولا يطبع قيمةَ مفتاحٍ أو كلمةَ مرورٍ ولا اسمَ عميل. الأمرُ الذي يخطئ يُلصق خطؤه ويُكمَل بالذي بعده.

## 1. المواردُ (آخرُ قراءةٍ مسجَّلة 19-12: معالجٌ واحد، 961MB)

```bash
nproc; free -m; swapon --show; df -h / | tail -1; uptime; ps -eo rss,comm --sort=-rss | awk 'NR>1{a[$2]+=$1} END{for(k in a) if(a[k]>8000) printf "%6d MB  %s\n",a[k]/1024,k}' | sort -rn
```

## 2. النظامُ وما تحتاجه الحزمة

```bash
grep PRETTY_NAME /etc/os-release; uname -m; ldd --version | head -1; psql --version; php -v | head -1; nginx -v; command -v chromium chromium-browser google-chrome chromium-headless-shell || echo "no chromium"
```

## 3. الخدمات، وقتلُ نفاد الذاكرة في 30 يومًا

```bash
systemctl list-units --type=service --state=running --no-pager --no-legend | awk '{print $1}' | grep -E 'nginx|php|postgres|abaad|redis|cron'; systemctl list-timers --no-pager --no-legend | grep -i abaad; echo "failed units:"; systemctl --failed --no-legend --no-pager; echo "oom kills:"; sudo journalctl -k --since "30 days ago" --no-pager | grep -ci "killed process"
```

## 4. إعدادُ التطبيق كما يراه الآن

```bash
for k in app.env app.debug session.merge app.schedule_owned_by_node session.cookie session.lifetime session.domain session.secure session.same_site session.driver session.encrypt cache.default cache.prefix app.locale app.fallback_locale app.timezone storefront.domain storefront.currency whatsapp.default_country_code pos.catalog_on_device filesystems.default queue.default mail.default; do sudo -u www-data php /var/www/abaad/artisan config:show "$k" --no-ansi | grep -v '^ *$'; done
```

المتوقَّع: `app.env` ‏`production`، و`app.debug` و`session.merge` و`session.encrypt` ‏`false`، و`schedule_owned_by_node` فارغة، و`session.driver` و`cache.default` ‏`database`، والمنطقةُ `Asia/Muscat`.

## 5. أسماءُ ما في ملفّ البيئة، بلا قيمه

```bash
sudo sed -nE 's/^([A-Za-z0-9_]+)=.*/\1/p' /var/www/abaad/.env | sort | tr '\n' ' '; echo; echo -n "APP_PREVIOUS_KEYS set: "; sudo grep -cE '^APP_PREVIOUS_KEYS=.+' /var/www/abaad/.env
```

## 6. السياساتُ المغلقة، وحجمُ القاعدة

كلُّ صفٍّ عدا `boutique_line_rounding on` يُتوقَّع **0**؛ وذاك متاحٌ ومنقول. وأيُّ عددٍ غيرِ الصفر يعني حالًا لا بدّ من نقلها قبل التحويل. المعاملةُ `read only`: القاعدةُ نفسُها ترفض أيَّ كتابة.

```bash
sudo -u postgres psql -d abaad <<'SQL'
\pset format unaligned
begin transaction read only;
select current_database() as db, pg_size_pretty(pg_database_size(current_database())) as size, (select count(*) from businesses) as shops;
select 'policy switched on' as what, count(*) from settings where key like 'accounting\_policy.%' and coalesce(value, '') <> '' and key <> 'accounting_policy.boutique_line_rounding'
union all select 'boutique_line_rounding on', count(*) from settings where key = 'accounting_policy.boutique_line_rounding' and coalesce(value, '') <> ''
union all select 'boutique_invoice_lines', count(*) from boutique_invoice_lines
union all select 'boutique_sheet_holds', count(*) from boutique_sheet_holds
union all select 'boutique_price_agreements', count(*) from boutique_price_agreements
union all select 'boutique_return_nettings', count(*) from boutique_return_nettings
union all select 'order_items.boutique_policy', count(*) from order_items where boutique_policy is not null
union all select 'order_items.boutique_accrued', count(*) from order_items where boutique_accrued is not null
union all select 'boutique_component_dues.waits', count(*) from boutique_component_dues where waits
union all select 'stock_counts', count(*) from stock_counts
union all select 'customer_invoice_revisions', count(*) from customer_invoice_revisions
union all select 'financial_corrections', count(*) from financial_corrections
union all select 'employee_advances', count(*) from employee_advances
union all select 'business_purges', count(*) from business_purges;
select name, setting, unit from pg_settings where name in ('server_version', 'max_connections', 'shared_buffers', 'work_mem') order by name;
select coalesce(state, '-') as connections, count(*) from pg_stat_activity where datname = current_database() group by 1;
rollback;
SQL
```

## 7. حوضُ PHP وnginx (التوجيهاتُ وحدها، بلا شهاداتٍ ولا مفاتيح)

```bash
sudo grep -hE '^(pm|pm\.max_children|pm\.start_servers|pm\.min_spare_servers|pm\.max_spare_servers|pm\.max_requests) *=' /etc/php/*/fpm/pool.d/*.conf; ls /etc/nginx/sites-enabled/; sudo grep -hE '^\s*(server \{|listen|server_name|root|index|location|try_files|fastcgi_pass|proxy_pass|client_max_body_size|return|\})' /etc/nginx/sites-available/abaad
```

## 8. أنواعُ الأخطاء في سجلّ النظام لآخر خمسة أيّام فيها سجلّ (النوعُ والعدد، بلا نصّ الرسالة: قد يحمل بيانات)

```bash
sudo bash -c 'cd /var/www/abaad/storage/logs && ls -la --time-style=long-iso laravel*.log | awk "{print \$6, \$5, \$8}" | tail -8; for f in $(ls -t laravel*.log | head -5); do echo "== $f errors: $(grep -cE "production\.(ERROR|CRITICAL|ALERT|EMERGENCY):" "$f")"; grep -hE "production\.(ERROR|CRITICAL|ALERT|EMERGENCY):" "$f" | grep -oE "\[object\] \([A-Za-z0-9_\\]+" | sort | uniq -c | sort -rn | head -10; done'
```

## 9. بيد المالك في المتصفّح

| الفحص | المتوقَّع |
|---|---|
| دخولُ مدير، وفتحُ الطلبات والموظّفين | تفتح |
| دخولُ كاشير، وفتحُ `/admin/employees` | 403 |
| خروجٌ، ثمّ زرُّ الرجوع وتحديث | شاشةُ الدخول |
| توليدُ كلمة مرورٍ لموظّفٍ في المتجر التجريبيّ والدخولُ بها | تظهر مرّةً وتعمل (#497) |
| حذفُ بندٍ من طلبٍ في المتجر التجريبيّ | يُحذف، والمخزونُ يعود (#501) |
