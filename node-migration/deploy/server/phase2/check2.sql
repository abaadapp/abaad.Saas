-- الفواتيرُ والمشترياتُ في متجر العرض. قراءةٌ وحدها، بلا أسماء.   sudo -u postgres psql -qXAt -F '  ' -d abaad -v shop=11 -v mins=45 < check2.sql
begin transaction read only;
select ((now() at time zone 'Asia/Muscat') - make_interval(mins => :mins))::timestamp as t \gset
\echo == invoices (number, status, total, allocated, points rows, entries)
select coalesce(i.number, 'draft'), i.status, i.total, 'paid=' || coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null), 0), 'points=' || (select count(*) from point_transactions x where x.customer_invoice_id = i.id), 'entries=' || (select count(*) from journal_entries j where j.sourceable_id = i.id and j.sourceable_type like '%CustomerInvoice') from customer_invoices i where i.business_id = :shop and i.updated_at >= :'t' order by i.id;
\echo == payments (number, amount, method, entries)
select p.number, p.amount, p.method, 'entries=' || (select count(*) from journal_entries j where j.sourceable_id = p.id and j.sourceable_type like '%CustomerPayment') from customer_payments p where p.business_id = :shop and p.created_at >= :'t' order by p.id;
\echo == quotations, purchase orders, expenses
select 'quotation', number, status, total from quotations where business_id = :shop and updated_at >= :'t';
select 'purchase', number, status, total from purchase_orders where business_id = :shop and updated_at >= :'t';
select 'expense', reference, amount, 'deleted=' || (deleted_at is not null) from expenses where business_id = :shop and created_at >= :'t';
\echo == every new entry (source, account:debit-credit)
select j.id, j.source, string_agg(a.code || ':' || (l.debit - l.credit), ' ' order by a.code) from journal_entries j join journal_lines l on l.journal_entry_id = j.id join accounts a on a.id = l.account_id where j.business_id = :shop and j.created_at >= :'t' group by j.id, j.source order by j.id;
\echo == files opened or uploaded
select 'products with a new picture', count(*) from products where business_id = :shop and updated_at >= :'t' and coalesce(image, '') <> '';
rollback;
