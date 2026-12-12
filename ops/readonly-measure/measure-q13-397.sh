#!/bin/bash
# ABAAD — a READ-ONLY measurement on an isolated restored copy of the newest backup. Run by the owner, as root, ON THE SERVER:
#
#   Q-13   how much discounts would change the boutique share of business 5 (Saud's shop), share before vs after the discount
#   #397   the dry-run numbers on real data, the boutiques' commission rates and when their cards were last edited,
#          manual ledger entries that look like the dues, and the line discounts of the manual invoices
#
# It reuses `abaad-backup measure` (ops/backup/abaad-backup): the same newest-backup pick, the same decrypt into /dev/shm
# (0700, removed on every exit), the same restore into a NEW database owned by a throwaway role with no rights, and the same
# cleanup (database, role, decrypted files) on every exit including Ctrl-C and a dropped SSH. This file only holds the SQL
# and the resource limits. It never touches the `abaad` database: the tool refuses any target that is not a fresh
# `abaad_restoretest_<14 digits>` copy, and the SQL below stops by itself if it is connected to anything else.
#
# What it prints: counts, sums and differences. Boutiques as "B<id> <name>" and invoice numbers (both commercial, not personal).
# NEVER customers (names, phones, addresses), and never the free text of a ledger entry or an invoice line.
#
#   bash /root/measure-q13-397.sh            # newest backup
#   bash /root/measure-q13-397.sh 20261211   # that day's newest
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

SQLF="$(mktemp "$WORK/.measure-q13-397.XXXXXX.sql")" || exit 1
SAMPLES="$(mktemp "$WORK/.measure-q13-397.XXXXXX.samples")" || exit 1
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
\set ON_ERROR_STOP off
\pset format aligned
\pset tuples_only off
\pset footer off
\pset border 1
\pset null '-'
\set biz 5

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
       (select count(*) from businesses where id = :biz) as shop_found, current_user as session_role, current_setting('is_superuser') as is_superuser;

\echo
\echo ===== 1. SETTINGS THAT CHANGE THE RULE (shop :biz; no row = off / not set) =====
select key, left(value, 40) as value from settings
 where business_id = :biz and (key like 'accounting_policy.%boutique%' or key = 'books_closed_through') order by key;

-- ============================================================ Q-13
\echo
\echo ===== 2. Q-13  share before vs after the discount (OMR) =====
\echo rule: share = gross - commission (half-up on baisa, rate = the rate stored on the line). Share AFTER = same formula on gross minus the discount.
\echo orders: the order discount (coupon + points) is allocated pro-rata by line total over ALL lines of the order. Cancelled and held orders excluded.

create temp table q13o as
select oi.id as item_id, oi.boutique_id, (oi.boutique_settlement_id is not null) as on_sheet,
       date_trunc('month', coalesce(o.ordered_at, o.created_at))::date as month,
       round(oi.total * 1000)::bigint as gross_b, round(coalesce(oi.boutique_rate, 0) * 100)::bigint as rate_h,
       round(o.discount * 1000)::bigint as odisc_b, (coalesce(o.coupon_discount, 0) > 0) as coupon,
       (select coalesce(sum(round(x.total * 1000)), 0)::bigint from order_items x where x.order_id = o.id) as order_b
  from order_items oi join orders o on o.id = oi.order_id
 where o.business_id = :biz and oi.boutique_id is not null and o.status <> 'ملغي' and not o.is_held;

create temp table q13p as
select *, case when order_b > 0 then (odisc_b * gross_b + order_b / 2) / order_b else 0 end as alloc_b from q13o;

create temp table q13 as
select *, gross_b - (gross_b * rate_h + 5000) / 10000 as net_before,
       (gross_b - alloc_b) - ((gross_b - alloc_b) * rate_h + 5000) / 10000 as net_after from q13p;

\echo
\echo --- A. POS + web order lines of boutiques: all ---
select count(*) as boutique_lines, count(*) filter (where odisc_b > 0) as lines_in_discounted_orders,
       round(sum(gross_b) / 1000.0, 3) as gross, round(sum(net_before) / 1000.0, 3) as share_before_discount,
       round(sum(alloc_b) / 1000.0, 3) as allocated_discount, round(sum(net_after) / 1000.0, 3) as share_after_discount,
       round(sum(net_before - net_after) / 1000.0, 3) as difference,
       round(100.0 * sum(net_before - net_after) / nullif(sum(net_before), 0), 2) as diff_pct
  from q13;

