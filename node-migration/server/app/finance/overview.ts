/** C7 — ملخّصُ الماليّة والمستحقّات والميزانيّة: Admin\Finance\OverviewController */
import { num } from '../console/ctx.js'
import { day, now } from '../console/clock.js'
import { round3 } from '../t3/money.js'
import { stamp as stampOf, ymd, type T } from '../reports/php.js'
import { NOT_CANCELLED } from '../reports/report_data.js'
import { reportSummary } from '../reports/sales.js'
import { compile, sql } from '../reports/sql.js'
import type { Reply } from '../settings/http.js'
import { carbon, given, query, type F } from './core.js'
import { displayName, total } from './support/bank.js'
import { assertNoAccruals, unpaidReductions } from './support/boutique.js'
import { account, balanceOf, balancesFor, ensureSystemAccounts, trialBalance } from './support/ledger.js'
import { totals } from './support/receivables.js'
import { owedToPaymob } from './support/paymob_position.js'
import { enabled, ENTRY } from './support/paymob_refunds.js'
import { periodOf, reading, screen } from './support/reports.js'

export async function balanceSheet(f: F): Promise<Reply> {
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const asked = query(f, 'as_of')
  const through = given(asked) && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? carbon(asked) : now()
  const tb = await trialBalance(x, bid, through)
  const net = (a: { debit: number; credit: number }, debitSide: boolean) => round3(debitSide ? a.debit - a.credit : a.credit - a.debit)
  const of = (type: string) => tb.accounts.filter((a) => a.type === type)
  const group = (type: string, debitSide: boolean) =>
    of(type)
      .map((a) => ({ id: a.id, code: a.code, name: a.name, amount: net(a, debitSide) }))
      .filter((a) => Math.abs(a.amount) >= 0.0005)
  const grand = (type: string, debitSide: boolean) => of(type).reduce((t, a) => t + net(a, debitSide), 0)
  const sum = (rows: { amount: number }[]) => round3(rows.reduce((t, a) => t + a.amount, 0))
  const assets = group('أصل', true)
  const liabilities = group('خصم', false)
  const equity = group('حقوق ملكية', false)
  // رصيدُ Paymob السالب التزامٌ: مالٌ ردّته لعملاء المتجر ولم تستردّه منه بعد. عرضٌ وحدَه: لا قيدَ ولا حركةَ بنك. ولا يُنقل حتى يطابق كشفَها
  const paymob = enabled(ENTRY, bid) ? await owedToPaymob(f, through.toFormat('yyyy-MM-dd')) : null
  if (paymob?.matched) {
    const at = assets.findIndex((a) => a.id === paymob.account)
    if (at >= 0) assets.splice(at, 1)
    liabilities.push({ id: paymob.account, code: paymob.code, name: 'مستحق لـPaymob — استرجاعات تُخصم من تحويل قادم', amount: paymob.amount })
  }
  const result = round3(grand('إيراد', false) - grand('مصروف', true))
  const totalAssets = sum(assets)
  const totalRight = round3(sum(liabilities) + sum(equity) + result)
  return {
    page: 'Admin/Finance/BalanceSheet',
    props: {
      asOf: through.toFormat('yyyy-MM-dd'),
      ...(paymob ? { paymob: { amount: paymob.amount, matched: paymob.matched } } : {}),
      assets,
      liabilities,
      equity,
      periodResult: result,
      totalAssets,
      totalLiabilities: sum(liabilities),
      totalEquity: round3(sum(equity) + result),
      totalRight,
      balanced: Math.abs(totalAssets - totalRight) < 0.0015,
    },
  }
}

// ── المستحقّاتُ على المتجر
const DUE_EXPENSE = `from expenses where business_id = $1 and payroll_key is null and status is not null and status != 'مدفوع' and deleted_at is null`
const DUE_INVOICE = `from supplier_invoices where business_id = $1 and approval_status = 'معتمد' and paid < total`

