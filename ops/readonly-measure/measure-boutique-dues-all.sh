#!/bin/bash
# ABAAD — a READ-ONLY measurement, for EVERY merchant that uses boutiques, on an isolated restored copy of the newest backup.
# Run by the owner, as root, ON THE SERVER. Merchants are found by the database itself (no name or number is written in this file):
# any business with boutiques, boutique lines on orders, or boutique products.
#
# For each merchant, boutique and month it keeps four things apart:
#   a  potential dues NOT recorded: manual invoices carrying boutique pieces with no boutique_invoice_lines row (the gap of #397;
#      collected and not collected apart), and order lines not yet on a sheet
#   b  approved dues: issued sheets, and the credit side of account 2160
#   c  already paid: sheets paid, and the debit side of 2160
#   d  possible payments outside the system: expense or manual entries that mention a boutique, a gap invoice, or have a close amount
# plus the commission rate, the card edit date, the classification, the line discounts and their effect on the share (Q-13),
# and the settings and policies of each merchant.
#
# It reuses `abaad-backup measure` UNCHANGED (ops/backup/abaad-backup): the same newest-backup pick, the same decrypt into /dev/shm
# (0700, removed on every exit), the same restore into a NEW database owned by a throwaway role with no rights, the same deny list
# and the same cleanup (database, role, decrypted files) on every exit. This file only holds the SQL and the resource limits.
# The SQL stops by itself if it is connected to anything but an abaad_restoretest_<14 digits> copy.
#
# What it prints: counts, sums and differences. Merchants as "S<id> <business name>", boutiques as "B<id> <name>" (commercial parties).
# NEVER customers (names, phones, addresses), never the free text of an entry or an invoice line, never an invoice number.
#
#   bash /root/measure-boutique-dues-all.sh            # newest backup
#   bash /root/measure-boutique-dues-all.sh 20261211   # that day's newest
#
set -uo pipefail
umask 077

if [ "$(id -u)" = 0 ]; then
    TOOL=/usr/local/sbin/abaad-backup
    WORK=/root
    PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
elif [ "${ABAAD_BACKUP_TEST:-0}" = 1 ]; then          # synthetic tests only (a non-root user, its own cluster)
    TOOL="${MEASURE_TOOL:?}"; WORK="${MEASURE_WORK:?}"
else
    echo "run as root on the server: sudo -i, then: bash $0" >&2; exit 1
fi
SEL="${1:-latest}"
MAX_SECS="${MEASURE_MAX_SECS:-1800}"                  # the whole run, including the restore (abaad-backup has its own limit too)

[ -x "$TOOL" ] || { echo "FAIL: $TOOL not found" >&2; exit 1; }
grep -q '^cmd_measure()' "$TOOL" || { echo "FAIL: the installed abaad-backup has no 'measure' command. Install the reviewed version first (see the PR), then run this again." >&2; exit 2; }

SQLF="$(mktemp "$WORK/.measure-boutique-all.XXXXXX.sql")" || exit 1
SAMPLES="$(mktemp "$WORK/.measure-boutique-all.XXXXXX.samples")" || exit 1
SAMPLER=""
cleanup() {
    local rc=$?
    trap - EXIT INT TERM HUP
    [ -z "$SAMPLER" ] || kill "$SAMPLER" 2>/dev/null
    rm -f -- "$SQLF" "$SAMPLES"
    exit $rc
}
trap cleanup EXIT
trap 'exit 130' INT; trap 'exit 143' TERM; trap 'exit 129' HUP

cat > "$SQLF" <<'SQL'
-- psql on the isolated copy only. Every statement below is a SELECT or a CREATE TEMP TABLE (gone with the session).
\pset format aligned
\pset tuples_only off
\pset footer off
\pset border 1
\pset null '-'

select (current_database() ~ '^abaad_restoretest_[0-9]{14}$') as ok \gset
\if :ok
\else
\echo REFUSED: this is not an isolated restore-test database
\quit
\endif

