-- الرجوعُ عن up.sql: يحذف جداولَ أتمتة الأحداث الثلاثة وما فيها. يُغلق المفتاحُ ويعود الكودُ السابقُ أوّلًا (README.md).
--   psql "$DB" -v ON_ERROR_STOP=1 -f back.sql                       يقف إن كان فيها أتمتةٌ لتاجر
--   psql "$DB" -v ON_ERROR_STOP=1 -v delete_flows=yes -f back.sql   يحذفها ولو كان، بكلمة المالك وبعد نسخةٍ احتياطيّة
\if :{?delete_flows}
\else
  \set delete_flows no
\endif
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
select set_config('flows.delete', :'delete_flows', true);
do $$ declare n bigint; begin
  if to_regclass('public.whatsapp_flows') is null then raise exception 'NOTHING: الجداولُ غير موجودة'; end if;
  lock table whatsapp_flows in access exclusive mode;
  select count(*) into n from whatsapp_flows;
  if n > 0 and current_setting('flows.delete') <> 'yes' then raise exception 'STOP: فيها % أتمتة لتجّار، والحذفُ لا رجعةَ فيه', n; end if;
end $$;
drop table whatsapp_flow_marks;
drop table whatsapp_flow_runs;
drop table whatsapp_flows;
commit;