async function dueTotals(f: F, payroll: boolean) {
  const { x, bid } = f
  await assertNoAccruals(x, bid)
  const reduced = [...(await unpaidReductions(x, bid)).values()].reduce((a, b) => a + b, 0)
  const expenses = round3(num(await x.value(`select sum(amount) ${DUE_EXPENSE}`, [bid])) - reduced)
  const invoices = round3(num(await x.value(`select coalesce(sum(total - paid),0) as t ${DUE_INVOICE}`, [bid])))
  const salaries = payroll
    ? round3(num(await x.value(`select sum(l.net) from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = $1 and r.status = 'معتمدة' and l.paid = false`, [bid])))
    : 0
  const today = day(now())
  const week = day(now().plus({ days: 8 }))
  const one = async (sql: string, values: unknown[]) => (await x.one(sql, values as any[]))!
  const lateExpenses = await one(`select count(*) as c, coalesce(sum(amount),0) as s ${DUE_EXPENSE} and due_date < $2`, [bid, today])
  const lateInvoices = await one(`select count(*) as c, coalesce(sum(total - paid),0) as s ${DUE_INVOICE} and due_at < $2`, [bid, today])
  const soonExpenses = await one(`select coalesce(sum(amount),0) as s ${DUE_EXPENSE} and due_date >= $2 and due_date < $3`, [bid, today, week])
  const soonInvoices = await one(`select coalesce(sum(total - paid),0) as s ${DUE_INVOICE} and due_at >= $2 and due_at < $3`, [bid, today, week])
  const late = Number(lateExpenses.c) + Number(lateInvoices.c)
  return {
    expenses,
    invoices,
    ...(payroll ? { payroll: salaries } : {}),
    total: round3(expenses + invoices + salaries),
    overdue: late,
    overdue_count: late,
    overdue_amount: round3(num(lateExpenses.s) + num(lateInvoices.s)),
    due_soon_amount: round3(num(soonExpenses.s) + num(soonInvoices.s)),
  }
}
export async function dues(f: F): Promise<Reply> {
  const { x, bid } = f
  const payroll = f.may('payroll.view')
  const expenses = await x.q(`select * ${DUE_EXPENSE} order by due_date is null, due_date asc, id desc limit 200`, [bid])
  const invoices = await x.q(
    `select i.*, s.name as supplier from (select * ${DUE_INVOICE}) i left join suppliers s on s.id = i.supplier_id order by i.due_at is null, i.due_at asc, i.id desc limit 200`,
    [bid]
  )
  const runs = payroll
    ? await x.q(
        `select r.id, r.number, r.period, coalesce(sum(l.net) filter (where l.paid = false), 0) as amount, count(l.id) filter (where l.paid = false) as employees
           from payroll_runs r left join payroll_lines l on l.payroll_run_id = r.id where r.business_id = $1 and r.status = 'معتمدة' group by r.id order by r.period desc`,
        [bid]
      )
    : []
  const ids = expenses.map((e) => e.id)
  const boutiques = new Map(
    (await x.q('select s.expense_id as id, b.name, b.name_en from boutique_settlements s left join boutiques b on b.id = s.boutique_id where s.business_id = $1 and s.expense_id = any($2)', [bid, ids])).map((r) => [
      Number(r.id),
      f.c.locale === 'en' && r.name_en && r.name_en !== '0' ? r.name_en : r.name,
    ])
  )
  const reduced = await unpaidReductions(x, bid, ids)
  const today = day(now())
  return {
    page: 'Admin/Finance/Dues',
    props: {
      expenses: expenses.map((e) => ({
        id: e.id,
        reference: e.reference,
        title: e.description && e.description !== '0' ? e.description : e.type,
        type: e.type,
        boutique: boutiques.get(e.id) ?? null,
        amount: round3(num(e.amount) - (reduced.get(e.id) ?? 0)),
        due: e.due_date,
        overdue: e.due_date !== null && e.due_date < today,
      })),
      invoices: invoices.map((i) => ({
        id: i.id,
        reference: i.supplier_ref,
        supplier: i.supplier ?? '—',
        amount: round3(Math.max(0, num(i.total) - num(i.paid))),
        due: i.due_at,
        // isPast على تاريخٍ بلا وقت: ما يستحقّ اليومَ متأخّرٌ منذ منتصف ليله
        overdue: i.due_at !== null && i.due_at <= today,
      })),
      payroll: runs
        .map((r) => ({ id: r.id, number: r.number, period: r.period.slice(0, 7), amount: round3(num(r.amount)), employees: Number(r.employees) }))
        .filter((r) => r.amount > 0),
      payrollHidden: !payroll,
      totals: await dueTotals(f, payroll),
    },
  }
}

