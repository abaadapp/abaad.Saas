-- المعالجةُ المحاسبيّة: إثباتُ الاسترجاع، وقرارُ التاجر فيه، ورسومٌ أُعيدت، وفاتورةُ الرسوم الضريبيّة. بعد up2.sql. إضافةٌ فقط.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
-- recognise: فارغٌ = ما يصل من اليوم يُثبت، وما حُفظ من قبل لا يُثبت إلّا بطلب صاحبه. entry_id وentered_on: قيدُ إثباته وتاريخُه
alter table paymob_refunds add column recognise boolean, add column entry_id bigint, add column entered_on date;
alter table paymob_settlements add column fee_returned numeric(12,3), add column fee_invoice_date date, add column fee_tax_deductible boolean not null default false;
create table paymob_refund_treatments (
  id bigserial not null primary key,
  business_id bigint not null,
  paymob_refund_id bigint not null,
  kind varchar(16) not null,
  amount numeric(14,3) not null,
  tax numeric(14,3) not null default 0,
  basis varchar(12),
  number varchar(40),
  request_key varchar(64) not null,
  confirmed varchar(255),
  reason varchar(255) not null,
  treated_on date not null,
  journal_entry_id bigint,
  -- قطعٌ عادت بالإشعار: ما سُمّي منها، وما دخل الرفّ به ليخرج إن أُلغي
  items jsonb,
  stock jsonb,
  customer_credit_note_id bigint,
  undone_at timestamp(0),
  undone_by bigint,
  created_by bigint,
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint paymob_refund_treatments_kind check (kind in ('debt', 'credit', 'reduction', 'compensation')),
  constraint paymob_refund_treatments_amount check (amount > 0 and tax >= 0 and tax <= amount)
);
-- الطلبُ نفسُه بمفتاحه مرّةً واحدة
alter table paymob_refund_treatments add constraint paymob_refund_treatments_request_unique unique (business_id, request_key);
alter table paymob_refund_treatments add constraint paymob_refund_treatments_number_unique unique (business_id, number);
alter table paymob_refund_treatments add constraint paymob_refund_treatments_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade;
create index paymob_refund_treatments_paymob_refund_id_index on paymob_refund_treatments (paymob_refund_id);
commit;
