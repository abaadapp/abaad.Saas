\pset format aligned
\pset footer off
\pset border 1
\pset null '-'
-- يصف بطاقات اللوحة كما كانت قبل توحيد تعريف المبيعات على الدفتر (reports/ledger.ts salesSides)؛ يبقى أداةَ تدقيقٍ للقراءة فقط
-- القيم التالية أمثلة لا بيانات متجر حقيقيّ: يضع المشغّل رقم المتجر والتواريخ قبل التشغيل، ولا تُرفع مخرجاته
\set biz 1
\set d0 '''2030-01-15'''
\set d1 '''2030-01-16'''
\set m0 '''2030-01-01'''
\set m1 '''2030-02-01'''

select (current_database() ~ '^abaad_restoretest_[0-9]{14}$') as ok \gset
\if :ok
\else
\echo REFUSED: this is not an isolated restore-test database
\quit
\endif

\echo
\echo == 0. clock of this database and newest rows of the shop
select current_setting('TimeZone') as tz, now() as server_now,
  (select max(ordered_at) from orders where business_id = :biz) as newest_order,
  (select max(created_at) from journal_entries where business_id = :biz) as newest_entry;

\echo
\echo == 0b. is this backup as new as the screen? the screen said: 2 orders, 30.400 of orders, 129.800 received
select count(*) as sold_orders_of_the_day, coalesce(sum(total), 0) as their_total,
  (select max(created_at) from orders where business_id = :biz and ordered_at >= :d0 and ordered_at < :d1) as last_order_written,
  (select max(created_at) from journal_entries where business_id = :biz and entry_date >= :d0 and entry_date < :d1) as last_entry_written
from orders where business_id = :biz and not is_held and status <> 'ملغي' and ordered_at >= :d0 and ordered_at < :d1;

\echo
\echo == 1. orders of the day (sold = not held, not cancelled)
select o.id, o.number, o.status, o.is_held, o.channel, o.payment_method, o.payment_status, o.total, o.balance_due,
  o.ordered_at, o.created_at, (o.customer_id is not null) as has_customer,
  (select string_agg(i.number || ':' || i.status, ', ') from customer_invoice_orders x
     join customer_invoices i on i.id = x.customer_invoice_id where x.order_id = o.id) as covering_invoices
from orders o
where o.business_id = :biz and o.ordered_at >= :d0 and o.ordered_at < :d1
order by o.ordered_at;

\echo
\echo == 2. every entry dated that day: its source, what it reverses, and its lines by account
select e.id, e.number, e.entry_date, e.posted, e.source,
  regexp_replace(coalesce(e.sourceable_type, '-'), '^.*\\', '') as of_type, e.sourceable_id as of_id,
  e.reverses_id, r.source as reverses_source, r.entry_date as reverses_date, e.created_at,
  a.code, a.type, coalesce(a.system_key, '-') as system_key, sum(l.debit) as debit, sum(l.credit) as credit
from journal_entries e
join journal_lines l on l.journal_entry_id = e.id
join accounts a on a.id = l.account_id
left join journal_entries r on r.id = e.reverses_id
where e.business_id = :biz and e.entry_date >= :d0 and e.entry_date < :d1
group by e.id, r.id, a.id
order by e.id, a.code;

\echo
\echo == 3. the invoice side of the sales card for that day, entry by entry (this is where a negative number comes from)
select e.id, e.number, e.source, e.reverses_id, r.source as reverses_source, r.entry_date as reverses_date,
  regexp_replace(coalesce(coalesce(r.sourceable_type, e.sourceable_type), '-'), '^.*\\', '') as of_type,
  coalesce(r.sourceable_id, e.sourceable_id) as of_id,
  sum(l.credit - l.debit) filter (where a.type = 'إيراد') as revenue,
  sum(l.credit - l.debit) filter (where a.system_key = 'tax_payable') as tax,
  (exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id
       where cn.customer_credit_note_id = e.sourceable_id and e.sourceable_type like '%CustomerCreditNote' and co.status = 'ملغي')) as left_out_note_of_cancelled_order,
  case when (exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id
       where cn.customer_credit_note_id = e.sourceable_id and e.sourceable_type like '%CustomerCreditNote' and co.status = 'ملغي')) then 0 else sum(l.credit - l.debit) end as counted_in_sales
