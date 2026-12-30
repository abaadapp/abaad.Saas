-- المراحل التالية: الاسترجاعُ في التسوية، ومطابقةُ كشف البنك وكشف Paymob. بعد up.sql. إضافةٌ فقط: أعمدةٌ تقبل الفراغ وجدولٌ جديد.
-- لا صفَّ قائمًا يتغيّر: التسوياتُ والقيودُ والكشوفُ القديمة كما هي. لا يُشغَّل بلا كلمة المالك.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
alter table paymob_refunds add column created_by bigint, add column note varchar(255);
alter table paymob_refunds add constraint paymob_refunds_created_by_foreign foreign key (created_by) references users (id) on delete set null;
alter table paymob_settlement_items add column paymob_refund_id bigint;
alter table paymob_settlement_items add constraint paymob_settlement_items_paymob_refund_id_foreign foreign key (paymob_refund_id) references paymob_refunds (id) on delete set null deferrable initially deferred;
-- والمفتاحان يُسألان عند آخر المعاملة: من يستعيد نسخةً بالإصدار السابق يكتب الجداولَ بترتيبه هو
-- الاسترجاعُ يُخصم في تسويةٍ واحدة: آخرُ الحرّاس، كما للمدفوعة
alter table paymob_settlement_items add constraint paymob_settlement_items_refund_once unique (paymob_refund_id);
alter table paymob_settlements add column fee_tax numeric(12,3), add column fee_invoice varchar(80);
alter table bank_statement_lines add column paymob_settlement_id bigint;
alter table bank_statement_lines add constraint bank_statement_lines_paymob_settlement_id_foreign foreign key (paymob_settlement_id) references paymob_settlements (id) on delete set null deferrable initially deferred;
alter table bank_statement_lines add constraint bank_statement_lines_one_settlement unique (paymob_settlement_id);
create table paymob_statement_checks (
  id bigserial not null primary key,
  business_id bigint not null,
  stated_on date not null,
  stated numeric(14,3) not null,
  books numeric(14,3) not null,
  expected numeric(14,3),
  reference varchar(80),
  created_by bigint,
  created_at timestamp(0),
  updated_at timestamp(0)
);
alter table paymob_statement_checks add constraint paymob_statement_checks_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade;
alter table paymob_statement_checks add constraint paymob_statement_checks_created_by_foreign foreign key (created_by) references users (id) on delete set null;
create index paymob_statement_checks_business_id_id_index on paymob_statement_checks (business_id, id);
commit;
