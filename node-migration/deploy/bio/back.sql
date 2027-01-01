-- الرجوعُ عن up.sql: يحذف الجداولَ الثلاثة وما فيها. لا يُشغَّل وكودُ الصفحة يعمل على الخادم: يعود الكودُ السابقُ أوّلًا (README.md).
--   psql "$DB" -v ON_ERROR_STOP=1 -f back.sql                       يقف إن كان فيها صفحةٌ لتاجر
--   psql "$DB" -v ON_ERROR_STOP=1 -v delete_pages=yes -f back.sql   يحذفها ولو كان، بكلمة المالك وبعد نسخةٍ احتياطيّة
\if :{?delete_pages}
\else
  \set delete_pages no
\endif
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
select set_config('bio.delete_pages', :'delete_pages', true);
do $$ declare n bigint; begin
  if to_regclass('public.bio_pages') is null then raise exception 'NOTHING: الجداولُ غير موجودة'; end if;
  lock table bio_pages in access exclusive mode;
  select count(*) into n from bio_pages;
  if n > 0 and current_setting('bio.delete_pages') <> 'yes' then raise exception 'STOP: فيها % صفحة لتجّار، والحذفُ لا رجعةَ فيه', n; end if;
end $$;
alter table bio_pages drop constraint bio_pages_published_version_id_foreign;
drop table bio_versions;
drop table bio_handles;
drop table bio_pages;
commit;
