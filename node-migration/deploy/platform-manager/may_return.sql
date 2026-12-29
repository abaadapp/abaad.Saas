-- ما كُتب بعد up.sql ولا تعرفه حزمةُ Node السابقة ولا Laravel بلا جسر. فراغٌ: الرجوعُ إليها لا يغيّر سعرًا ولا صلاحيّة. يقرؤه install.sh back فيمتنع
select string_agg(n || ' ' || what, ', ') from (
  select count(*) n, 'locked prices' what from plan_price_locks
  union all select count(*), 'closed sections' from subscription_agreements where features::text ~ '"module_[a-z]+": ?false'
  union all select (select count(*) from plans where semiannual_price <> monthly_price * 6) + (select count(*) from plan_policy_prices where semiannual_price <> monthly_price * 6) + (select count(*) from subscription_addons where semiannual_price <> monthly_price * 6), 'half-year prices'
  union all select count(*), 'companies on the e-commerce plan' from businesses where plan_id in (select id from plans where code = 'ecommerce_basic')
  union all select count(*), 'open conversions of a trial' from signup_requests where converts_business_id is not null and status not in ('completed', 'cancelled')
) x where n > 0;
