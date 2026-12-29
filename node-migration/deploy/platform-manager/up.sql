-- مديرُ المنصّة: ما تضيفه شيفرةُ Node هذه إلى القاعدة. يطابق ترحيلَ Laravel 2027_01_19_090000 حرفًا (verify.sh)، ولا يلزمه كودُ Laravel الجديد.
--   psql "$DB" -v ON_ERROR_STOP=1 -f up.sql       معاملةٌ واحدة: كلُّها أو لا شيء. إضافةٌ فقط، ولا يمسّ شركةً ولا اشتراكًا ولا فاتورة.
begin;
set local lock_timeout = '3s';            -- لا ينتظر بيعًا جاريًا: يفشل نظيفًا ويُعاد
set local statement_timeout = '60s';
set local timezone = 'Asia/Muscat';
do $$ begin
  if exists (select 1 from migrations where migration = '2027_01_19_090000_the_platform_sells_by_sector_and_prices_each_cycle') then raise exception 'ALREADY: نُفّذ من قبل'; end if;
  if not exists (select 1 from plans where code = 'basic') then raise exception 'STOP: لا باقةَ أساسيّةً برمز basic'; end if;
end $$;

alter table plans add column semiannual_price numeric(10,3), add column for_new_subscriptions boolean not null default true, add column for_combined boolean not null default false;
alter table plan_policy_prices add column semiannual_price numeric(10,3);
alter table subscription_addons add column semiannual_price numeric(10,3), add column setup_fee numeric(10,3), add column kind varchar(12) not null default 'addon', add column app_status varchar(12) not null default 'available', add column activation_terms text, add column renewal_terms text;
create index subscription_addons_kind_index on subscription_addons (kind);

create table subscription_addon_sectors (id bigserial not null primary key, subscription_addon_id bigint not null, sector_id bigint not null, created_at timestamp(0), updated_at timestamp(0));
alter table subscription_addon_sectors add constraint subscription_addon_sectors_subscription_addon_id_foreign foreign key (subscription_addon_id) references subscription_addons (id) on delete cascade;
alter table subscription_addon_sectors add constraint subscription_addon_sectors_sector_id_foreign foreign key (sector_id) references sectors (id) on delete cascade;
alter table subscription_addon_sectors add constraint addon_sector_unique unique (subscription_addon_id, sector_id);
create index subscription_addon_sectors_sector_id_index on subscription_addon_sectors (sector_id);

create table business_sectors (id bigserial not null primary key, business_id bigint not null, sector_id bigint not null, created_at timestamp(0), updated_at timestamp(0));
alter table business_sectors add constraint business_sectors_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade;
alter table business_sectors add constraint business_sectors_sector_id_foreign foreign key (sector_id) references sectors (id) on delete restrict;
alter table business_sectors add constraint business_sectors_business_id_sector_id_unique unique (business_id, sector_id);
create index business_sectors_sector_id_index on business_sectors (sector_id);

create table plan_price_locks (id bigserial not null primary key, business_id bigint not null, plan_id bigint not null, monthly_price numeric(10,3) not null, semiannual_price numeric(10,3), yearly_price numeric(10,3) not null, created_at timestamp(0), updated_at timestamp(0));
alter table plan_price_locks add constraint plan_price_locks_business_id_foreign foreign key (business_id) references businesses (id) on delete cascade;
alter table plan_price_locks add constraint plan_price_locks_plan_id_foreign foreign key (plan_id) references plans (id) on delete cascade;
alter table plan_price_locks add constraint plan_price_locks_business_id_plan_id_unique unique (business_id, plan_id);
create index plan_price_locks_plan_id_index on plan_price_locks (plan_id);

alter table signup_requests add column source varchar(12) not null default 'platform', add column converts_business_id bigint;
alter table signup_requests add constraint signup_requests_converts_business_id_foreign foreign key (converts_business_id) references businesses (id) on delete set null;
create index signup_requests_converts_business_id_index on signup_requests (converts_business_id);