select case when to_regclass('public.boutique_invoice_lines') is not null then 'on' else 'off' end as t_bil,
       case when to_regclass('public.boutique_classifications') is not null then 'on' else 'off' end as t_cls,
       case when to_regclass('public.activity_logs') is not null then 'on' else 'off' end as t_act,
       case when to_regclass('public.boutique_settlements') is not null then 'on' else 'off' end as t_bs,
       case when to_regclass('public.boutique_sheet_payments') is not null then 'on' else 'off' end as t_bsp \gset

\echo
\echo ===== 0. THE RESTORED DATABASE =====
select current_database() as db, pg_size_pretty(pg_database_size(current_database())) as size,
       (select max(migration) from migrations) as last_migration, current_date as server_date,
       current_user as session_role, current_setting('is_superuser') as is_superuser;

-- ============================================================ discovery: no name and no number is written here
create temp table biz as
select b.id, b.name, coalesce(to_jsonb(b) ->> 'boutiques_enabled', '-') as enabled
  from businesses b
 where exists (select 1 from boutiques x where x.business_id = b.id)
    or exists (select 1 from orders o join order_items oi on oi.order_id = o.id where o.business_id = b.id and oi.boutique_id is not null)
    or exists (select 1 from products p where p.business_id = b.id and p.boutique_id is not null);

-- boutique lines of orders (POS and web): cancelled and held orders excluded; the order discount is allocated pro-rata by line total over ALL lines of the order
create temp table ord0 as
select o.business_id as biz, oi.boutique_id, (oi.boutique_settlement_id is not null) as on_sheet,
       date_trunc('month', coalesce(o.ordered_at, o.created_at))::date as month,
       round(oi.total * 1000)::bigint as gross_b, round(coalesce(oi.boutique_rate, 0) * 100)::bigint as rate_h,
       round(o.discount * 1000)::bigint as odisc_b,
       (select coalesce(sum(round(x.total * 1000)), 0)::bigint from order_items x where x.order_id = o.id) as order_b
  from order_items oi
  join orders o on o.id = oi.order_id
  join boutiques bt on bt.id = oi.boutique_id and bt.business_id = o.business_id
 where oi.boutique_id is not null and o.status <> 'ملغي' and not o.is_held and o.business_id in (select id from biz);

create temp table ord1 as
select *, case when order_b > 0 then (odisc_b * gross_b + order_b / 2) / order_b else 0 end as alloc_b from ord0;

create temp table ord as
select *, gross_b - (gross_b * rate_h + 5000) / 10000 as net_before,
       (gross_b - alloc_b) - ((gross_b - alloc_b) * rate_h + 5000) / 10000 as net_after from ord1;

-- manual invoices carrying boutique pieces (the gap of 397): same rules as the dry-run of boutique:backfill-invoice-dues
\if :t_bil
create temp table bil_inv as select distinct customer_invoice_id from boutique_invoice_lines;
\else
create temp table bil_inv as select 0::bigint as customer_invoice_id where false;
\endif

create temp table plan as
select ci.business_id as biz, ci.id as invoice_id, ci.number, ci.issued_at::date as issued, date_trunc('month', ci.issued_at)::date as month,
       ci.status, ci.total as invoice_total, b.id as boutique_id, round(b.commission_rate * 100)::bigint as rate_h,
       round(it.discount * 1000)::bigint as disc_b,
       (round(it.quantity * 1000)::bigint * round(it.unit_price * 1000)::bigint + 500) / 1000 as gross_b
  from customer_invoices ci
  join customer_invoice_items it on it.customer_invoice_id = ci.id and it.product_id is not null and it.order_item_id is null
  join products p on p.id = it.product_id and p.business_id = ci.business_id and p.boutique_id is not null
  join boutiques b on b.id = p.boutique_id and b.business_id = ci.business_id
 where ci.business_id in (select id from biz) and ci.status in ('صادرة', 'ملغاة')
   and not exists (select 1 from customer_invoice_orders co where co.customer_invoice_id = ci.id);

create temp table inv_state as
select i.invoice_id,
       coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
                  where a.customer_invoice_id = i.invoice_id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status = 'محصَّل')), 0) as paid,
       coalesce((select sum(n.amount) from customer_credit_notes n where n.customer_invoice_id = i.invoice_id), 0) as credited
  from (select distinct invoice_id from plan) i;