// ── الملخّص
/** Settlements::collections — المقبوضُ من العملاء منذ ‎$start‎: الشيكُ بيوم صرفه وما سواه بيوم قبضه */
async function collections(f: F, start: T | null) {
  const r = (await f.x.one(
    `select count(*) as c, coalesce(sum(amount),0) as s from customer_payments where business_id = $1 and cancelled_at is null
        and ((cheque_status is null${start === null ? '' : ' and occurred_at >= $2'}) or (cheque_status = 'محصَّل'${start === null ? '' : ' and cheque_settled_at >= $3'}))`,
    start === null ? [f.bid] : [f.bid, ymd(start), stampOf(start)]
  ))!
  return { amount: round3(num(r.s)), count: Number(r.c) }
}
/** Settlements::supplierPayments */
async function supplierPayments(f: F, start: T | null) {
  const r = (await f.x.one(
    `select count(distinct e.id) as c, coalesce(sum(l.debit),0) as s from journal_entries e join journal_lines l on l.journal_entry_id = e.id
      where e.business_id = $1 and e.source = 'سداد مورّد' and e.sourceable_type = 'App\\Models\\SupplierInvoice' and e.reversed_at is null${start === null ? '' : ' and e.entry_date >= $2'}`,
    start === null ? [f.bid] : [f.bid, ymd(start)]
  ))!
  return { amount: round3(num(r.s)), count: Number(r.c) }
}
async function within(of: typeof collections, f: F, p: { start: T | null; end: T | null }) {
  const from = await of(f, p.start)
  if (p.end === null) return from
  const after = await of(f, p.end)
  return { amount: round3(from.amount - after.amount), count: Math.max(0, from.count - after.count) }
}
export async function summary(f: F): Promise<Reply> {
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const period = periodOf(f, 'month')
  const payroll = f.may('payroll.view')
  const moved = compile(sql`select type, coalesce(sum(amount),0) as total from transactions where business_id = ${bid}${NOT_CANCELLED}${period.bound('occurred_at')} group by type`)
  const byType = new Map((await x.q(moved.text, moved.values as any[])).map((r) => [r.type, round3(num(r.total))]))
  const banks = await x.q('select * from bank_accounts where business_id = $1', [bid])
  const balances = await balancesFor(x, banks.map((a) => a.account_id))
  const report = await reportSummary(reading(f), period, null, null)
  const cogs = round3(report.cogs)
  const pending = (await x.one(`select count(*) as c, sum(total) as s from supplier_invoices where business_id = $1 and approval_status = 'بانتظار الاعتماد'`, [bid]))!
  const receivables = await totals(x, bid)
  return {
    page: 'Admin/Finance/Summary',
    props: {
      range: period.range(),
      periodState: await screen(f, period),
      cash: round3(await balanceOf(x, (await account(x, bid, 'cash'))!)),
      bank: await total(x, bid),
      accounts: banks.map((a) => ({ id: a.id, label: displayName(x, a), balance: balances.get(a.account_id) ?? 0, active: a.active })),
      period: {
        sales: round3(report.sales),
        cogs,
        gross_profit: round3(report.net_revenue - cogs),
        expenses: round3(report.expenses),
        profit: round3(report.profit),
        tax: round3(report.tax),
        in: byType.get('دخل') ?? 0,
        out: byType.get('مصروف') ?? 0,
        transfers: byType.get('تحويل') ?? 0,
      },
      settlements: { collections: await within(collections, f, period), supplier_payments: await within(supplierPayments, f, period) },
      dues: await dueTotals(f, payroll),
      payrollHidden: !payroll,
      pending_invoices: { count: Number(pending.c), total: round3(num(pending.s)) },
      receivables: { ...receivables, invoiced: round3(receivables.total - receivables.uninvoiced), net: round3(receivables.total - receivables.credit) },
    },
  }
}
