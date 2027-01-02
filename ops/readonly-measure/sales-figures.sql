-- ABAAD: the sales figures of today's release against those of #553, day by day, on an isolated restored copy. Reads only.
--   abaad-backup measure latest sales-figures.sql
-- Shops are named by their number. No customer, product, invoice number or free text is printed. What it prints stays on the server's screen:
-- it is never committed. node-migration/tests/sales-figures-sql.test.mjs holds it to what the screens of both releases say.
\pset footer off
\pset null '-'
\set revenue '''إيراد'''
\set sale '''مبيعات'''
\set credit_note '''إشعار دائن'''
\set cancelled '''ملغي'''
\set an_order '''App\134Models\134Order'''
\set a_paper '''(Order|CustomerInvoice|CustomerCreditNote|CustomerDebitNote)$'''

select (current_database() ~ '^abaad_restoretest_[0-9]{14}$') as ok \gset
\if :ok
\else
\echo REFUSED: this is not an isolated restore-test database
\quit
\endif

-- what every posted entry adds to sales (its tax too, where it has revenue), to revenue, and to the other costs of goods
create temp table entry_worth as
select e.id, e.business_id as shop, e.entry_date as day, e.reverses_id, e.source, e.sourceable_type, e.sourceable_id,
  (e.sourceable_id is null and exists (select 1 from journal_entries m where m.id = coalesce(e.reverses_id, e.id) and m.source = :sale
    and exists (select 1 from orders o where o.business_id = m.business_id and not o.is_held and o.status <> :cancelled and o.total <> 0
      and o.ordered_at >= date_trunc('month', m.entry_date) and o.ordered_at < date_trunc('month', m.entry_date) + interval '1 month'
      and not exists (select 1 from journal_entries i where i.sourceable_type = :an_order and i.sourceable_id = o.id and i.source = :sale and i.posted and i.reverses_id is null and i.reversed_at is null)))) as month_in_one,
  coalesce(sum(l.credit - l.debit) filter (where a.type = :revenue and (a.system_key is null or a.system_key not in ('other_income', 'boutique_shares'))), 0)
    + case when bool_or(a.type = :revenue) then coalesce(sum(l.credit - l.debit) filter (where a.system_key = 'tax_payable'), 0) else 0 end as worth,
  coalesce(sum(l.credit - l.debit) filter (where a.type = :revenue), 0) as revenue,
  coalesce(sum(l.debit - l.credit) filter (where a.type = 'مصروف' and (a.system_key is null or a.system_key not in ('cogs', 'consigned_cogs'))), 0) as spent
from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id and a.business_id = e.business_id
where e.posted group by e.id;
create temp table undone_entry as
select u.id, u.shop, u.day, u.again, case when u.again is not null or u.by_hand then least(w.worth + coalesce(n.worth, 0), 0) else w.worth end as back,
  (u.again is not null and n.day <> u.day) as apart
from (select r.id, r.shop, r.day, r.reverses_id is null and r.source <> :credit_note as by_hand, case when r.source_type = :an_order and s.source = :sale then
    (select min(p.id) from entry_worth p where p.sourceable_type = r.source_type and p.sourceable_id = r.source_id and p.shop = r.shop and p.source = :sale and p.reverses_id is null and p.id > r.id) end as again
  from (select id, shop, day, reverses_id, source, sourceable_type as source_type, sourceable_id as source_id from entry_worth
    where not month_in_one and (reverses_id is not null or source = :credit_note or sourceable_type is null or sourceable_type !~ :a_paper)) r
  left join journal_entries s on s.id = r.reverses_id) u
join entry_worth w on w.id = u.id left join entry_worth n on n.id = u.again;
-- a sale that stands and has no living entry is in sales by its order (the books refused it, or its month was posted in one entry)
create temp table unposted as
select o.business_id as shop, o.ordered_at::date as day, o.total, exists (select 1 from entry_worth m where m.shop = o.business_id and m.source = :sale and m.sourceable_id is null) as by_month
from orders o where not o.is_held and o.status <> :cancelled and o.total <> 0
  and not exists (select 1 from journal_entries e where e.sourceable_type = :an_order and e.sourceable_id = o.id and e.business_id = o.business_id and e.source = :sale and e.posted and e.reverses_id is null and e.reversed_at is null);