\echo
\echo --- A. by month ---
select to_char(month, 'YYYY-MM') as month, count(*) as lines, count(*) filter (where odisc_b > 0) as discounted,
       round(sum(net_before) / 1000.0, 3) as before, round(sum(net_after) / 1000.0, 3) as after,
       round(sum(net_before - net_after) / 1000.0, 3) as difference
  from q13 group by 1 order by 1;

\echo
\echo --- A. by boutique ---
select 'B' || q.boutique_id || ' ' || coalesce(b.name, '?') as boutique, count(*) as lines, count(*) filter (where odisc_b > 0) as discounted,
       round(sum(net_before) / 1000.0, 3) as before, round(sum(net_after) / 1000.0, 3) as after,
       round(sum(net_before - net_after) / 1000.0, 3) as difference
  from q13 q left join boutiques b on b.id = q.boutique_id group by q.boutique_id, b.name order by q.boutique_id;

\echo
\echo --- A. settled on a sheet vs still open; coupon vs points orders ---
select case when on_sheet then 'on a sheet (settled)' else 'open' end as state, case when coupon then 'coupon order' else 'no coupon (points or none)' end as kind,
       count(*) filter (where odisc_b > 0) as discounted_lines, round(sum(net_before - net_after) / 1000.0, 3) as difference
  from q13 group by 1, 2 order by 1, 2;

\echo
\echo --- B. invoice lines already written (boutique_invoice_lines) ---
\if :t_bil
create temp table q13i as
select l.customer_invoice_id, l.discount, round(l.net * 1000)::bigint as net_before,
       (round((l.gross - l.discount) * 1000)::bigint - (round((l.gross - l.discount) * 1000)::bigint * round(l.rate * 100)::bigint + 5000) / 10000) as net_after
  from boutique_invoice_lines l where l.business_id = :biz and l.voided_at is null;
\else
create temp table q13i as
select 0::bigint as customer_invoice_id, 0::numeric as discount, 0::bigint as net_before, 0::bigint as net_after where false;
\endif
select count(*) as lines, count(*) filter (where discount > 0) as discounted_lines, round(sum(discount), 3) as discounts,
       round(sum(net_before) / 1000.0, 3) as before, round(sum(net_after) / 1000.0, 3) as after, round(sum(net_before - net_after) / 1000.0, 3) as difference from q13i;

-- ============================================================ #397
\echo
\echo ===== 3. #397  DRY-RUN EQUIVALENT (boutique:backfill-invoice-dues :biz --date=today), from SQL =====
\echo mirrors BoutiqueInvoiceDues::proposed + the plan's skip rules; rule as_recorded, no agreed price, no VAT split (see section 1: no policy row = that is exact)

\if :t_bil
create temp table bil_inv as select distinct customer_invoice_id from boutique_invoice_lines where business_id = :biz;
\else
create temp table bil_inv as select 0::bigint as customer_invoice_id where false;
\endif

create temp table plan as
select ci.id as invoice_id, ci.number, ci.issued_at::date as issued, ci.status, ci.total as invoice_total, it.id as item_id,
       b.id as boutique_id, 'B' || b.id || ' ' || coalesce(b.name, '?') as boutique, lower(coalesce(b.name, '')) as boutique_lc,
       round(b.commission_rate * 100)::bigint as rate_h, round(it.discount * 1000)::bigint as disc_b,
       (round(it.quantity * 1000)::bigint * round(it.unit_price * 1000)::bigint + 500) / 1000 as gross_b
  from customer_invoices ci
  join customer_invoice_items it on it.customer_invoice_id = ci.id and it.product_id is not null and it.order_item_id is null
  join products p on p.id = it.product_id and p.business_id = :biz and p.boutique_id is not null
  join boutiques b on b.id = p.boutique_id and b.business_id = :biz
 where ci.business_id = :biz and ci.status in ('صادرة', 'ملغاة')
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
            when not (p.status = 'صادرة' and p.invoice_total - s.paid - s.credited <= 0.0005) then 'skip: not fully collected'
            else 'WRITE' end as outcome
  from plan p join inv_state s on s.invoice_id = p.invoice_id;

\echo
\echo --- plan outcome ---
select outcome, count(distinct invoice_id) as invoices, count(*) as lines, round(sum(net_b) / 1000.0, 3) as share
  from plan2 group by outcome order by outcome;

\echo
\echo --- would be written (the plan) ---
select count(distinct invoice_id) as invoices, count(*) as lines, round(sum(gross_b) / 1000.0, 3) as gross, round(sum(comm_b) / 1000.0, 3) as commission,
       round(sum(net_b) / 1000.0, 3) as share_to_boutiques_booked, round(sum(disc_b) / 1000.0, 3) as line_discounts,
       round(sum(net_after_b) / 1000.0, 3) as share_if_after_discount, round(sum(net_b - net_after_b) / 1000.0, 3) as difference
  from plan2 where outcome = 'WRITE';

