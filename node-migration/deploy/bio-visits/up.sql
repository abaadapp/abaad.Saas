-- صفحتي: جدولُ إحصاءات الزيارات. مجاميعُ وحدَها: متجرٌ ويومٌ (بتوقيت مسقط) ونوعٌ ومفتاحٌ وعدد. لا عنوانَ زائرٍ ولا جهازَه ولا معرّفَه.
-- إضافةٌ فقط، ولا يمسّ جدولًا قائمًا ولا صفًّا.
--   psql "$DB" -v ON_ERROR_STOP=1 -f up.sql       معاملةٌ واحدة: كلُّها أو لا شيء. باسم صاحب الجداول، كي يقرأها ويكتبها النظام
begin;
set local lock_timeout = '3s';            -- المفتاحُ إلى businesses يقفلها لحظةً: لا ينتظر بيعًا جاريًا، يفشل نظيفًا ويُعاد
set local statement_timeout = '60s';
do $$ begin
  if to_regclass('public.bio_visits') is not null then raise exception 'ALREADY: نُفّذ من قبل'; end if;
end $$;

create table bio_visits (
  business_id bigint not null,
  day date not null,
  kind varchar(16) not null,
  key varchar(64) not null default '',
  count bigint not null default 0,
  -- المفتاحُ الأساسيُّ هو فهرسُ القراءة: متجرٌ ثمّ أيّام
  constraint bio_visits_pkey primary key (business_id, day, kind, key),
  constraint bio_visits_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade
);
commit;