from journal_entries e
join journal_lines l on l.journal_entry_id = e.id
join accounts a on a.id = l.account_id
left join journal_entries r on r.id = e.reverses_id
where e.business_id = :biz and e.posted and e.entry_date >= :d0 and e.entry_date < :d1
  and ((e.reverses_id is null and e.source in ('فاتورة عميل', 'إشعار دائن', 'إشعار مدين')) or r.source in ('فاتورة عميل', 'إشعار دائن', 'إشعار مدين'))
  and (a.system_key = 'tax_payable' or a.type = 'إيراد') and a.business_id = :biz
group by e.id, r.id
order by e.id;

\echo
\echo == 4. invoices touched that day: issued, cancelled or credited (numbers only, no customer)
select i.id, i.number, i.status, i.issued_at, i.total, i.created_at, i.updated_at,
  (select count(*) from customer_invoice_orders x where x.customer_invoice_id = i.id) as covers_orders,
  (select string_agg(n.number || ' ' || n.amount || ' on ' || n.issued_at || ' ' || n.source, '; ') from customer_credit_notes n where n.customer_invoice_id = i.id) as credit_notes,
  (select string_agg(n.number || ' ' || n.amount || ' on ' || n.issued_at, '; ') from customer_debit_notes n where n.customer_invoice_id = i.id) as debit_notes
from customer_invoices i
where i.business_id = :biz and (
  i.issued_at = :d0 or (i.updated_at >= :d0 and i.updated_at < :d1)
  or exists (select 1 from customer_credit_notes n where n.customer_invoice_id = i.id and n.issued_at = :d0)
  or exists (select 1 from customer_debit_notes n where n.customer_invoice_id = i.id and n.issued_at = :d0)
  or exists (select 1 from journal_entries e where e.business_id = :biz and e.entry_date = :d0 and e.sourceable_id = i.id and e.sourceable_type like '%CustomerInvoice'))
order by i.id;

\echo
\echo == 5. the cards of the day and of the month, each part apart
with w(name, a, b) as (values ('day', :d0::date, :d1::date), ('month', :m0::date, :m1::date)),
lines as (
  select w.name, e.id, e.source, e.reverses_id, r.source as rsource, a.type, a.system_key, l.debit, l.credit,
    (exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id
       where cn.customer_credit_note_id = e.sourceable_id and e.sourceable_type like '%CustomerCreditNote' and co.status = 'ملغي')) as left_out
  from w join journal_entries e on e.business_id = :biz and e.posted and e.entry_date >= w.a and e.entry_date < w.b
  join journal_lines l on l.journal_entry_id = e.id
  join accounts a on a.id = l.account_id and a.business_id = :biz
  left join journal_entries r on r.id = e.reverses_id)
select w.name,
  (select count(*) from orders o where o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= w.a and o.ordered_at < w.b) as sold_orders,
  (select coalesce(sum(o.total), 0) from orders o where o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= w.a and o.ordered_at < w.b) as orders_total,
  (select coalesce(sum(o.tax), 0) from orders o where o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= w.a and o.ordered_at < w.b) as orders_tax,
  (select coalesce(sum(credit - debit), 0) from lines x where x.name = w.name and (x.system_key = 'tax_payable' or x.type = 'إيراد')
     and not x.left_out
     and ((x.reverses_id is null and x.source in ('فاتورة عميل', 'إشعار دائن', 'إشعار مدين')) or x.rsource in ('فاتورة عميل', 'إشعار دائن', 'إشعار مدين'))) as invoice_side_of_sales,
  (select coalesce(sum(credit - debit), 0) from lines x where x.name = w.name and (x.system_key = 'tax_payable' or x.type = 'إيراد') and x.left_out) as notes_of_cancelled_orders_left_out,
  (select coalesce(sum(credit - debit), 0) from lines x where x.name = w.name and x.type = 'إيراد') as ledger_revenue,
  (select coalesce(sum(debit - credit), 0) from lines x where x.name = w.name and x.type = 'مصروف' and (x.system_key is null or x.system_key not in ('cogs', 'consigned_cogs'))) as ledger_operating_expenses,
  (select coalesce(sum(debit - credit), 0) from lines x where x.name = w.name and x.system_key in ('cogs', 'consigned_cogs')) as ledger_cogs
