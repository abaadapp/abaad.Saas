-- الرجوعُ عن شكل up3 قبل أن يُعالَج به شيء. بعد أوّل معالجةٍ أو إثباتٍ لا يُشغَّل: يُطفأ المفتاحُ ويبقى المكتوب.
begin;
set local lock_timeout = '3s';
do $$ begin
  if exists (select 1 from paymob_refund_treatments) or exists (select 1 from paymob_refunds where entry_id is not null) then raise exception 'STOP: استرجاعاتٌ أُثبتت أو عولجت — أطفئ المفتاح ولا تحذف'; end if;
end $$;
drop table paymob_refund_treatments;
alter table paymob_settlements drop column fee_returned, drop column fee_invoice_date, drop column fee_tax_deductible;
alter table paymob_refunds drop column recognise, drop column entry_id, drop column entered_on;
commit;