create temp table sales_now as
select shop, day, sum(net) as net, sum(net) - sum(back) as gross, -sum(back) as undone, sum(revenue) as revenue, sum(spent) as spent
from (select shop, day, case when month_in_one then 0 else worth end as net, 0 as back, revenue, spent from entry_worth union all select shop, day, total, 0, 0, 0 from unposted union all select shop, day, 0, back, 0, 0 from undone_entry) x group by shop, day;
-- today's card: the orders that stand, by their hour, and the customer invoices of the books
create temp table sales_before as
select shop, day, sum(v) as sales from (
  select o.business_id as shop, o.ordered_at::date as day, o.total as v from orders o where not o.is_held and o.status <> :cancelled
  union all
  select e.business_id, e.entry_date, l.credit - l.debit from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id and a.business_id = e.business_id
    left join journal_entries orig on orig.id = e.reverses_id
  where e.posted and ((e.reverses_id is null and e.source in ('فاتورة عميل', :credit_note, 'إشعار مدين')) or orig.source in ('فاتورة عميل', :credit_note, 'إشعار مدين'))
    and (a.system_key = 'tax_payable' or a.type = :revenue)
    and not exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id where cn.customer_credit_note_id = e.sourceable_id and e.sourceable_type like '%CustomerCreditNote' and co.status = :cancelled)
) x group by shop, day;
-- the cost of each order that was sold, its day, and the day on which its sale was undone
create temp table order_cost as
select o.id, o.business_id as shop, o.ordered_at::date as sold_on, (o.status = :cancelled) as cancelled,
  (select max(r.entry_date) from journal_entries s join journal_entries r on r.reverses_id = s.id and r.posted where s.business_id = o.business_id and s.sourceable_type = :an_order and s.sourceable_id = o.id and s.source = :sale) as undone_on,
  (select coalesce(sum(i.cost * i.quantity + case when i.cost > 0 or i.boutique_id is not null then 0 else coalesce(p.cost, 0) * i.quantity end), 0) from order_items i left join products p on p.id = i.product_id and p.business_id = o.business_id where i.order_id = o.id)
  + (select coalesce(sum(coalesce(ad.cost, 0) * ad.quantity), 0) from order_item_addons ad join order_items i on i.id = ad.order_item_id where i.order_id = o.id) as cost
from orders o where not o.is_held;
create temp table cost_days as
select shop, day, sum(was) as was, sum(becomes) as becomes, count(*) filter (where undoing) as undone from (
  select shop, sold_on as day, cost as was, cost as becomes, false as undoing from order_cost where not cancelled
  union all select shop, sold_on, 0, cost, false from order_cost where cancelled and undone_on is not null
  union all select shop, undone_on, 0, -cost, true from order_cost where cancelled and undone_on is not null
  union all select e.business_id, e.entry_date, l.debit - l.credit, l.debit - l.credit, false from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id and a.business_id = e.business_id left join journal_entries orig on orig.id = e.reverses_id
    where e.posted and (a.system_key = 'consigned_cogs' or (a.system_key = 'cogs' and (e.source in ('تكلفة قطع فاتورة بوتيك', 'مرتجع بوتيك') or (e.reverses_id is null and e.source = 'customer_invoice_cost') or orig.source = 'customer_invoice_cost')))
) x group by shop, day;
create temp table compared as
select shop, day, coalesce(b.sales, 0) as before, coalesce(n.gross, 0) as gross, coalesce(n.undone, 0) as undone, coalesce(n.net, 0) as net,
  coalesce(n.revenue, 0) - coalesce(c.was, 0) - coalesce(n.spent, 0) as profit_before, coalesce(n.revenue, 0) - coalesce(c.becomes, 0) - coalesce(n.spent, 0) as profit_after
from sales_now n full join sales_before b using (shop, day) full join cost_days c using (shop, day);

\echo
\echo == 1. checks: every line should say OK
with accounts_say as (select e.business_id as shop, e.entry_date as day, sum(l.credit - l.debit) filter (where a.type = 'إيراد') as revenue, sum(l.credit - l.debit) filter (where a.system_key in ('other_income', 'boutique_shares')) as others,
    sum(l.credit - l.debit) filter (where a.system_key = 'tax_payable' and exists (select 1 from journal_lines rl join accounts ra on ra.id = rl.account_id where rl.journal_entry_id = e.id and ra.type = 'إيراد')) as tax
  from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id and a.business_id = e.business_id where e.posted group by 1, 2),
