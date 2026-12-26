# فحوصُ الإنتاج التي لم تُنفَّذ — قراءةٌ فقط، يشغّلها المالك على الخادم

لا وصولَ من بيئة العمل إلى الإنتاج، فما هنا لم يُنفَّذ بعد. **لا شيءَ منه يكتب أو يغيّر إعدادًا.** النتائجُ أعدادٌ وأحجامٌ بلا أسماء عملاء، فتُلصق كما هي.

## 1. المواردُ الفعليّة (آخرُ قراءةٍ مسجَّلة 19-12: معالجٌ واحد، 961MB)

```bash
nproc; free -m; swapon --show; df -h / | tail -1; uptime; ps -eo rss,comm --sort=-rss | awk 'NR>1{a[$2]+=$1;n[$2]++} END{for(k in a) if(a[k]>8000) printf "%s %d MB (%d)\n",k,a[k]/1024,n[k]}' | sort -k2 -rn
```

## 2. `SESSION_MERGE` كما يراه التطبيقُ الآن

```bash
sudo -u www-data php /var/www/abaad/artisan config:show session.merge
```

المتوقَّع `false`. ومعه قائمةُ المهامّ المسلَّمة لـNode، والمتوقَّع أن تكون فارغة:

```bash
sudo -u www-data php /var/www/abaad/artisan config:show app.schedule_owned_by_node
```

## 2ب. ما يتشاركه النظامان، وما لا تدعمه الحزمة

```bash
cd /var/www/abaad && for k in session.cookie session.lifetime session.domain session.secure session.driver session.encrypt cache.default cache.prefix app.locale app.fallback_locale app.timezone storefront.domain storefront.currency whatsapp.default_country_code pos.catalog_on_device filesystems.default queue.default; do sudo -u www-data php artisan config:show $k; done
```

وأسماءُ ما في ملفّ البيئة بلا قيمه (لا سرَّ فيها):

```bash
sudo grep -oE '^[A-Z0-9_]+=' /var/www/abaad/.env | sort | tr -d '=' | tr '\n' ' '
```

## 3. أثرُ السياسات المغلقة في بيانات التجّار

كلُّ صفٍّ عدا الثاني يُتوقَّع **0**. والثاني (تقريبُ حصّة البوتيك) متاحٌ ومنقول. وأيُّ عددٍ غيرِ الصفر يعني شاشةً لا بدّ من نقل حالها المفتوحة قبل التحويل.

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
rollback;
SQL
```

## 4. سجلُّ الأخطاء بعد نشر اليوم

```bash
sudo grep -hE "production\.(ERROR|CRITICAL|ALERT|EMERGENCY)" $(sudo ls -t /var/www/abaad/storage/logs/*.log | head -2) | sed -E 's/\{.*//' | cut -c1-160 | sort | uniq -c | sort -rn | head -20
```

## 5. بيد المالك في المتصفّح

| الفحص | المتوقَّع |
|---|---|
| دخولُ مدير، وفتحُ الطلبات والموظّفين | تفتح |
| دخولُ كاشير، وفتحُ `/admin/employees` | 403 |
| خروجٌ، ثمّ زرُّ الرجوع وتحديث | شاشةُ الدخول |
| توليدُ كلمة مرورٍ لموظّفٍ في المتجر التجريبيّ والدخولُ بها | تظهر مرّةً وتعمل (#497) |
| حذفُ بندٍ من طلبٍ في المتجر التجريبيّ | يُحذف، والمخزونُ يعود (#501) |
