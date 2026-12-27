-- المطابقةُ اليوميّة: قراءةٌ وحدها، أعدادٌ بلا أسماءٍ ولا مبالغ.   sudo -u postgres psql -d abaad -v days=1 -f reconcile.sql
\pset format unaligned
\if :{?days} \else \set days 1 \endif
begin transaction read only;
with since as (select (now() at time zone 'Asia/Muscat') - make_interval(days => :days) as t)
select 'sales in the period' as what, count(*) as n, '' as must_be from orders, since where created_at >= t and not is_held
union all select 'entries that do not balance', count(*), '0' from (select e.id from journal_entries e join journal_lines l on l.journal_entry_id = e.id, since where e.created_at >= t group by e.id having round(sum(l.debit) - sum(l.credit), 3) <> 0) x
union all select 'paid sales without an entry', count(*), '0' from orders o, since where o.created_at >= t and o.created_at < (now() at time zone 'Asia/Muscat') - interval '10 minutes' and not o.is_held and o.status = 'مكتمل' and o.total > 0 and not exists (select 1 from journal_entries j where j.sourceable_id = o.id and j.sourceable_type = 'App\Models\Order')
union all select 'the same sale number twice', count(*), '0' from (select business_id, number from orders group by 1, 2 having count(*) > 1) x
union all select 'the same invoice number twice', count(*), '0' from (select business_id, number from customer_invoices where number is not null group by 1, 2 having count(*) > 1) x
union all select 'the same sale sent twice', count(*), '0' from (select business_id, client_uuid from orders where client_uuid is not null group by 1, 2 having count(*) > 1) x
union all select 'jobs that failed', count(*), '0' from failed_jobs, since where failed_at >= t
union all select 'jobs waiting over an hour', count(*), '0' from jobs where available_at < extract(epoch from now()) - 3600;
rollback;
