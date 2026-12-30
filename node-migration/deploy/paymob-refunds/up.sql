-- سجلُّ استرجاعات Paymob (المرحلة الأولى). إضافةٌ فقط: جدولٌ جديدٌ فارغ، ولا يمسّ طلبًا ولا فاتورةً ولا قيدًا ولا تسوية.
--   psql "$DB" -v ON_ERROR_STOP=1 -f up.sql       معاملةٌ واحدة: كلُّها أو لا شيء. لا يُشغَّل بلا كلمة المالك.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
create table paymob_refunds (
  id bigserial not null primary key,
  business_id bigint not null,
  store_payment_intent_id bigint,
  customer_payment_link_id bigint,
  provider_refund_id varchar(64) not null,
  provider_transaction_id varchar(64),
  kind varchar(12) not null,
  amount numeric(14,3),
  currency varchar(8) not null,
  refunded_at timestamp(0),
  source varchar(12) not null,
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint paymob_refunds_of_one_payment check ((store_payment_intent_id is null) <> (customer_payment_link_id is null)),
  constraint paymob_refunds_kind check (kind in ('refund', 'void', 'marked', 'other', 'unsure')),
  constraint paymob_refunds_amount check (amount is null or amount > 0)
);
-- عمليّةُ Paymob في السجلّ مرّةً واحدة: آخرُ الحرّاس على إشعارٍ مكرّر
alter table paymob_refunds add constraint paymob_refunds_once unique (business_id, provider_refund_id);
alter table paymob_refunds add constraint paymob_refunds_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade;
alter table paymob_refunds add constraint paymob_refunds_store_payment_intent_id_foreign foreign key (store_payment_intent_id) references store_payment_intents (id) on delete cascade;
alter table paymob_refunds add constraint paymob_refunds_customer_payment_link_id_foreign foreign key (customer_payment_link_id) references customer_payment_links (id) on delete cascade;
create index paymob_refunds_store_payment_intent_id_index on paymob_refunds (store_payment_intent_id);
create index paymob_refunds_customer_payment_link_id_index on paymob_refunds (customer_payment_link_id);
commit;
