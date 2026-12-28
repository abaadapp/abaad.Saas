-- ما كتبه الاختبارُ في متجر العرض وهل يستقيم. قراءةٌ وحدها، بلا أسماءٍ ولا هواتف.   sudo -u postgres psql -qX -d abaad -v shop=11 -v mins=60 < check.sql
\pset format unaligned
\pset tuples_only on
\pset fieldsep '  '
begin transaction read only;
select ((now() at time zone 'Asia/Muscat') - make_interval(mins => :mins))::timestamp as t \gset
select not is_demo as bad from businesses where id = :shop \gset
\if :bad
\echo STOP: not a demo shop
\quit
\endif
\echo == sales (number, total, status, paid by, entries, pieces)
select number, total, case when is_held then 'held' else status end, payment_method, 'entries=' || (select count(*) from journal_entries j where j.sourceable_id = o.id and j.sourceable_type = 'App\Models\Order'), 'pieces=' || coalesce((select sum(i.quantity) from order_items i where i.order_id = o.id), 0) from orders o where business_id = :shop and updated_at >= :'t' order by id desc limit 15;
\echo == stock moves (what, how many, product, left in that branch now)
select m.type, m.quantity, '#' || m.product_id, (select s.quantity from branch_stocks s where s.product_id = m.product_id and s.branch_id = m.branch_id limit 1) from inventory_movements m where m.business_id = :shop and m.created_at >= :'t' order by m.id desc limit 15;
\echo == rows written by table
select format('select %L, count(*) from %I where business_id = %s and created_at >= %L having count(*) > 0', table_name, table_name, :shop, :'t') from information_schema.columns c where table_schema = 'public' and column_name = 'business_id' and exists (select 1 from information_schema.columns d where d.table_schema = 'public' and d.table_name = c.table_name and d.column_name = 'created_at') and exists (select 1 from pg_class k where k.relname = c.table_name and k.relkind = 'r') order by table_name \gexec
\echo == must all be 0
select 'entries that do not balance', count(*) from (select e.id from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = :shop group by e.id having round(sum(l.debit) - sum(l.credit), 3) <> 0) x;
select 'finished sales without an entry', count(*) from orders o where business_id = :shop and created_at >= :'t' and not is_held and status = 'مكتمل' and total > 0 and not exists (select 1 from journal_entries j where j.sourceable_id = o.id and j.sourceable_type = 'App\Models\Order');
select 'the same sale sent twice', count(*) from (select client_uuid from orders where business_id = :shop and client_uuid is not null group by 1 having count(*) > 1) x;
select 'the same sale number twice', count(*) from (select number from orders where business_id = :shop group by 1 having count(*) > 1) x;
select 'the same invoice number twice', count(*) from (select number from customer_invoices where business_id = :shop and number is not null group by 1 having count(*) > 1) x;
select 'the same entry twice', count(*) from (select sourceable_type, sourceable_id, source from journal_entries where business_id = :shop and created_at >= :'t' and sourceable_id is not null and reverses_id is null group by 1, 2, 3 having count(*) > 1) x;
select 'a payment request taken twice', count(*) from (select request_key from customer_payments where business_id = :shop and request_key is not null group by 1 having count(*) > 1) x;
select 'jobs that failed', count(*) from failed_jobs where failed_at >= :'t'::timestamp;
rollback;