from w;

\echo
\echo == 6. month: revenue of the books by source of entry (a reversal is shown with what it reverses)
select coalesce(r.source, e.source) as source, (e.reverses_id is not null) as is_reversal, count(distinct e.id) as entries,
  sum(l.credit - l.debit) filter (where a.type = 'إيراد') as revenue,
  sum(l.credit - l.debit) filter (where a.system_key = 'tax_payable') as tax
from journal_entries e
join journal_lines l on l.journal_entry_id = e.id
join accounts a on a.id = l.account_id
left join journal_entries r on r.id = e.reverses_id
where e.business_id = :biz and e.posted and e.entry_date >= :m0 and e.entry_date < :m1
  and (a.type = 'إيراد' or a.system_key = 'tax_payable')
group by 1, 2 order by 1, 2;

\echo
\echo == 7. month: is anything counted twice? orders sold AND under an invoice that booked revenue of its own
select count(distinct o.id) as orders, coalesce(sum(o.total), 0) as orders_total, count(distinct i.id) as invoices,
  count(distinct e.id) as invoice_entries_with_revenue
from orders o
join customer_invoice_orders x on x.order_id = o.id
join customer_invoices i on i.id = x.customer_invoice_id
left join journal_entries e on e.business_id = :biz and e.posted and e.source = 'فاتورة عميل'
  and e.sourceable_id = i.id and e.sourceable_type like '%CustomerInvoice'
  and exists (select 1 from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = e.id and a.type = 'إيراد')
where o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= :m0 and o.ordered_at < :m1;

\echo
\echo == 8. month: sold orders against their own entries in the books (a sale with no revenue entry, or two)
select count(*) as sold_orders,
  count(*) filter (where n = 0) as with_no_revenue_entry,
  count(*) filter (where n > 1) as with_more_than_one,
  sum(total) as orders_total, sum(tax) as orders_tax, sum(booked) as booked_revenue
from (select o.id, o.total, o.tax,
    (select count(*) from journal_entries e where e.business_id = :biz and e.posted and e.reverses_id is null and e.reversed_at is null
       and e.sourceable_id = o.id and e.sourceable_type like '%Order'
       and exists (select 1 from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = e.id and a.type = 'إيراد')) as n,
    (select coalesce(sum(l.credit - l.debit), 0) from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id
       where e.business_id = :biz and e.posted and e.sourceable_id = o.id and e.sourceable_type like '%Order' and a.type = 'إيراد') as booked
  from orders o where o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= :m0 and o.ordered_at < :m1) t;

\echo
\echo == 9. month: cancelled orders and what the books hold of them
select count(*) as cancelled_orders, coalesce(sum(o.total), 0) as their_total,
  (select coalesce(sum(l.credit - l.debit), 0) from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id
     join orders c on c.id = e.sourceable_id and e.sourceable_type like '%Order'
     where e.business_id = :biz and e.posted and a.type = 'إيراد' and c.business_id = :biz and c.status = 'ملغي' and c.ordered_at >= :m0 and c.ordered_at < :m1) as revenue_left_in_books
from orders o where o.business_id = :biz and o.status = 'ملغي' and o.ordered_at >= :m0 and o.ordered_at < :m1;

\echo
\echo == 10. month: every expense account that moved, posted or not
select a.code, a.type, coalesce(a.system_key, '-') as system_key, e.posted, count(distinct e.id) as entries,
  sum(l.debit) as debit, sum(l.credit) as credit
