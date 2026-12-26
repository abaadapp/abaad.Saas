-- C4 (ج٤-٧) — فحصُ مفاتيح الإعدادات المكرَّرة. للقراءة فقط: المعاملةُ نفسُها READ ONLY فيرفض PostgreSQL أيّ كتابةٍ فيها، وتنتهي بـROLLBACK.
-- لا يُطبع في الناتج أيُّ قيمة (فيها أسماءٌ وحساباتٌ بنكيّة): الأرقامُ والمفاتيحُ وهل تختلف القيمُ وحدها.
--   psql -X -v ON_ERROR_STOP=1 -f c4/duplicate-settings.sql        لا يُشغَّل على الإنتاج إلّا بإذن المالك
begin transaction read only;
set local statement_timeout = '30s';

\echo '== الخلاصة'
with g as (select business_id, key, count(*) as n, count(distinct coalesce(value, chr(1))) as kinds from settings group by business_id, key having count(*) > 1)
select count(*) as repeated_keys, coalesce(sum(n - 1), 0) as extra_rows, count(distinct business_id) as shops, count(*) filter (where business_id is null) as platform_keys,
       count(*) filter (where kinds > 1) as keys_with_different_values from g;

\echo '== التفصيل: first_id ما تقرؤه value() وlast_id ما تقرؤه pluck()'
select s.business_id, s.key, count(*) as rows, count(distinct coalesce(s.value, chr(1))) > 1 as values_differ,
       (array_agg(coalesce(s.value, chr(1)) order by s.id))[1] is distinct from (array_agg(coalesce(s.value, chr(1)) order by s.id desc))[1] as first_differs_from_last,
       min(s.id) as first_id, max(s.id) as last_id, (array_agg(s.id order by s.updated_at desc nulls last, s.id desc))[1] as last_updated_id, max(s.updated_at) as last_update
  from settings s group by s.business_id, s.key having count(*) > 1
 order by values_differ desc, s.business_id nulls first, s.key;

\echo '== أيوجد قيدُ تفرّدٍ يمنع التكرار؟'
select count(*) as unique_indexes from pg_index i where i.indrelid = 'settings'::regclass and i.indisunique and not i.indisprimary;
rollback;