create temp table plan2 as
select p.*, (p.gross_b * p.rate_h + 5000) / 10000 as comm_b, p.gross_b - (p.gross_b * p.rate_h + 5000) / 10000 as net_b,
       greatest(0, p.gross_b - p.disc_b) - ((greatest(0, p.gross_b - p.disc_b) * p.rate_h + 5000) / 10000) as net_after_b,
       case when p.status = 'ملغاة' then 'skip: cancelled'
            when exists (select 1 from bil_inv x where x.customer_invoice_id = p.invoice_id) then 'skip: has snapshot'
            when s.credited > 0 then 'skip: credit note'
            when not (p.status = 'صادرة' and p.invoice_total - s.paid - s.credited <= 0.0005) then 'GAP-NOT-COLLECTED'
            else 'GAP-COLLECTED' end as outcome
  from plan p join inv_state s on s.invoice_id = p.invoice_id;

-- issued sheets. kind refund = a refund voucher, never a due. Paid = the rule of the application (expense paid, components paid), read from the rows.
\if :t_bs
create temp table sh as
select s.business_id as biz, s.boutique_id, s.id as sheet_id, coalesce(s.kind, 'settlement') as kind,
       date_trunc('month', s.issued_at)::date as month,
       round(coalesce(s.net, 0) * 1000)::bigint as net_b, round(coalesce(s.components_net, 0) * 1000)::bigint as comp_b,
       coalesce(s.lines_count = 0 or e.status = 'مدفوع', false) as standalone_paid,
       (coalesce(s.components_due, 0) <= 0 or s.components_paid_at is not null) as components_paid
  from boutique_settlements s
  join boutiques bt on bt.id = s.boutique_id and bt.business_id = s.business_id
  left join expenses e on e.id = s.expense_id
 where s.business_id in (select id from biz);
\else
create temp table sh as
select 0::bigint as biz, 0::bigint as boutique_id, 0::bigint as sheet_id, ''::text as kind, current_date as month,
       0::bigint as net_b, 0::bigint as comp_b, false as standalone_paid, false as components_paid where false;
\endif

create temp table sh2 as
select *, (case when standalone_paid then net_b else 0 end) + (case when components_paid then comp_b else 0 end) as paid_b,
       (net_b + comp_b) as owed_b, (standalone_paid and components_paid) as paid
  from sh;

create temp table watched as
select a.id, a.business_id as biz, a.code from accounts a where a.business_id in (select id from biz) and a.code = '2160';

create temp table led as
select w.biz, date_trunc('month', je.entry_date)::date as month, je.source,
       round(sum(jl.credit) * 1000)::bigint as credit_b, round(sum(jl.debit) * 1000)::bigint as debit_b, count(*) as lines
  from journal_lines jl join journal_entries je on je.id = jl.journal_entry_id and je.posted
  join watched w on w.id = jl.account_id and w.biz = je.business_id
 group by w.biz, date_trunc('month', je.entry_date), je.source;

-- ============================================================ 1
\echo
\echo ===== 1. MERCHANTS FOUND BY THE DATABASE ITSELF (a business with boutiques, boutique lines on orders, or boutique products) =====
select 'S' || bz.id || ' ' || coalesce(bz.name, '?') as merchant, bz.enabled as boutiques_enabled,
       (select count(*) from boutiques x where x.business_id = bz.id) as boutiques,
       (select count(*) from ord where biz = bz.id) as order_lines,
       (select count(distinct invoice_id) from plan2 where biz = bz.id) as manual_invoices_with_boutique_pieces,
       (select count(*) from sh2 where biz = bz.id and kind = 'settlement') as sheets,
       (select count(*) from sh2 where biz = bz.id and kind <> 'settlement') as refund_vouchers
  from biz bz order by bz.id;

-- ============================================================ 2
\echo
\echo ===== 2. SETTINGS AND POLICIES PER MERCHANT (no row = not set = off). Values shown only for policy keys, books_closed_through, vat_enabled =====
select 'S' || bz.id || ' ' || coalesce(bz.name, '?') as merchant, s.key,
       case when s.key like 'accounting_policy%' or s.key in ('books_closed_through', 'vat_enabled') then left(s.value, 40) else '(set)' end as value
  from biz bz join settings s on s.business_id = bz.id
 where s.key like 'accounting_policy%' or s.key = 'books_closed_through' or s.key = 'vat_enabled' or s.key like '%boutique%'
 order by bz.id, s.key;
