-- C8 — صفوفٌ كالتي تكتبها بذورُ غيرنا بالمفاتيح التي نستعملها، وتسلسلاتٌ تقدّمت: بها يُثبت أنّ بيانات القسم مستقلّة (C8_FOREIGN=1 bash c8/db.sh seed)
insert into customer_payment_links (business_id, reference, amount, currency, status, is_live, customer_id, customer_payment_id, provider_transaction_id, created_at, updated_at)
  select p.business_id, 'foreign-' || p.id, p.amount, 'OMR', 'paid', true, p.customer_id, p.id, 'TX' || p.business_id || (row_number() over (partition by p.business_id order by p.id) - 1), now(), now()
  from customer_payments p where not exists (select 1 from customer_payment_links l where l.customer_payment_id = p.id);
insert into whatsapp_connections (owner_type, business_id, provider, purpose, status, phone_number_id, waba_id, supports_inbox, coexistence, billing_exempt, created_at, updated_at)
  select 'business', b, 'meta_cloud', 'notifications', 'active', '61000000000000' || b, '60000000000000' || b, false, false, true, now(), now() from unnest(array[1, 5]) b;
insert into whatsapp_template_mappings (scope_type, business_id, event_type, template_name, language_code, enabled, created_at, updated_at)
  select 'business', b, 'order_ready', 'foreign', 'ar', true, now(), now() from unnest(array[1, 5]) b on conflict do nothing;
insert into payment_gateways (business_id, provider, active, created_at, updated_at) values (7, 'paymob', false, now(), now()) on conflict do nothing;
insert into settings (business_id, key, value, created_at, updated_at) values (5, 'ribbon_portal_staff', '{}', now(), now()), (1, 'custom_occasions', '[]', now(), now()), (1, 'wa_on_out_for_delivery', '1', now(), now());
select setval(pg_get_serial_sequence(t, 'id'), nextval(pg_get_serial_sequence(t, 'id')) + 7777)
  from unnest(array['orders', 'order_items', 'customers', 'customer_invoices', 'customer_payments', 'products', 'users', 'journal_entries', 'transactions', 'coupons', 'boutiques']) t;
