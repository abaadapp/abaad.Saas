-- أتمتةُ أحداث واتساب: جداولُها الثلاثة. إضافةٌ فقط، ولا يمسّ جدولًا قائمًا ولا صفًّا.
--   psql "$DB" -v ON_ERROR_STOP=1 -f up.sql       معاملةٌ واحدة: كلُّها أو لا شيء. باسم صاحب الجداول
begin;
set local lock_timeout = '3s';            -- المفاتيحُ إلى businesses وusers تقفلهما لحظةً: لا ينتظر بيعًا جاريًا، يفشل نظيفًا ويُعاد
set local statement_timeout = '60s';
do $$ begin
  if to_regclass('public.whatsapp_flows') is not null or to_regclass('public.whatsapp_flow_runs') is not null or to_regclass('public.whatsapp_flow_marks') is not null then raise exception 'ALREADY: نُفّذ من قبل'; end if;
end $$;

create table whatsapp_flows (
  id bigserial primary key,
  business_id bigint not null,
  name varchar(80) not null,
  event varchar(40) not null,
  purpose varchar(12) not null default 'service',
  line varchar(16),
  conditions json not null default '{}',
  timing json not null default '{}',
  body_ar text,
  body_en text,
  templates json not null default '{}',
  status varchar(12) not null default 'draft',
  stop_reason varchar(60),
  consent_at timestamp(0),
  published_at timestamp(0),
  created_by bigint,
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint whatsapp_flows_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade,
  constraint whatsapp_flows_created_by_foreign foreign key (created_by) references users (id) on delete set null
);
create index whatsapp_flows_business_id_index on whatsapp_flows (business_id);
create index whatsapp_flows_created_by_index on whatsapp_flows (created_by);
create index whatsapp_flows_published_index on whatsapp_flows (business_id, event) where status = 'published';

-- سطرٌ لكلّ حدثٍ وأتمتة: المفتاحُ الفريدُ هو ما يمنع أن تخرج الرسالةُ مرّتين. ويبقى السجلُّ بعد حذف الأتمتة
create table whatsapp_flow_runs (
  id bigserial primary key,
  business_id bigint not null,
  flow_id bigint,
  flow_name varchar(80) not null,
  event varchar(40) not null,
  source_key varchar(120) not null,
  customer_id bigint,
  recipient_phone varchar(32),
  language varchar(5) not null default 'ar',
  label varchar(80),
  facts json not null default '{}',
  status varchar(12) not null default 'waiting',
  reason varchar(60),
  via varchar(10),
  body text,
  marketing boolean not null default false,
  whatsapp_connection_id bigint,
  wamid varchar(191),
  tries smallint not null default 0,
  due_at timestamp(0) not null,
  claimed_at timestamp(0),
  sent_at timestamp(0),
  delivered_at timestamp(0),
  read_at timestamp(0),
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint whatsapp_flow_runs_once unique (flow_id, source_key),
  constraint whatsapp_flow_runs_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade,
  constraint whatsapp_flow_runs_flow_id_foreign foreign key (flow_id) references whatsapp_flows (id) on delete set null
);
create index whatsapp_flow_runs_log_index on whatsapp_flow_runs (business_id, id);
create index whatsapp_flow_runs_due_index on whatsapp_flow_runs (due_at) where status in ('waiting', 'sending');
create index whatsapp_flow_runs_wamid_index on whatsapp_flow_runs (wamid) where wamid is not null;
create index whatsapp_flow_runs_phone_index on whatsapp_flow_runs (business_id, recipient_phone);

-- آخرُ حالةٍ رأيناها للطلب على لوحة التجهيز: بها يُعرف أنّ الحالة تبدّلت، بلا سطرٍ واحدٍ في كود الطلبات
create table whatsapp_flow_marks (
  business_id bigint not null,
  kind varchar(12) not null,
  subject_id bigint not null,
  value varchar(40) not null,
  updated_at timestamp(0),
  primary key (business_id, kind, subject_id),
  constraint whatsapp_flow_marks_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade
);
commit;