\echo --- platform switches (rows without a merchant; 0 = stopped by the platform) ---
select key, left(value, 40) as value from settings where business_id is null and key like 'accounting_policy%' order by key;
\echo --- merchants with NO policy row at all ---
select 'S' || bz.id || ' ' || coalesce(bz.name, '?') as merchant from biz bz
 where not exists (select 1 from settings s where s.business_id = bz.id and s.key like 'accounting_policy%') order by bz.id;

-- ============================================================ aggregates per merchant, boutique, month
create temp table a_plan as
select biz, boutique_id, month,
       sum(net_b) filter (where outcome = 'GAP-COLLECTED') as gap_col_b, count(distinct invoice_id) filter (where outcome = 'GAP-COLLECTED') as gap_col_inv,
       sum(net_b) filter (where outcome = 'GAP-NOT-COLLECTED') as gap_not_b, count(distinct invoice_id) filter (where outcome = 'GAP-NOT-COLLECTED') as gap_not_inv
  from plan2 group by biz, boutique_id, month;
create temp table a_ord as
select biz, boutique_id, month, sum(net_before) filter (where not on_sheet) as open_b, count(*) filter (where not on_sheet) as open_lines
  from ord group by biz, boutique_id, month;
create temp table a_sh as
select biz, boutique_id, month, count(*) as sheets, sum(owed_b) as owed_b, count(*) filter (where paid) as paid_sheets, sum(paid_b) as paid_b
  from sh2 where kind = 'settlement' group by biz, boutique_id, month;

create temp table bm as
select biz, boutique_id, month from a_plan union select biz, boutique_id, month from a_ord union select biz, boutique_id, month from a_sh;

create temp table bmx as
select bm.biz, bm.boutique_id, bm.month,
       coalesce(p.gap_col_b, 0) as gap_col_b, coalesce(p.gap_col_inv, 0) as gap_col_inv, coalesce(p.gap_not_b, 0) as gap_not_b, coalesce(p.gap_not_inv, 0) as gap_not_inv,
       coalesce(o.open_b, 0) as open_b, coalesce(o.open_lines, 0) as open_lines,
       coalesce(s.sheets, 0) as sheets, coalesce(s.owed_b, 0) as owed_b, coalesce(s.paid_sheets, 0) as paid_sheets, coalesce(s.paid_b, 0) as paid_b
  from bm
  left join a_plan p on p.biz = bm.biz and p.boutique_id = bm.boutique_id and p.month = bm.month
  left join a_ord o on o.biz = bm.biz and o.boutique_id = bm.boutique_id and o.month = bm.month
  left join a_sh s on s.biz = bm.biz and s.boutique_id = bm.boutique_id and s.month = bm.month;

-- ============================================================ targets and flagged entries (d)
\if :t_bs
create temp table sheet_exp as select expense_id from boutique_settlements where expense_id is not null;
\else
create temp table sheet_exp as select 0::bigint as expense_id where false;
\endif
\if :t_bsp
create temp table sheet_pay as select expense_id from boutique_sheet_payments where expense_id is not null;
\else
create temp table sheet_pay as select 0::bigint as expense_id where false;
\endif

create temp table targets as
select distinct biz, amt from (
  select biz, round(net_b / 1000.0, 3) as amt from plan2 where outcome like 'GAP%'
  union all select biz, round(sum(net_b) / 1000.0, 3) from plan2 where outcome like 'GAP%' group by biz, invoice_id
  union all select biz, round(sum(net_b) / 1000.0, 3) from plan2 where outcome like 'GAP%' group by biz, boutique_id
  union all select biz, round(sum(net_b) / 1000.0, 3) from plan2 where outcome like 'GAP%' group by biz, boutique_id, month
  union all select biz, round(sum(net_b) / 1000.0, 3) from plan2 where outcome like 'GAP%' group by biz
  union all select biz, round((owed_b - paid_b) / 1000.0, 3) from sh2 where kind = 'settlement' and not paid
  union all select biz, round(sum(open_b) / 1000.0, 3) from a_ord group by biz, boutique_id
  union all select biz, round(open_b / 1000.0, 3) from a_ord) t where amt > 0;