\echo
\echo --- per boutique ---
select boutique, (rate_h / 100.0)::numeric(6,2) as rate_pct, count(*) as lines, round(sum(gross_b) / 1000.0, 3) as gross, round(sum(comm_b) / 1000.0, 3) as commission,
       round(sum(net_b) / 1000.0, 3) as share, round(sum(disc_b) / 1000.0, 3) as discounts, round(sum(net_b - net_after_b) / 1000.0, 3) as diff_if_after_discount
  from plan2 where outcome = 'WRITE' group by boutique, rate_h order by boutique;

\echo
\echo --- per invoice: line discounts ---
select number, issued, count(*) as lines, count(*) filter (where disc_b > 0) as discounted_lines, round(sum(disc_b) / 1000.0, 3) as discounts,
       round(sum(net_b) / 1000.0, 3) as share_booked, round(sum(net_after_b) / 1000.0, 3) as share_after_discount
  from plan2 where outcome = 'WRITE' group by invoice_id, number, issued order by issued, number;

\echo
\echo --- ledger today: 2160 / 5900 / 4190 / 5110 (posted lines; 2160 liability = credit - debit) ---
create temp table watched as select id, code from accounts where business_id = :biz and code in ('2160', '5900', '4190', '5110');
select w.code, count(*) as lines, round(sum(jl.debit), 3) as debit, round(sum(jl.credit), 3) as credit, round(sum(jl.credit - jl.debit), 3) as credit_minus_debit
  from journal_lines jl join journal_entries je on je.id = jl.journal_entry_id and je.posted join watched w on w.id = jl.account_id
 where je.business_id = :biz group by w.code order by w.code;

-- ------------------------------------------------------------ rates and cards
\echo
\echo ===== 4. #397  COMMISSION RATES AND CARD EDIT DATES vs INVOICE DATES =====
\echo the plan reads the rate from the card TODAY. invoices_before_card_edit = invoices in the plan dated before the card's last edit (the command would refuse --apply for them).
\if :t_act
create temp table act_last as select subject_id as boutique_id, max(created_at) as last_log from activity_logs
 where business_id = :biz and subject_type = 'boutique' group by subject_id;
\else
create temp table act_last as select 0::bigint as boutique_id, now() as last_log where false;
\endif
select 'B' || b.id || ' ' || coalesce(b.name, '?') as boutique, b.commission_rate as rate_pct,
       to_jsonb(b) ->> 'accrual_class' as class_col, to_jsonb(b) ->> 'sold_in_name' as sold_in_name,
       b.created_at::date as card_created, b.updated_at::timestamp(0) as card_updated, a.last_log::timestamp(0) as last_activity_log,
       (select count(distinct invoice_id) from plan2 where boutique_id = b.id and outcome = 'WRITE') as plan_invoices,
       (select min(issued) from plan2 where boutique_id = b.id and outcome = 'WRITE') as first_invoice,
       (select max(issued) from plan2 where boutique_id = b.id and outcome = 'WRITE') as last_invoice,
       (select count(distinct invoice_id) from plan2 where boutique_id = b.id and outcome = 'WRITE'
           and greatest(b.updated_at, coalesce(a.last_log, b.updated_at)) >= (issued + 1)::timestamp) as invoices_before_card_edit
  from boutiques b left join act_last a on a.boutique_id = b.id where b.business_id = :biz order by b.id;

\echo
\echo --- audit-log subject types that mention boutiques (shop :biz) ---
\if :t_act
select subject_type, count(*) as rows, min(created_at)::date as first, max(created_at)::date as last from activity_logs
 where business_id = :biz and subject_type ilike '%boutique%' group by 1 order by 2 desc;
\else
\echo n/a (no activity_logs table in this database)
\endif

-- ------------------------------------------------------------ classification
\echo
\echo ===== 5. #397  CLASSIFICATION TODAY (decides the account: agent -> 4190, principal -> 5110, anything else blocks) =====
\if :t_cls
create temp table cls as
select distinct on (c.boutique_id) c.boutique_id, c.accrual_class, c.effective_from, c.id as row_id from boutique_classifications c
 where c.business_id = :biz and c.effective_from <= current_date order by c.boutique_id, c.effective_from desc, c.id desc;
