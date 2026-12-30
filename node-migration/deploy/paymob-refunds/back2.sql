-- الرجوع عن المراحل التالية قبل أن يُسوّى بها شيء. بعد أوّل تسويةٍ فيها استرجاعٌ لا يُشغَّل: يُطفأ المفتاحُ ويبقى المكتوب.
begin;
set local lock_timeout = '3s';
do $$ begin
  if exists (select 1 from paymob_settlement_items where paymob_refund_id is not null) then raise exception 'STOP: تسوياتٌ تحمل استرجاعات — أطفئ المفتاح ولا تحذف'; end if;
end $$;
drop table paymob_statement_checks;
alter table bank_statement_lines drop column paymob_settlement_id;
alter table paymob_settlements drop column fee_tax, drop column fee_invoice;
alter table paymob_settlement_items drop column paymob_refund_id;
alter table paymob_refunds drop column created_by, drop column note;
commit;