create temp table man as
select je.business_id as biz, je.id, je.number, je.entry_date::date as entry_date, date_trunc('month', je.entry_date)::date as month, je.source,
       (je.reversed_at is not null) as reversed,
       (select round(sum(jl.debit), 3) from journal_lines jl where jl.journal_entry_id = je.id) as amount,
       (select string_agg(distinct a.code, '/' order by a.code) from journal_lines jl join accounts a on a.id = jl.account_id where jl.journal_entry_id = je.id) as accounts,
       lower(coalesce(je.description, '') || ' ' || coalesce((select string_agg(coalesce(jl.memo, ''), ' ') from journal_lines jl where jl.journal_entry_id = je.id), '')) as txt
  from journal_entries je
 where je.business_id in (select id from biz) and je.posted
   and je.entry_date >= coalesce((select min(bt.created_at) from boutiques bt where bt.business_id = je.business_id), current_date)
   and (je.source in ('يدوي', 'manual', 'Manual')
        or (je.source = 'مصروف' and je.sourceable_type like '%Expense'
            and je.sourceable_id not in (select expense_id from sheet_exp) and je.sourceable_id not in (select expense_id from sheet_pay)));

create temp table flagged as
select m.biz, m.id, m.number, m.entry_date, m.month, m.source, m.accounts, m.amount, m.reversed,
       (select min(bt.id) from boutiques bt where bt.business_id = m.biz and length(trim(bt.name)) >= 3 and position(lower(trim(bt.name)) in m.txt) > 0) as named_boutique,
       exists (select 1 from plan2 p where p.biz = m.biz and p.outcome like 'GAP%' and position(lower(p.number) in m.txt) > 0) as mentions_invoice,
       exists (select 1 from targets t where t.biz = m.biz and abs(m.amount - t.amt) <= greatest(0.1, t.amt * 0.02)) as near_amount
  from man m;

-- ============================================================ 3
\echo
\echo ===== 3. PER MERCHANT: THE FOUR SEPARATE PARTS (OMR) =====
\echo a = potential dues NOT recorded: a1 manual invoices with boutique pieces and no boutique_invoice_lines row, collected; a2 same, not collected yet; a3 order lines not yet on a sheet
\echo b = approved dues: sheets issued, and the credit side of 2160.  c = already paid: sheets paid, and the debit side of 2160.  d = possible payments outside the system (entries flagged, no text)
\echo shares use the card rate TODAY for invoices and the rate stored on the line for orders. 2160 is not split by boutique, so it is shown per merchant.
select 'S' || bz.id || ' ' || coalesce(bz.name, '?') as merchant,
       (select coalesce(sum(gap_col_inv), 0) from bmx where biz = bz.id) as a1_inv, round((select coalesce(sum(gap_col_b), 0) from bmx where biz = bz.id) / 1000.0, 3) as a1_collected,
       (select coalesce(sum(gap_not_inv), 0) from bmx where biz = bz.id) as a2_inv, round((select coalesce(sum(gap_not_b), 0) from bmx where biz = bz.id) / 1000.0, 3) as a2_not_collected,
       (select coalesce(sum(open_lines), 0) from bmx where biz = bz.id) as a3_lines, round((select coalesce(sum(open_b), 0) from bmx where biz = bz.id) / 1000.0, 3) as a3_orders_off_sheet,
       (select coalesce(sum(sheets), 0) from bmx where biz = bz.id) as b_sheets, round((select coalesce(sum(owed_b), 0) from bmx where biz = bz.id) / 1000.0, 3) as b_sheets_owed,
       round((select coalesce(sum(credit_b), 0) from led where biz = bz.id) / 1000.0, 3) as b_2160_credit,
       (select coalesce(sum(paid_sheets), 0) from bmx where biz = bz.id) as c_paid_sheets, round((select coalesce(sum(paid_b), 0) from bmx where biz = bz.id) / 1000.0, 3) as c_sheets_paid,
       round((select coalesce(sum(debit_b), 0) from led where biz = bz.id) / 1000.0, 3) as c_2160_debit,
       round((select coalesce(sum(credit_b - debit_b), 0) from led where biz = bz.id) / 1000.0, 3) as net_2160,
       (select count(*) from flagged f where f.biz = bz.id and (f.named_boutique is not null or f.mentions_invoice or f.near_amount)) as d_flagged,
       round((select coalesce(sum(f.amount), 0) from flagged f where f.biz = bz.id and (f.named_boutique is not null or f.mentions_invoice or f.near_amount)), 3) as d_flagged_amount
  from biz bz order by bz.id;

