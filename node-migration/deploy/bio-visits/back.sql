-- الرجوعُ عن up.sql: يحذف جدولَ الإحصاءات وما فيه. والكودُ يعمل بعده بلا إحصاءات (تختفي ‎ping‎ من الصفحة خلال دقيقة)، فلا يلزم إرجاعُ الكود قبله.
--   psql "$DB" -v ON_ERROR_STOP=1 -f back.sql                        يقف إن كان فيه ما عُدّ
--   psql "$DB" -v ON_ERROR_STOP=1 -v delete_counts=yes -f back.sql   يحذفه ولو كان، بكلمة المالك
\if :{?delete_counts}
\else
  \set delete_counts no
\endif
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
select set_config('bio.delete_counts', :'delete_counts', true);
do $$ declare n bigint; begin
  if to_regclass('public.bio_visits') is null then raise exception 'NOTHING: الجدولُ غير موجود'; end if;
  lock table bio_visits in access exclusive mode;
  select count(*) into n from bio_visits;
  if n > 0 and current_setting('bio.delete_counts') <> 'yes' then raise exception 'STOP: فيه % صفَّ إحصاء، والحذفُ لا رجعةَ فيه', n; end if;
end $$;
drop table bio_visits;
commit;