update subscription_addons set kind = 'integration' where capability in ('whatsapp_business_app', 'whatsapp_api', 'instagram', 'whatsapp_own_number') or code = 'api_integrations';

-- قطاعُ التجارة الإلكترونيّة وباقتُه الأساسيّة بسعر الأساسيّة وحدودِها اليوم، والتطبيقان — غيرُ معروضين للبيع
insert into sectors (code, name, name_en, icon, sort, active, system, created_at, updated_at)
  select 'ecommerce', 'التجارة الإلكترونية', 'E-commerce', 'shopping-cart', 2, true, 'abaad', localtimestamp(0), localtimestamp(0) where not exists (select 1 from sectors where code = 'ecommerce');
insert into plans (code, sector_id, name, name_en, monthly_price, yearly_price, color, is_popular, features, capabilities, max_branches, max_employees, max_products, for_new_subscriptions, for_combined, created_at, updated_at)
  select 'ecommerce_basic', s.id, 'أساسية التجارة الإلكترونية', 'E-commerce basic plan', b.monthly_price, b.yearly_price, 'primary', false,
    '["المتجر الإلكتروني","المنتجات والمخزون","العملاء","الطلبات ولوحة التجهيز","الشحن والتوصيل","الفواتير","المالية والتقارير الأساسية"]', '["website"]', b.max_branches, b.max_employees, b.max_products, true, true, localtimestamp(0), localtimestamp(0)
  from plans b, sectors s where b.code = 'basic' and s.code = 'ecommerce' and not exists (select 1 from plans where code = 'ecommerce_basic');
insert into plan_policy_prices (plan_id, policy, monthly_price, yearly_price, created_at, updated_at)
  select e.id, p.policy, p.monthly_price, p.yearly_price, localtimestamp(0), localtimestamp(0) from plan_policy_prices p join plans b on b.id = p.plan_id and b.code = 'basic' cross join (select id from plans where code = 'ecommerce_basic') e
  where not exists (select 1 from plan_policy_prices x where x.plan_id = e.id and x.policy = p.policy) order by p.id;
insert into subscription_addons (code, name, name_en, pricing, app_status, sort, kind, unit, for_sale, for_new_merchants, created_at, updated_at)
  select v.*, 'integration', 'store', false, false, localtimestamp(0), localtimestamp(0) from (values ('payment_gateways', 'بوابات الدفع الإلكتروني', 'Online payment gateways', 'free', 'available', 100), ('shipping_companies', 'شركات الشحن', 'Shipping companies', 'quote', 'coming_soon', 110)) v(code, name, name_en, pricing, app_status, sort)
  where not exists (select 1 from subscription_addons a where a.code = v.code) order by v.sort;
insert into subscription_addon_plans (subscription_addon_id, plan_id, mode, created_at, updated_at)
  select a.id, p.id, 'included', localtimestamp(0), localtimestamp(0) from subscription_addons a cross join plans p where a.code = 'payment_gateways' and not exists (select 1 from subscription_addon_plans x where x.subscription_addon_id = a.id and x.plan_id = p.id) order by p.id;
insert into subscription_addon_plans (subscription_addon_id, plan_id, mode, created_at, updated_at)
  select a.id, p.id, case when a.capability = 'website' then 'included' else 'eligible' end, localtimestamp(0), localtimestamp(0) from subscription_addons a cross join plans p
  where p.code = 'ecommerce_basic' and a.code not in ('whatsapp_own_number', 'shipping_companies') and not exists (select 1 from subscription_addon_plans x where x.subscription_addon_id = a.id and x.plan_id = p.id) order by a.id;

-- ليعرفه Laravel لو نُقل إليه الكودُ يومًا، فلا يعيده
insert into migrations (migration, batch) select '2027_01_19_090000_the_platform_sells_by_sector_and_prices_each_cycle', max(batch) + 1 from migrations;
commit;