-- ============================================================ 4
\echo
\echo ===== 4. PER MERCHANT, BOUTIQUE AND MONTH (OMR; sheets by month of issue, orders by month of sale, invoices by month of issue) =====
select 'S' || bx.biz || ' ' || coalesce(bz.name, '?') as merchant, 'B' || bx.boutique_id || ' ' || coalesce(bt.name, '?') as boutique, to_char(bx.month, 'YYYY-MM') as month,
       bx.gap_col_inv as a1_inv, round(bx.gap_col_b / 1000.0, 3) as a1_collected, bx.gap_not_inv as a2_inv, round(bx.gap_not_b / 1000.0, 3) as a2_not_collected,
       bx.open_lines as a3_lines, round(bx.open_b / 1000.0, 3) as a3_orders_off_sheet,
       bx.sheets as b_sheets, round(bx.owed_b / 1000.0, 3) as b_owed, bx.paid_sheets as c_paid_sheets, round(bx.paid_b / 1000.0, 3) as c_paid
  from bmx bx join biz bz on bz.id = bx.biz left join boutiques bt on bt.id = bx.boutique_id and bt.business_id = bx.biz
 order by bx.biz, bx.boutique_id, bx.month;

-- ============================================================ 5
\echo
\echo ===== 5. PER MERCHANT AND MONTH: ACCOUNT 2160 (credit = approved, debit = paid) AND POSSIBLE PAYMENTS OUTSIDE THE SYSTEM =====
create temp table mm as select biz, month from led union select biz, month from flagged where named_boutique is not null or mentions_invoice or near_amount;
select 'S' || mm.biz || ' ' || coalesce(bz.name, '?') as merchant, to_char(mm.month, 'YYYY-MM') as month,
       round((select coalesce(sum(credit_b), 0) from led l where l.biz = mm.biz and l.month = mm.month) / 1000.0, 3) as credit_2160,
       round((select coalesce(sum(debit_b), 0) from led l where l.biz = mm.biz and l.month = mm.month) / 1000.0, 3) as debit_2160,
       (select count(*) from flagged f where f.biz = mm.biz and f.month = mm.month and (f.named_boutique is not null or f.mentions_invoice or f.near_amount)) as d_flagged,
       round((select coalesce(sum(f.amount), 0) from flagged f where f.biz = mm.biz and f.month = mm.month and (f.named_boutique is not null or f.mentions_invoice or f.near_amount)), 3) as d_amount
  from mm join biz bz on bz.id = mm.biz order by mm.biz, mm.month;

\echo
\echo --- 2160 by source (what wrote it) ---
select 'S' || l.biz || ' ' || coalesce(bz.name, '?') as merchant, l.source, sum(l.lines) as lines, round(sum(l.credit_b) / 1000.0, 3) as credit, round(sum(l.debit_b) / 1000.0, 3) as debit
  from led l join biz bz on bz.id = l.biz group by l.biz, bz.name, l.source order by l.biz, l.source;

\echo
\echo --- d. entries flagged (number, date, amount only; flags: boutique name mentioned, gap invoice mentioned, amount close to a gap or an unpaid sheet) ---
select 'S' || f.biz as merchant, f.number, f.entry_date, f.source, f.accounts, f.amount, f.reversed,
       case when f.named_boutique is not null then 'B' || f.named_boutique else '-' end as boutique_named,
       case when f.mentions_invoice then 'Y' else '-' end as invoice_mentioned, case when f.near_amount then 'Y' else '-' end as near_amount
  from flagged f where f.named_boutique is not null or f.mentions_invoice or f.near_amount order by f.biz, f.entry_date, f.id;
