-- قراءةٌ وحدها. قبل الترحيل وبعده: الأسطرُ الأولى لا تتغيّر. وبعد الاستعمال: أيعود الكودُ وحدَه بلا أثر؟
\pset format unaligned
\pset tuples_only on
select 'businesses    ' || count(*) || ' ' || md5(string_agg(concat_ws('|', id, plan_id, sector_id, status, starts_at, ends_at, pricing_policy), ',' order by id)) from businesses where plan_id is distinct from coalesce((select id from plans where code = 'ecommerce_basic'), 0);
select 'subscriptions ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, plan_id, amount, status, cycle, starts_at, ends_at), ',' order by id), '')) from subscriptions;
select 'invoices      ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, number, business_id, amount, status, kind), ',' order by id), '')) from invoices;
select 'plans         ' || count(*) || ' ' || md5(string_agg(concat_ws('|', id, name, code, monthly_price, yearly_price, capabilities, max_branches, max_employees, max_products), ',' order by id)) from plans where code is distinct from 'ecommerce_basic';
select 'agreements    ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, features, limits, renewal_price, cycle), ',' order by id), '')) from subscription_agreements;
select exists (select 1 from information_schema.tables where table_name = 'plan_price_locks') as up \gset
\if :up
select 'سعرٌ مثبَّت: ' || count(*) from plan_price_locks;
select 'قسمٌ مغلق: ' || count(*) from subscription_agreements where features::text ~ '"module_[a-z]+": ?false';
select 'شركاتٌ على باقة التجارة الإلكترونيّة: ' || count(*) from businesses where plan_id = (select id from plans where code = 'ecommerce_basic');
select case when (select count(*) from plan_price_locks) + (select count(*) from subscription_agreements where features::text ~ '"module_[a-z]+": ?false')
  + (select count(*) from plans where semiannual_price <> monthly_price * 6) + (select count(*) from plan_policy_prices where semiannual_price <> monthly_price * 6) + (select count(*) from subscription_addons where semiannual_price <> monthly_price * 6) = 0 then 'CODE-MAY-RETURN: yes' else 'CODE-MAY-RETURN: NO — اقرأ README «التراجع بعد الاستعمال»' end;
\else
select 'لم يُرحَّل بعد';
\endif
