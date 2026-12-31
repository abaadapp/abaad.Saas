-- إشعاراتُ المحادثات: جدولٌ واحد للأجهزة التي فعّلتها. إضافةٌ فقط، ولا يمسّ جدولًا قائمًا ولا صفًّا.
--   psql "$DB" -v ON_ERROR_STOP=1 -f up.sql       باسم صاحب الجداول. والكودُ يعمل قبله وبعده: بلا الجدول لا يظهر الزرّ
begin;
set local lock_timeout = '3s';            -- المفتاحُ إلى users يقفله لحظةً: لا ينتظر بيعًا جاريًا، يفشل نظيفًا ويُعاد
set local statement_timeout = '60s';
do $$ begin
  if to_regclass('public.push_subscriptions') is not null then raise exception 'ALREADY: نُفّذ من قبل'; end if;
end $$;
create table push_subscriptions (
  id bigserial primary key,
  user_id bigint not null,
  device_hash char(64) not null,
  endpoint text not null,
  endpoint_hash char(64) not null,
  p256dh varchar(120) not null,
  auth varchar(40) not null,
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint push_subscriptions_device_hash_unique unique (device_hash),
  constraint push_subscriptions_endpoint_hash_unique unique (endpoint_hash),
  constraint push_subscriptions_user_id_foreign foreign key (user_id) references users (id) on delete cascade
);
create index push_subscriptions_user_id_index on push_subscriptions (user_id);
commit;
