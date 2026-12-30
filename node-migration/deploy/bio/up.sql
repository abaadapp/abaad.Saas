-- صفحة الروابط: جداولُها الثلاثة. إضافةٌ فقط، ولا يمسّ جدولًا قائمًا ولا صفًّا.
--   psql "$DB" -v ON_ERROR_STOP=1 -f up.sql       معاملةٌ واحدة: كلُّها أو لا شيء. باسم صاحب الجداول، كي يقرأها ويكتبها النظام
begin;
set local lock_timeout = '3s';            -- المفاتيحُ إلى businesses وusers تقفلهما لحظةً: لا ينتظر بيعًا جاريًا، يفشل نظيفًا ويُعاد
set local statement_timeout = '60s';
do $$ begin
  if to_regclass('public.bio_pages') is not null or to_regclass('public.bio_versions') is not null or to_regclass('public.bio_handles') is not null then raise exception 'ALREADY: نُفّذ من قبل'; end if;
end $$;

create table bio_pages (
  id bigserial primary key,
  business_id bigint not null,
  handle varchar(40) not null,
  draft json not null,
  draft_revision integer not null default 0,
  published_version_id bigint,
  published_revision integer,
  paused boolean not null default false,
  published_at timestamp(0),
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint bio_pages_business_id_unique unique (business_id),
  constraint bio_pages_handle_unique unique (handle),
  constraint bio_pages_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade
);
create table bio_versions (
  id bigserial primary key,
  bio_page_id bigint not null,
  business_id bigint not null,
  number integer not null,
  payload json not null,
  created_by bigint,
  published_at timestamp(0),
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint bio_versions_page_number_unique unique (bio_page_id, number),
  constraint bio_versions_bio_page_id_foreign foreign key (bio_page_id) references bio_pages (id) on delete cascade,
  constraint bio_versions_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade,
  constraint bio_versions_created_by_foreign foreign key (created_by) references users (id) on delete set null
);
create index bio_versions_business_id_index on bio_versions (business_id);
create index bio_versions_created_by_index on bio_versions (created_by);
-- الصفحةُ تشير إلى نسختها والنسخةُ إلى صفحتها، كحلقة websites
alter table bio_pages add constraint bio_pages_published_version_id_foreign foreign key (published_version_id) references bio_versions (id) on delete set null;
create index bio_pages_published_version_id_index on bio_pages (published_version_id);
-- الأسماءُ القديمة: تبقى لصاحبها وتحوّل إلى اسمه الحاليّ
create table bio_handles (
  id bigserial primary key,
  business_id bigint not null,
  handle varchar(40) not null,
  created_at timestamp(0),
  updated_at timestamp(0),
  constraint bio_handles_handle_unique unique (handle),
  constraint bio_handles_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade
);
create index bio_handles_business_id_index on bio_handles (business_id);
commit;
