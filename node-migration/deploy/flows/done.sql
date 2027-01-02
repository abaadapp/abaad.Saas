-- الجداولُ الثلاثةُ بأعمدتها كما في up.sql، لا بأسمائها وحدها: جدولٌ بقي من محاولةٍ أقدم بشكلٍ آخر ليس «موجودًا». من بدّل up.sql بدّل هذه البصمة
select coalesce(md5(string_agg(format('%s.%s %s %s', c.relname, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull), ',' order by c.relname, a.attnum)), '') = '6deead8e211e03d12ea7a2f02ada1746'
from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
where c.oid in (to_regclass('public.whatsapp_flows'), to_regclass('public.whatsapp_flow_runs'), to_regclass('public.whatsapp_flow_marks'));
