-- تُقرأ قبل up.sql وبعده وتُقارَن: ما لا يجوز أن تمسّه الجداولُ الثلاثة
select 'businesses ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, plan_id, status, starts_at, ends_at), ',' order by id), '')) from businesses;
select 'users      ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, role), ',' order by id), '')) from users;