from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id
where e.business_id = :biz and e.entry_date >= :m0 and e.entry_date < :m1 and a.type = 'مصروف'
group by 1, 2, 3, 4 order by 1, 4;

\echo
\echo == 11. month: the expenses screen (rows by type and state; with or without an entry in the books)
select x.type, x.status, x.method, (x.deleted_at is not null) as trashed, (x.payroll_run_id is not null) as payroll,
  count(*) as n, sum(x.amount) as amount,
  count(*) filter (where exists (select 1 from journal_entries e where e.business_id = :biz and e.posted
     and e.sourceable_id = x.id and e.sourceable_type like '%Expense')) as with_posted_entry
from expenses x
where x.business_id = :biz and x.spent_at >= :m0 and x.spent_at < :m1
group by 1, 2, 3, 4, 5 order by 1, 2;

\echo
\echo == 12. salaries: the runs of the last three months and what was paid of them
select r.id, r.number, r.period, r.status, r.gross, r.deductions, r.net, r.approved_at, r.paid_at,
  (select count(*) from payroll_lines pl where pl.payroll_run_id = r.id) as lines,
  (select coalesce(sum(pp.amount), 0) from payroll_payments pp where pp.payroll_run_id = r.id) as paid,
  (select count(*) from journal_entries e where e.business_id = :biz and e.posted and e.sourceable_id = r.id and e.sourceable_type like '%PayrollRun') as posted_entries
from payroll_runs r where r.business_id = :biz and r.period >= '2029-11-01' order by r.period, r.id;

\echo
\echo == 13. month: supplier invoices and purchases (by state, nature and settlement; with or without an entry)
select s.status, coalesce(s.approval_status, '-') as approval, coalesce(s.purchase_nature, '-') as nature,
  coalesce(s.settlement_mode, '-') as settlement, (s.settlement_id is not null) as in_settlement,
  count(*) as n, sum(s.total) as total, sum(s.paid) as paid,
  count(*) filter (where exists (select 1 from journal_entries e where e.business_id = :biz and e.posted
     and e.sourceable_id = s.id and e.sourceable_type like '%SupplierInvoice')) as with_posted_entry
from supplier_invoices s where s.business_id = :biz and s.issued_at >= :m0 and s.issued_at < :m1
group by 1, 2, 3, 4, 5 order by 1, 2, 3;
select m.month, m.sequence, m.status, m.approved_total, m.approved_count, m.approved_at
from supplier_settlements m where m.business_id = :biz and m.month >= '2029-11' order by 1, 2;
select p.status, count(*) as purchase_orders, sum(p.total) as total
from purchase_orders p where p.business_id = :biz and p.ordered_at >= :m0 and p.ordered_at < :m1 group by 1;

\echo
\echo == 14. month: cost of what was sold (snapshot on the line, card of the product, lines with neither)
select count(*) as lines, sum(oi.quantity) as qty, sum(oi.total) as sold_for,
  sum(oi.cost * oi.quantity) as cost_snapshot,
  sum(case when oi.cost > 0 or oi.boutique_id is not null then 0 else coalesce(p.cost, 0) * oi.quantity end) as cost_from_card,
  count(*) filter (where not (oi.cost > 0) and oi.boutique_id is null and coalesce(p.cost, 0) = 0) as lines_with_no_cost_at_all,
  sum(oi.total) filter (where not (oi.cost > 0) and oi.boutique_id is null and coalesce(p.cost, 0) = 0) as sold_for_with_no_cost
from order_items oi
join orders o on o.id = oi.order_id
left join products p on p.id = oi.product_id
where o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= :m0 and o.ordered_at < :m1;
select count(*) as products, count(*) filter (where coalesce(cost, 0) = 0) as with_no_cost from products where business_id = :biz and deleted_at is null;

