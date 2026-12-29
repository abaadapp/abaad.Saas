-- يسحب up.sql كلَّه، قبل أن يُستعمل. ومتى استُعمل امتنع: عندها يعود الكودُ وحدَه، والأعمدةُ الزائدة لا تضرّ الشيفرةَ السابقة.
begin;
set local lock_timeout = '3s';
do $$ begin
  if exists (select 1 from plan_price_locks) or exists (select 1 from business_sectors) or exists (select 1 from subscription_addon_sectors) or exists (select 1 from signup_requests where converts_business_id is not null)
     or exists (select 1 from businesses where plan_id in (select id from plans where code = 'ecommerce_basic') or sector_id in (select id from sectors where code = 'ecommerce'))
     or exists (select 1 from plans where sector_id in (select id from sectors where code = 'ecommerce') and code is distinct from 'ecommerce_basic')
     or exists (select 1 from business_addons e join subscription_addons a on a.id = e.subscription_addon_id where a.code in ('payment_gateways', 'shipping_companies'))
     or exists (select 1 from addon_orders o join subscription_addons a on a.id = o.subscription_addon_id where a.code in ('payment_gateways', 'shipping_companies')) then raise exception 'STOP: على الجداول عمل — يُرجَع الكودُ وحده'; end if;
end $$;
delete from subscription_addon_plans where plan_id in (select id from plans where code = 'ecommerce_basic') or subscription_addon_id in (select id from subscription_addons where code in ('payment_gateways', 'shipping_companies'));
delete from plan_policy_prices where plan_id in (select id from plans where code = 'ecommerce_basic');
delete from plans where code = 'ecommerce_basic';
delete from sectors where code = 'ecommerce';
delete from subscription_addons where code in ('payment_gateways', 'shipping_companies');
alter table signup_requests drop constraint signup_requests_converts_business_id_foreign, drop column converts_business_id, drop column source;
drop table plan_price_locks, business_sectors, subscription_addon_sectors;
alter table subscription_addons drop column semiannual_price, drop column setup_fee, drop column kind, drop column app_status, drop column activation_terms, drop column renewal_terms;
alter table plan_policy_prices drop column semiannual_price;
alter table plans drop column semiannual_price, drop column for_new_subscriptions, drop column for_combined;
delete from migrations where migration = '2027_01_19_090000_the_platform_sells_by_sector_and_prices_each_cycle';
commit;