select 'S' || biz as merchant, count(*) as manual_or_expense_entries_in_period,
       count(*) filter (where named_boutique is not null or mentions_invoice or near_amount) as flagged,
       count(*) filter (where not (named_boutique is not null or mentions_invoice or near_amount)) as unrelated
  from flagged group by biz order by biz;

-- ============================================================ 6
\echo
\echo ===== 6. COMMISSION RATE, CARD EDIT DATE, CLASSIFICATION (agent = 4190, principal = 5110, anything else blocks) =====
\if :t_act
create temp table act_last as select business_id as biz, subject_id as boutique_id, max(created_at) as last_log from activity_logs
 where business_id in (select id from biz) and subject_type = 'boutique' group by business_id, subject_id;
\else
create temp table act_last as select 0::bigint as biz, 0::bigint as boutique_id, now() as last_log where false;
\endif
\if :t_cls
create temp table cls as
select distinct on (c.business_id, c.boutique_id) c.business_id as biz, c.boutique_id, c.accrual_class, c.effective_from, c.id as row_id from boutique_classifications c
 where c.business_id in (select id from biz) and c.effective_from <= current_date order by c.business_id, c.boutique_id, c.effective_from desc, c.id desc;
\else
create temp table cls as select 0::bigint as biz, 0::bigint as boutique_id, ''::text as accrual_class, current_date as effective_from, 0::bigint as row_id where false;
\endif
select 'S' || b.business_id || ' ' || coalesce(bz.name, '?') as merchant, 'B' || b.id || ' ' || coalesce(b.name, '?') as boutique, b.active,
       b.commission_rate as rate_pct, b.bundle_commission_rate as bundle_rate_pct,
       b.created_at::date as card_created, b.updated_at::timestamp(0) as card_updated, a.last_log::timestamp(0) as last_activity_log,
       case when to_jsonb(b) ->> 'sold_in_name' = 'boutique' then 'sells under its own name'
            else coalesce(c.accrual_class, 'unclassified') end as class_today,
       c.effective_from as class_since,
       case when to_jsonb(b) ->> 'sold_in_name' = 'boutique' then 'BLOCKS' when c.accrual_class = 'agent' then '4190' when c.accrual_class = 'principal' then '5110' else 'BLOCKS' end as account,
       (select count(distinct invoice_id) from plan2 p where p.biz = b.business_id and p.boutique_id = b.id and p.outcome like 'GAP%') as gap_invoices,
       (select count(distinct invoice_id) from plan2 p where p.biz = b.business_id and p.boutique_id = b.id and p.outcome like 'GAP%'
           and greatest(b.updated_at, coalesce(a.last_log, b.updated_at)) >= (p.issued + 1)::timestamp) as gap_invoices_before_card_edit
  from boutiques b join biz bz on bz.id = b.business_id
  left join act_last a on a.biz = b.business_id and a.boutique_id = b.id
  left join cls c on c.biz = b.business_id and c.boutique_id = b.id
 order by b.business_id, b.id;

-- ============================================================ 7
\echo
\echo ===== 7. LINE DISCOUNTS AND THE EFFECT OF THE DISCOUNT ON THE SHARE (Q-13), PER MERCHANT (OMR) =====
\echo rule: share = gross - commission (half-up on baisa). Share AFTER = the same formula on gross minus the discount. difference = share before minus share after.
\echo --- A. order lines of boutiques (the order discount allocated pro-rata over the order) ---
select 'S' || o.biz || ' ' || coalesce(bz.name, '?') as merchant, count(*) as lines, count(*) filter (where o.odisc_b > 0) as lines_in_discounted_orders,
       round(sum(o.gross_b) / 1000.0, 3) as gross, round(sum(o.net_before) / 1000.0, 3) as share_before, round(sum(o.alloc_b) / 1000.0, 3) as allocated_discount,
       round(sum(o.net_after) / 1000.0, 3) as share_after, round(sum(o.net_before - o.net_after) / 1000.0, 3) as difference
  from ord o join biz bz on bz.id = o.biz group by o.biz, bz.name order by o.biz;
