-- تُقرأ قبل up.sql وبعده وتُقارَن: ما لا يجوز أن تمسّه الجداولُ الجديدة. وأرقامُ واتساب وأتمتتُها القائمة لكلّ متجرٍ منها
select 'businesses  ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, plan_id, status, starts_at, ends_at, whatsapp_mode, whatsapp_enabled), ',' order by id), '')) from businesses;
select 'users       ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, role), ',' order by id), '')) from users;
select 'numbers     ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, waba_id, phone_number_id, coexistence, billing_exempt), ',' order by id), '')) from whatsapp_connections;
select 'automations ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, channel, status, keywords::text), ',' order by id), '')) from channel_automations;
