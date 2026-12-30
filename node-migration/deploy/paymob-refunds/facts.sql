-- ما لا يجوز أن يتبدّل بهذه الزيادة: يُقرأ قبلها وبعدها سواءً
select 'settlements    ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, business_id, coalesce(bank_account_id, 0), gross, fee, net, settled_on, status, coalesce(journal_entry_id, 0)), ',' order by id), '')) from paymob_settlements;
select 'items          ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, paymob_settlement_id, coalesce(store_payment_intent_id, 0), coalesce(customer_payment_link_id, 0), source, amount, booked), ',' order by id), '')) from paymob_settlement_items;
select 'site payments  ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, amount, status, coalesce(order_id, 0), coalesce(refund_status, '-')), ',' order by id), '')) from store_payment_intents;
select 'link payments  ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, amount, status, coalesce(customer_payment_id, 0)), ',' order by id), '')) from customer_payment_links;
select 'bank lines     ' || count(*) || ' ' || md5(coalesce(string_agg(concat_ws('|', id, date, amount, coalesce(transaction_id, 0), match_status), ',' order by id), '')) from bank_statement_lines;
select 'clearing       ' || count(*) || ' ' || coalesce(sum(l.debit - l.credit), 0) from journal_lines l join accounts a on a.id = l.account_id where a.system_key = 'paymob_clearing';
