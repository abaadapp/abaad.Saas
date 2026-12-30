-- الرجوعُ عن الجدول قبل أن يُكتب فيه شيء. بعد أوّل حالةٍ لا يُشغَّل: يُطفأ المفتاحُ ويبقى المكتوب.
begin;
set local lock_timeout = '3s';
do $$ begin
  if exists (select 1 from vat_returns) then raise exception 'STOP: فيه حالات — أطفئ المفتاح ولا تحذف'; end if;
end $$;
drop table vat_returns;
commit;
