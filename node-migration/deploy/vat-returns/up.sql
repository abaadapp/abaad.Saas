-- ما نقص من ضريبة المبيعات بإلغاءٍ أو مرتجع: خُفّض، أو ينتظر المراجعة، أو بقي. جدولٌ واحد جديد، ولا يمسّ صفًّا قائمًا.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';
create table vat_returns (
  id bigserial not null primary key,
  business_id bigint not null,
  kind varchar(12) not null,
  order_id bigint,
  customer_invoice_id bigint,
  customer_credit_note_id bigint,
  reference varchar(60) not null,
  number varchar(40),
  supplied_on date,
  happened_on date not null,
  net numeric(14,3) not null,
  delivery numeric(14,3) not null default 0,
  tax numeric(14,3) not null,
  why varchar(16),
  state varchar(10) not null,
  held_entry_id bigint,
  decision_entry_id bigint,
  decided_on date,
  decided_by bigint,
  decision_note varchar(255),
  created_by bigint,
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint vat_returns_kind check (kind in ('order', 'invoice', 'note')),
  constraint vat_returns_state check (state in ('lowered', 'held', 'allowed', 'kept')),
  constraint vat_returns_tax check (tax >= 0)
);
-- المستندُ مرّةً واحدة
create unique index vat_returns_once on vat_returns (business_id, kind, coalesce(customer_credit_note_id, customer_invoice_id, order_id));
alter table vat_returns add constraint vat_returns_number_unique unique (business_id, number);
alter table vat_returns add constraint vat_returns_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade;
create index vat_returns_order_id_index on vat_returns (order_id);
commit;