\echo
\echo == 14b. cost of goods exactly as the profit card takes it, day and month
with w(name, a, b) as (values ('day', :d0::date, :d1::date), ('month', :m0::date, :m1::date)),
sold as (select w.name, o.id from w join orders o on o.business_id = :biz and not o.is_held and o.status <> 'ملغي' and o.ordered_at >= w.a and o.ordered_at < w.b)
select w.name,
  (select coalesce(sum(oi.cost * oi.quantity + case when oi.cost > 0 or oi.boutique_id is not null then 0 else coalesce(p.cost, 0) * oi.quantity end), 0)
     from order_items oi join sold s on s.id = oi.order_id and s.name = w.name left join products p on p.id = oi.product_id and p.business_id = :biz) as items,
  (select coalesce(sum(coalesce(ad.cost, 0) * ad.quantity), 0) from order_item_addons ad join order_items oi on oi.id = ad.order_item_id join sold s on s.id = oi.order_id and s.name = w.name) as addons,
  (select coalesce(sum(l.debit - l.credit), 0) from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id and a.business_id = :biz
     where e.business_id = :biz and e.posted and e.entry_date >= w.a and e.entry_date < w.b and a.system_key = 'consigned_cogs') as consigned,
  (select coalesce(sum(l.debit - l.credit), 0) from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id
     where e.business_id = :biz and e.posted and e.entry_date >= w.a and e.entry_date < w.b and a.system_key = 'cogs' and e.source in ('تكلفة قطع فاتورة بوتيك', 'مرتجع بوتيك')) as boutique_pieces,
  (select coalesce(sum(l.debit - l.credit), 0) from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id
     left join journal_entries r on r.id = e.reverses_id
     where e.business_id = :biz and e.posted and e.entry_date >= w.a and e.entry_date < w.b and a.system_key = 'cogs'
       and ((e.reverses_id is null and e.source = 'customer_invoice_cost') or r.source = 'customer_invoice_cost')) as invoice_goods
from w;

\echo
\echo == 15. the day: money that came in, by source of entry (the receipts card)
select coalesce(r.source, e.source) as source, (e.reverses_id is not null) as is_reversal, count(distinct e.id) as entries,
  sum(l.debit - l.credit) as net_in
from journal_entries e
join journal_lines l on l.journal_entry_id = e.id
join accounts a on a.id = l.account_id
left join journal_entries r on r.id = e.reverses_id
where e.business_id = :biz and e.entry_date >= :d0 and e.entry_date < :d1
  and (a.system_key in ('cash', 'bank', 'paymob_clearing') or a.id in (select account_id from bank_accounts where business_id = :biz and account_id is not null)
       or a.parent_id in (select id from accounts where business_id = :biz and system_key in ('cash', 'bank', 'paymob_clearing')))
  and exists (select 1 from journal_lines c join accounts ca on ca.id = c.account_id where c.journal_entry_id = e.id
       and ca.system_key in ('receivable', 'sales', 'sales_website', 'sales_returns', 'cheques_receivable'))
group by 1, 2 order by 1, 2;

\echo
\echo == 16. every shop: days of the last 60 on which the invoice side of the sales card was negative
select e.business_id, e.entry_date, sum(l.credit - l.debit) as invoice_side
from journal_entries e
join journal_lines l on l.journal_entry_id = e.id
join accounts a on a.id = l.account_id and a.business_id = e.business_id
left join journal_entries r on r.id = e.reverses_id
where e.posted and e.entry_date >= '2029-12-01'
  and ((e.reverses_id is null and e.source in ('فاتورة عميل', 'إشعار دائن', 'إشعار مدين')) or r.source in ('فاتورة عميل', 'إشعار دائن', 'إشعار مدين'))
  and (a.system_key = 'tax_payable' or a.type = 'إيراد')
  and not exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id
       where cn.customer_credit_note_id = e.sourceable_id and e.sourceable_type like '%CustomerCreditNote' and co.status = 'ملغي')
group by 1, 2 having sum(l.credit - l.debit) < 0 order by 1, 2;

\echo
\echo == end