checks(n, what, bad) as (
  select 1, 'net of sales is what the accounts hold and the orders that wait for an entry', count(*) from sales_now s left join accounts_say a using (shop, day) left join (select shop, day, sum(total) as total from unposted group by 1, 2) o using (shop, day) left join (select shop, day, sum(worth) as worth from entry_worth where month_in_one group by 1, 2) m using (shop, day)
    where abs(s.net - (coalesce(a.revenue, 0) - coalesce(a.others, 0) + coalesce(a.tax, 0) + coalesce(o.total, 0) - coalesce(m.worth, 0))) > 0.0005
  union all select 2, 'sold less undone is the net', count(*) from sales_now where abs(gross - undone - net) > 0.0005
  union all select 3, 'no day has returns below zero', count(*) from sales_now where undone < -0.0005
  union all select 4, 'a corrected sale is written again on the day it was undone', count(*) from undone_entry where apart
  union all select 5, 'profit of each shop over all its days is the same before and after', count(*) from (select shop from compared group by shop having abs(sum(profit_before) - sum(profit_after)) > 0.0005) x
  union all select 6, 'no sale is undone before its day', count(*) from order_cost where cancelled and undone_on < sold_on)
select n, what, case when bad = 0 then 'OK' else 'LOOK: ' || bad end as result from checks order by n;

\echo
\echo == 2. sales by shop and month: what the card says today, and what it will say
select shop, to_char(day, 'YYYY-MM') as month, sum(before)::numeric(14,3) as card_today, sum(gross)::numeric(14,3) as sold, sum(undone)::numeric(14,3) as undone, sum(net)::numeric(14,3) as net,
  (sum(net) - sum(before))::numeric(14,3) as net_less_today, count(*) filter (where before < -0.0005) as days_below_zero_today, count(*) filter (where gross < -0.0005) as days_below_zero_then
from compared group by 1, 2 having bool_or(abs(before) + abs(gross) + abs(undone) > 0.0005) order by 1, 2;

\echo
\echo == 3. why a net may differ from the card of today (all shops, all days)
select (select count(*) from unposted where not by_month) as sales_waiting_for_an_entry, (select count(*) from unposted where by_month) as sales_posted_by_the_month, (select count(*) from entry_worth where month_in_one) as entries_of_a_month, (select count(*) from entry_worth where source = :sale and sourceable_id is null and not month_in_one) as months_without_orders,
  (select count(*) from orders o join journal_entries e on e.sourceable_type = :an_order and e.sourceable_id = o.id and e.source = :sale and e.posted and e.reverses_id is null and e.reversed_at is null join entry_worth w on w.id = e.id where not o.is_held and o.status <> 'ملغي' and abs(w.worth - o.total) > 0.0005) as orders_whose_entry_differs,
  (select count(*) from orders o join journal_entries e on e.sourceable_type = :an_order and e.sourceable_id = o.id and e.source = :sale and e.posted and e.reverses_id is null and e.reversed_at is null where not o.is_held and o.status <> 'ملغي' and e.entry_date <> o.ordered_at::date) as orders_dated_apart,
  (select count(*) from entry_worth where abs(worth) > 0.0005 and not month_in_one and (sourceable_type is null or sourceable_type !~ :a_paper)) as entries_by_hand,
  (select count(*) from order_cost where cancelled and undone_on > sold_on) as sales_undone_on_a_later_day;

\echo
\echo == 4. the cost of a sale undone on a later day: profit of each month, before and after
select shop, to_char(day, 'YYYY-MM') as month, sum(profit_before)::numeric(14,3) as profit_today, sum(profit_after)::numeric(14,3) as profit_then, (sum(profit_after) - sum(profit_before))::numeric(14,3) as moved, count(*) filter (where abs(profit_after - profit_before) > 0.0005) as days_touched
from compared group by 1, 2 having count(*) filter (where abs(profit_after - profit_before) > 0.0005) > 0 order by 1, 2;

\echo
\echo == 5. the twenty days it changes most
select shop, day, profit_before::numeric(14,3) as profit_today, profit_after::numeric(14,3) as profit_then, (profit_after - profit_before)::numeric(14,3) as moved
from compared where abs(profit_after - profit_before) > 0.0005 order by abs(profit_after - profit_before) desc, shop, day limit 20;

\echo
\echo == END
