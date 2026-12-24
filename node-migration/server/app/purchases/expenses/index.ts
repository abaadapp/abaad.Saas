/** C11 — المصروفاتُ الشهريّة: ExpenseController::index، ومجاميعُها ExpenseTotals::of */
import { DateTime } from 'luxon'
import { policyOn } from '../../console/support/policies.js'
import { Period } from '../../reports/period.js'
import { round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { num, PERM, today, type Row, type Tx } from '../ctx.js'
import { meta, only, pageNumber, perPage, query, reading, routeUrl, text, type LaravelRequest, type Reply } from '../http.js'
import { periodSql, term } from '../orders.js'
import { chosen } from '../support/bill_mode.js'
import { EXPENSE } from '../support/ledger.js'
import { displayName } from '../support/supplier_payments.js'
import * as Books from './books_period.js'
import { heldOn, payNow, sheetOf } from './sheets.js'
import { billTotals, isSaud, saudTotals, supplierPurchases } from './supplier_purchases.js'

const E = K.EXPENSES
const PAID = `(status is null or status = '${E.PAID}')`
const UNPAID = `(status is not null and status <> '${E.PAID}')`
export const isPaid = (e: Row): boolean => e.status === null || e.status === E.PAID
export const isPayroll = (e: Row): boolean => e.payroll_key !== null
/** ‎BoutiqueAccess::{read,pay}‎ */
const readsSheets = (x: Tx) => x.may(PERM.BOUTIQUE_DUES)
export const paysSheets = (x: Tx) => readsSheets(x) && x.may(PERM.BOUTIQUE_PAY)

/** المصروفاتُ، والرواتبُ لمن يقرؤها، ومشترياتُ الموردين حيث تُعرض: مجموعُ الفترة كلِّها لا صفحتها */
async function totals(x: Tx, period: Period) {
  const own = `from expenses where business_id = $1 and deleted_at is null${periodSql(period, 'spent_at')}`
  const e = (await x.one(
    `select count(*) as count, count(*) filter (where ${UNPAID}) as open, sum(amount) filter (where ${PAID}) as paid, sum(amount) filter (where ${UNPAID}) as unpaid ${own} and payroll_key is null`,
    [x.bid]
  ))!
  const s = x.may(PERM.PAYROLL_VIEW)
    ? (await x.one(`select count(*) as count, count(*) filter (where ${UNPAID}) as open, sum(amount) as due, sum(payroll_paid) as paid ${own} and payroll_key is not null`, [x.bid]))!
    : null
  const [due, paid] = [round3(num(s?.due)), round3(num(s?.paid))]
  const salaries = s && { count: Number(s.count), due, paid, remaining: round3(Math.max(0, due - paid)), open: Number(s.open) }
  const bills = (await chosen(x)) !== null ? await billTotals(x, period) : null
  const purchases = bills ?? (isSaud(x) ? await saudTotals(x, period) : null)
  // ومن اختار طريقتَه: ما يدخل الربحَ وحده
  const counted = bills ? bills.profit : purchases
  return {
    paid: round3(round3(num(e.paid)) + (salaries?.paid ?? 0) + (counted?.paid ?? 0)),
    unpaid: round3(round3(num(e.unpaid)) + (salaries?.remaining ?? 0) + (counted?.outstanding ?? 0)),
    count: Number(e.count) + (salaries?.count ?? 0) + (purchases?.count ?? 0),
    open: Number(e.open) + (salaries?.open ?? 0),
    salaries,
  }
}

/** PayrollAccruals::describe */
async function payroll(x: Tx, e: Row) {
  const net = round3(num(e.amount))
  const paid = round3(Math.min(net, num(e.payroll_paid)))
  const run = e.payroll_run_id ? await x.one('select id, number, status from payroll_runs where business_id = $1 and id = $2', [x.bid, e.payroll_run_id]) : null
  return {
    employee: e.employee_name,
    period: e.payroll_period === null ? null : String(e.payroll_period).slice(0, 7),
    expected: run === null,
    run_id: run?.id ?? null,
    run_number: run?.number ?? null,
    run_status: run?.status ?? null,
    basic: num(e.payroll_basic),
    allowances: num(e.payroll_allowances),
    deductions: num(e.payroll_deductions),
    net,
    paid,
    remaining: round3(Math.max(0, net - paid)),
    pay_url: run && run.status === 'معتمدة' && x.may(PERM.PAYROLL_PAY) ? `${routeUrl('admin.payroll.payments')}?run=${run.id}` : null,
  }
}
/** Demo::expenseTypes */
async function types(x: Tx) {
  const usage = new Map((await x.q('select type, count(*) as cnt, sum(amount) as total from expenses where business_id = $1 and deleted_at is null group by type', [x.bid])).map((r) => [r.type, r]))
  return (await x.q('select * from expense_types where business_id = $1 order by name asc', [x.bid])).map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    account_key: t.account_key,
    count: Number(usage.get(t.name)?.cnt ?? 0),
    total: num(usage.get(t.name)?.total),
  }))
}