select 'S' || o.biz as merchant, 'B' || o.boutique_id || ' ' || coalesce(bt.name, '?') as boutique, count(*) filter (where o.odisc_b > 0) as discounted_lines,
       round(sum(o.net_before - o.net_after) / 1000.0, 3) as difference
  from ord o left join boutiques bt on bt.id = o.boutique_id and bt.business_id = o.biz group by o.biz, o.boutique_id, bt.name having count(*) filter (where o.odisc_b > 0) > 0 order by o.biz, o.boutique_id;
\echo --- B. item discounts on the manual invoices of the gap (collected and not collected) ---
select 'S' || p.biz || ' ' || coalesce(bz.name, '?') as merchant, p.outcome, count(*) as lines, count(*) filter (where p.disc_b > 0) as discounted_lines,
       round(sum(p.disc_b) / 1000.0, 3) as discounts, round(sum(p.net_b) / 1000.0, 3) as share_booked, round(sum(p.net_after_b) / 1000.0, 3) as share_after_discount,
       round(sum(p.net_b - p.net_after_b) / 1000.0, 3) as difference
  from plan2 p join biz bz on bz.id = p.biz where p.outcome like 'GAP%' group by p.biz, bz.name, p.outcome order by p.biz, p.outcome;
\echo --- C. invoice lines already written (boutique_invoice_lines), not voided ---
\if :t_bil
select 'S' || l.business_id || ' ' || coalesce(bz.name, '?') as merchant, count(*) as lines, count(*) filter (where l.discount > 0) as discounted_lines, round(sum(l.discount), 3) as discounts,
       round(sum(l.net), 3) as share_booked,
       round(sum((round((l.gross - l.discount) * 1000)::bigint - (round((l.gross - l.discount) * 1000)::bigint * round(l.rate * 100)::bigint + 5000) / 10000) / 1000.0), 3) as share_after_discount
  from boutique_invoice_lines l join biz bz on bz.id = l.business_id where l.voided_at is null group by l.business_id, bz.name order by l.business_id;
\else
\echo n/a (no boutique_invoice_lines table in this database)
\endif

\echo
\echo ===== END (nothing above contains a customer name, phone, address or the free text of an entry or an invoice line) =====
SQL

# ── limits and a sampler: what this run costs the server ────────────────────
ncpu="$(nproc 2>/dev/null || echo 1)"
load0="$(cut -d' ' -f1 /proc/loadavg 2>/dev/null || echo ?)"
mem0="$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo 2>/dev/null || echo ?)"
( while :; do
      printf '%s %s %s\n' "$(awk '{printf "%d", $1*100}' /proc/loadavg 2>/dev/null || echo 0)" \
          "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0)" \
          "$(df -Pk /dev/shm 2>/dev/null | awk 'NR==2{print int($3/1024)}')" >> "$SAMPLES"
      sleep 2
  done ) >/dev/null 2>&1 </dev/null & SAMPLER=$!

PRE=(); command -v nice >/dev/null 2>&1 && PRE+=(nice -n 19); command -v ionice >/dev/null 2>&1 && PRE+=(ionice -c3)
t0="$(date +%s)"
"${PRE[@]}" timeout --signal=TERM --kill-after=30 "$MAX_SECS" "$TOOL" measure "$SEL" "$SQLF"
rc=$?
t1="$(date +%s)"

kill "$SAMPLER" 2>/dev/null; SAMPLER=""
peak="$(awk '{ if ($1>l) l=$1; if (m==""||$2<m) m=$2; if ($3>s) s=$3 } END { if (NR) printf "peak_load=%.2f min_free_mem_mb=%d peak_dev_shm_mb=%d samples=%d", l/100, m, s, NR; else print "no samples" }' "$SAMPLES")"
echo
echo "===== THE COST OF THIS RUN ====="
echo "exit=$rc elapsed_seconds=$((t1 - t0)) limit_seconds=$MAX_SECS cpus=$ncpu load_before=$load0 free_mem_mb_before=$mem0 $peak"
echo "(nice 19 + ionice idle; the restore itself is also stopped by the tool's watchdog if load > 150% of the cpus or memory runs low)"
[ "$rc" = 0 ] || { echo "FAIL: exit $rc — check: abaad-backup recover (it also cleans anything left), then run again" >&2; exit "$rc"; }
exit 0