\else
create temp table cls as select 0::bigint as boutique_id, ''::text as accrual_class, current_date as effective_from, 0::bigint as row_id where false;
\endif
select 'B' || b.id || ' ' || coalesce(b.name, '?') as boutique,
       case when to_jsonb(b) ->> 'sold_in_name' = 'boutique' then 'sells under its own name (no account)'
            else coalesce(c.accrual_class, 'unclassified') end as class_today,
       c.effective_from as since, c.row_id as history_row, to_jsonb(b) ->> 'accrual_class' as class_col,
       case when to_jsonb(b) ->> 'sold_in_name' = 'boutique' then 'BLOCKS'
            when c.accrual_class = 'agent' then '4190' when c.accrual_class = 'principal' then '5110' else 'BLOCKS' end as account
  from boutiques b left join cls c on c.boutique_id = b.id
 where b.business_id = :biz and b.id in (select boutique_id from plan2 where outcome = 'WRITE') order by b.id;

-- ------------------------------------------------------------ similar manual entries
\echo
\echo ===== 6. #397  SIMILAR MANUAL ENTRIES (the command would hold --apply on any flagged one) =====
\echo --- every source that touches 2160/5900/4190/5110 (shop :biz) ---
select je.source, count(distinct je.id) as entries, round(sum(greatest(jl.debit, jl.credit)), 3) as sum_amount, min(je.entry_date)::date as first, max(je.entry_date)::date as last
  from journal_entries je join journal_lines jl on jl.journal_entry_id = je.id join watched w on w.id = jl.account_id
 where je.business_id = :biz group by je.source order by 2 desc;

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
select distinct amt from (
  select round(net_b / 1000.0, 3) as amt from plan2 where outcome = 'WRITE'
  union all select round(sum(net_b) / 1000.0, 3) from plan2 where outcome = 'WRITE' group by invoice_id
  union all select round(sum(net_b) / 1000.0, 3) from plan2 where outcome = 'WRITE' group by boutique_id
  union all select round(sum(net_b) / 1000.0, 3) from plan2 where outcome = 'WRITE') t where amt > 0;

create temp table man as
select je.id, je.number, je.entry_date::date as entry_date, je.source, (je.reversed_at is not null) as reversed,
       (select string_agg(distinct w.code, '/' order by w.code) from journal_lines jl join watched w on w.id = jl.account_id where jl.journal_entry_id = je.id) as accounts,
       (select max(greatest(jl.debit, jl.credit)) from journal_lines jl join watched w on w.id = jl.account_id where jl.journal_entry_id = je.id) as amount,
       lower(coalesce(je.description, '') || ' ' || coalesce((select string_agg(coalesce(jl.memo, ''), ' ') from journal_lines jl where jl.journal_entry_id = je.id), '')) as txt
  from journal_entries je
 where je.business_id = :biz and je.entry_date >= coalesce((select min(issued) from plan2 where outcome = 'WRITE'), current_date)
   and exists (select 1 from journal_lines jl join watched w on w.id = jl.account_id where jl.journal_entry_id = je.id)
   and (je.source in ('يدوي', 'manual', 'Manual')
        or (je.source = 'مصروف' and je.sourceable_type like '%Expense'
            and je.sourceable_id not in (select expense_id from sheet_exp) and je.sourceable_id not in (select expense_id from sheet_pay)));

create temp table flagged as
select m.id, m.number, m.entry_date, m.source, m.accounts, round(m.amount, 3) as amount, m.reversed,
       case when exists (select 1 from plan2 p where p.outcome = 'WRITE' and position(lower(p.number) in m.txt) > 0) then 'Y' else '-' end as mentions_invoice,
       case when exists (select 1 from plan2 p where p.outcome = 'WRITE' and p.boutique_lc <> '' and position(p.boutique_lc in m.txt) > 0) then 'Y' else '-' end as mentions_boutique,
       case when exists (select 1 from targets t where abs(m.amount - t.amt) <= greatest(0.1, t.amt * 0.02)) then 'Y' else '-' end as near_amount
  from man m;

\echo
\echo --- manual / staff-expense entries since the first invoice, FLAGGED (no text printed) ---
select id, number, entry_date, source, accounts, amount, reversed, mentions_invoice, mentions_boutique, near_amount
  from flagged where mentions_invoice = 'Y' or mentions_boutique = 'Y' or near_amount = 'Y' order by id;
select count(*) as manual_entries_in_period, count(*) filter (where mentions_invoice = 'Y' or mentions_boutique = 'Y' or near_amount = 'Y') as flagged,
       count(*) filter (where not (mentions_invoice = 'Y' or mentions_boutique = 'Y' or near_amount = 'Y')) as unrelated from flagged;

\echo
\echo ===== END (nothing above contains a customer name, phone, address or the free text of an entry) =====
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