export async function index(x: Tx, request: LaravelRequest): Promise<Reply> {
  const c = reading(x)
  const period = Period.fromQuery(c, query(x), Period.month(c, today().slice(0, 7)), ['dates', 'month'])
  const bounded = period.start !== null || period.end !== null
  const inPeriod = await totals(x, period)
  const ever = await totals(x, Period.all(c))

  const values: unknown[] = [x.bid]
  const bind = (v: unknown) => `$${values.push(v)}`
  const where = [`business_id = $1 and deleted_at is null${periodSql(period, 'spent_at')}`]
  if (!x.may(PERM.PAYROLL_VIEW)) where.push('payroll_key is null')
  const search = term(request)
  if (search !== '' && search !== '0') {
    const like = bind(`%${search}%`)
    where.push(`(reference::text ilike ${like} or description::text ilike ${like} or type::text ilike ${like})`)
  }
  for (const column of ['type', 'status']) {
    const v = text(request, column)
    if (v !== null && v !== '' && v !== '0') where.push(`${column} = ${bind(v)}`)
  }
  const sort = text(request, 'sort') ?? ''
  const sorted = Object.hasOwn(E.SORTS, sort)
  const dir = text(request, 'dir') === 'asc' ? 'asc' : 'desc'
  const [per, page, filter] = [perPage(request, 10), pageNumber(request), where.join(' and ')]
  const total = Number(await x.scalar(`select count(*) from expenses where ${filter}`, values as any[]))
  const list = total ? await x.q(`select * from expenses where ${filter} order by ${sorted ? `${sort} ${dir}` : 'spent_at desc'}, id desc limit ${per} offset ${(page - 1) * per}`, values as any[]) : []
  const ids = list.map((e) => e.id)

  const branches = new Map((await x.q('select id, name from branches where business_id = $1', [x.bid])).map((b) => [Number(b.id), b.name as string]))
  const parts = await x.q('select * from expense_branch_allocations where expense_id = any($1) order by id', [ids])
  // تاريخُ قيد كلّ مصروفٍ حيّ: به تعرف الشاشةُ قبل الضغط أنّ تصحيحَه يعبر حدَّ شهر
  const entryDates = new Map(
    (
      await x.q('select sourceable_id, min(entry_date) as d from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = any($3) and reversed_at is null and reverses_id is null group by sourceable_id', [x.bid, EXPENSE, ids])
    ).map((r) => [Number(r.sourceable_id), r.d as string])
  )
  const books = await Books.context(x)
  const [mayRead, reads, pays] = [x.may(PERM.ATTACHMENT_VIEW), readsSheets(x), paysSheets(x)]
  const expenses = []
  for (const e of list) {
    const sheet = await sheetOf(x, e)
    const held = reads && sheet && !isPaid(e) && e.type === E.SHEET_TYPE ? await heldOn(x, sheet.id) : 0
    const mine = parts.filter((p) => Number(p.expense_id) === Number(e.id))
    expenses.push({
      id: e.id,
      reference: e.reference,
      due_date: e.due_date,
      type: e.type,
      amount: num(e.amount),
      status: e.status,
      payable: !isPayroll(e) && (pays || !sheet),
      payroll: isPayroll(e) ? await payroll(x, e) : null,
      hold: held ? { held, now: await payNow(x, e, sheet!.id) } : null,
      method: e.method,
      attachment: e.attachment && mayRead ? routeUrl('admin.expenses.attachment', { id: e.id }) : null,
      attachment_name: e.attachment_name,
      description: e.description,
      scope: e.branch_id !== null ? 'branch' : mine.length ? 'split' : 'business',
      branch_id: e.branch_id,
      branch: branches.get(Number(e.branch_id)) ?? null,
      allocations: mine.map((p) => ({ branch_id: Number(p.branch_id), branch: branches.get(Number(p.branch_id)) ?? null, amount: num(p.amount) })),
      correction: Books.describe(books, entryDates.get(Number(e.id)) ?? null),
    })
  }

  const day = today()
  const soon = DateTime.fromISO(day).plus({ days: 7 }).toFormat('yyyy-MM-dd')
  const open = async (dates: string, more: string[]) =>
    Number(await x.scalar(`select count(*) from expenses where business_id = $1 and deleted_at is null and payroll_key is null and ${UNPAID} and ${dates}`, [x.bid, ...more]))
  const months = (await x.q(`select distinct to_char(spent_at, 'YYYY-MM') as m from expenses where business_id = $1 and deleted_at is null and spent_at is not null`, [x.bid])).map((r) => r.m as string)
  const purchases = await supplierPurchases(x, period)
  const overlap = x.http.session.overlap
  return {
    page: 'Admin/Expenses/Index',
    props: {
      expenses,
      branches: (await x.q('select id, name from branches where business_id = $1 and deleted_at is null order by id asc', [x.bid])).map((b) => ({ id: b.id, name: b.name })),
      pagination: meta(x, request, total, per, page, list.length),
      types: await types(x),
      accountOptions: E.ACCOUNTS.map((a) => ({ key: a.key, label: x.__(a.label) })),
      filters: { ...only(request, ['q', 'type', 'status', 'tab']), ...period.params, sort: sorted ? sort : null, dir },
      sorts: Object.keys(E.SORTS),
      month: ['month', 'previous_month'].includes(period.kind) ? period.fromDate()!.slice(0, 7) : '',
      period: await period.screen(c, { ...E.EVERYTHING, presets: [] }),
      monthTotal: bounded ? inPeriod.paid : null,
      monthUnpaid: bounded ? inPeriod.unpaid : null,
      monthCount: bounded ? inPeriod.count : null,
      months: [...new Set([...months, day.slice(0, 7)])].sort().reverse(),
      totalAmount: ever.paid,
      totalCount: ever.count,
      unpaidAmount: ever.unpaid,
      unpaidCount: ever.open,
      dueSoonCount: await open('due_date between $2 and $3', [day, soon]),
      overdueCount: await open('due_date < $2', [day]),
      today: day,
      payrollSummary: inPeriod.salaries,
      ...((await policyOn(x, x.bid, E.PREPAID)) ? { prepaidOn: true } : {}),
      ...((await policyOn(x, x.bid, E.BANK_CHOICE))
        ? {
            bankChoice: (await x.q('select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id asc', [x.bid])).map((a) => ({ value: String(a.id), label: displayName(x, a) })),
          }
        : {}),
      ...(purchases ? { supplierPurchases: purchases } : {}),
      ...(overlap !== undefined && overlap !== null ? { overlapSuspects: overlap } : {}),
    },
  }
}
