/** C7 — ذممُ العملاء: App\Support\Receivables وأرقامُ CustomerInvoice (المدفوع والمُشعَر والباقي وأيّام التأخّر) */
import { waiting } from './paymob_entries.js'
import { enabled, ENTRY } from './paymob_refunds.js'
import { num, type Row } from '../../console/ctx.js'
import { diffDays, now, parse, type DateTime } from '../../console/clock.js'
import { round3 } from '../../t3/money.js'
import { spaceship } from '../../reports/php.js'
import { BUCKETS } from '../constants.js'
import type { X } from '../core.js'
import { balance } from './ledger.js'

export const ISSUED = 'صادرة'
export const CANCELLED = 'ملغاة'
const UNPAID = 'غير مدفوع'
const BOUNCED = 'مرتجع'

const CREDITED = `(select coalesce(sum(n.amount), 0) from customer_credit_notes n where n.customer_invoice_id = i.id)`
const DEBITED = `(select coalesce(sum(d.amount), 0) from customer_debit_notes d where d.customer_invoice_id = i.id)`
const PAID = `(select coalesce(sum(a.amount), 0) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = i.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> '${BOUNCED}'))`
/** CustomerInvoice::outstandingSql — باسم الجدول i */
export const OWED = `(i.total + ${DEBITED} - ${PAID} - ${CREDITED})`

export type Invoice = Row & { credited: number; paid: number; outstanding: number; overdue: number; customer: string | null }
/** صفوفُ الفواتير بأرقامها كما تحسبها دوالُّ النموذج */
export async function invoices(x: X, where: string, values: unknown[], order: string): Promise<Invoice[]> {
  const rows = await x.q(
    `select i.*, c.name as customer, ${CREDITED} as s_credited, ${DEBITED} as s_debited, ${PAID} as s_paid from customer_invoices i left join customers c on c.id = i.customer_id and c.deleted_at is null where ${where} order by ${order}`,
    values as any[]
  )
  return rows.map((r) => {
    const credited = round3(num(r.s_credited))
    const paid = round3(num(r.s_paid))
    const effective = round3(num(r.total) + round3(num(r.s_debited)) - credited)
    const outstanding = r.status === ISSUED ? round3(Math.max(0, effective - paid)) : 0
    return Object.assign(r, { credited, paid, outstanding, overdue: outstanding > 0 ? daysOverdue(r.due_at) : 0 }) as Invoice
  })
}
/** أيّامٌ كاملةٌ بعد آخر يوم الاستحقاق */
export const daysOverdue = (due: string | null, at: DateTime = now()): number => (due === null ? 0 : Math.max(0, diffDays(parse(due), at) - 1))
/** CustomerInvoice::paymentState لفاتورةٍ صادرة عليها باقٍ */
export const paymentState = (i: Invoice): string =>
  i.outstanding <= 0 ? 'مدفوعة' : i.due_at !== null && diffDays(parse(i.due_at), now()) >= 1 ? 'متأخرة' : i.paid > 0 ? 'مدفوعة جزئيًا' : 'غير مدفوعة'

export async function openInvoices(x: X, bid: number, customerId: number | null = null): Promise<Invoice[]> {
  const rows = await invoices(x, `i.business_id = $1 and i.status = '${ISSUED}'${customerId === null ? '' : ' and i.customer_id = $2'}`, customerId === null ? [bid] : [bid, customerId], 'i.due_at asc, i.id asc')
  return rows.filter((i) => i.outstanding > 0)
}
type Scope = { customer?: number | null; branch?: number | null }
function scoped(bid: number, { customer = null, branch = null }: Scope) {
  const values: unknown[] = [bid]
  let where = 'o.business_id = $1'
  if (customer !== null) where += ` and o.customer_id = $${values.push(customer)}`
  if (branch !== null) where += ` and o.branch_id = $${values.push(branch)}`
  return { where, values: values as any[] }
}
const withCustomer = 'select o.*, c.name as customer from orders o left join customers c on c.id = o.customer_id and c.deleted_at is null'
/** طلباتٌ آجلةٌ لا فاتورةَ قائمةٌ لها */
export function uninvoicedOrders(x: X, bid: number, s: Scope = {}): Promise<Row[]> {
  const { where, values } = scoped(bid, s)
  return x.q(
    `${withCustomer} where ${where} and o.payment_status = '${UNPAID}' and o.customer_id is not null and o.status != 'ملغي'
      and not exists (select 1 from customer_invoice_orders l join customer_invoices i on i.id = l.customer_invoice_id where l.order_id = o.id and i.status != '${CANCELLED}')
      order by o.ordered_at asc, o.id asc`,
    values
  )
}
const BALANCE = `o.payment_status != '${UNPAID}' and o.status != 'ملغي' and o.balance_due > 0`
export function orderBalanceRows(x: X, bid: number, s: Scope = {}): Promise<Row[]> {
  const { where, values } = scoped(bid, s)
  return x.q(`${withCustomer} where ${where} and ${BALANCE} order by o.ordered_at asc, o.id asc`, values)
}
export async function uninvoicedTotal(x: X, bid: number, s: Scope = {}): Promise<number> {
  const { where, values } = scoped(bid, s)
  const balances = round3(num(await x.value(`select sum(o.balance_due) from orders o where ${where} and ${BALANCE}`, values)))
  return round3((await uninvoicedOrders(x, bid, s)).reduce((t, o) => t + num(o.total), 0) + balances)
}
/** ما دُفع ولم يُخصَّص، وما زاد من الإشعارات الدائنة */
export async function credit(x: X, bid: number, customerId: number | null = null): Promise<number> {
  const values: any[] = customerId === null ? [bid] : [bid, customerId]
  const live = `p.business_id = $1 and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> '${BOUNCED}')${customerId === null ? '' : ' and p.customer_id = $2'}`
  const paid = num(await x.value(`select sum(p.amount) from customer_payments p where ${live}`, values))
  const allocated = num(await x.value(`select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where ${live}`, values))
  const over = num(
    await x.value(`select sum(0 - ${OWED}) from customer_invoices i where i.business_id = $1 and i.status = '${ISSUED}'${customerId === null ? '' : ' and i.customer_id = $2'} and ${OWED} < -0.0005`, values)
  )
  return round3(paid - allocated + over)
}
const total = (rows: Invoice[]) => rows.reduce((t, i) => t + i.outstanding, 0)
export const customerOutstanding = async (x: X, bid: number, customer: number) => round3(total(await openInvoices(x, bid, customer)) + (await uninvoicedTotal(x, bid, { customer })))
export const creditHeadroom = async (x: X, c: Row): Promise<number | null> =>
  c.credit_limit === null ? null : round3(num(c.credit_limit) - (await customerOutstanding(x, c.business_id, c.id)))

export async function totals(x: X, bid: number) {
  const open = await openInvoices(x, bid)
  const uninvoiced = await uninvoicedTotal(x, bid)
  const soon = (i: Invoice) => i.due_at !== null && i.overdue === 0 && diffDays(now(), parse(i.due_at)) <= 7
  return {
    total: round3(total(open) + uninvoiced),
    uninvoiced,
    overdue: round3(total(open.filter((i) => i.overdue > 0))),
    due_soon: round3(total(open.filter(soon))),
    credit: await credit(x, bid),
    invoices: open.length,
    customers: new Set(open.map((i) => i.customer_id)).size,
  }
}
const inBucket = (b: (typeof BUCKETS)[number], d: number) => (b.from === null || d >= b.from) && (b.to === null || d <= b.to)
export const bucketOf = (days: number): string => (BUCKETS.find((b) => inBucket(b, days)) ?? BUCKETS[0]).key

export async function aging(x: X, bid: number) {
  const open = await openInvoices(x, bid)
  const by = new Map<unknown, Invoice[]>()
  for (const i of open) by.set(i.customer_id, [...(by.get(i.customer_id) ?? []), i])
  const customers = [...by.values()].map((rows) => {
    const oldest = rows.reduce((a, b) => (b.overdue > a.overdue ? b : a))
    return {
      customer_id: rows[0].customer_id ?? 0,
      customer: rows[0].customer ?? '—',
      outstanding: round3(total(rows)),
      overdue: round3(total(rows.filter((i) => i.overdue > 0))),
      oldest_invoice: oldest.overdue > 0 ? oldest.number : null,
      days_overdue: oldest.overdue,
    }
  })
  return {
    buckets: BUCKETS.map((b) => ({ ...b, amount: round3(total(open.filter((i) => inBucket(b, i.overdue)))) })),
    customers: customers.sort((a, b) => b.outstanding - a.outstanding),
    total: round3(total(open)),
  }
}
export async function reconcile(x: X, bid: number) {
  const t = await totals(x, bid)
  // استرجاعُ Paymob المُثبتُ ينتظر قرارًا: على العميل حتى يُقرَّر، ولا فاتورةَ له بعد
  const operational = t.total - t.credit + (enabled(ENTRY, bid) ? await waiting(x, bid) : 0)
  const ledger = await balance(x, bid, 'receivable')
  return { operational: round3(operational), ledger, difference: round3(ledger - operational), balanced: Math.abs(ledger - operational) < 0.005 }
}

/** كشفُ العميل: ما قبل المدى رصيدٌ افتتاحيّ، وما بعده يسقط. التاريخُ يخرج لحظةً بتوقيت UTC كما يكتبها Carbon */
export async function statement(x: X, bid: number, customerId: number, from: DateTime, to: DateTime) {
  const own = [bid, customerId]
  const of = `from customer_invoices i where i.business_id = $1 and i.customer_id = $2 and i.status = '${ISSUED}'`
  const bills = await x.q(`select i.* ${of}`, own)
  const credits = await x.q(`select * from customer_credit_notes where customer_invoice_id = any($1)`, [bills.map((i) => i.id)])
  const debits = await x.q(`select * from customer_debit_notes where customer_invoice_id = any($1)`, [bills.map((i) => i.id)])
  const payments = await x.q('select * from customer_payments where business_id = $1 and customer_id = $2 and cancelled_at is null', own)
  type Line = { at: DateTime | null; kind: string; ref: string | null; debit: number; credit: number }
  const line = (at: string | null, kind: string, ref: string | null, debit: unknown, cr: unknown): Line => ({ at: at === null ? null : parse(at), kind, ref, debit: round3(num(debit)), credit: round3(num(cr)) })
  const rows = [
    ...bills.flatMap((i) => [
      line(i.issued_at, 'فاتورة', i.number, i.total, 0),
      ...credits.filter((n) => n.customer_invoice_id === i.id).map((n) => line(n.issued_at, 'إشعار دائن', n.number, 0, n.amount)),
      ...debits.filter((n) => n.customer_invoice_id === i.id).map((n) => line(n.issued_at, 'إشعار مدين', n.number, n.amount, 0)),
    ]),
    ...payments.map((p) => line(p.occurred_at, 'تحصيل', p.number, 0, p.amount)),
  ].sort((a, b) => (a.at?.toMillis() ?? 0) - (b.at?.toMillis() ?? 0) || spaceship(String(a.ref ?? ''), String(b.ref ?? '')))
  let opening = 0
  let running = 0
  const out = []
  for (const r of rows) {
    const delta = r.debit - r.credit
    if (r.at !== null && r.at < from) {
      opening = round3(opening + delta)
      continue
    }
    if (r.at !== null && r.at > to) continue
    running = round3((out.length ? running : opening) + delta)
    out.push({ ...r, at: r.at === null ? null : r.at.toUTC().toFormat("yyyy-MM-dd'T'HH:mm:ss") + '.000000Z', balance: running })
  }
  return { opening, rows: out, closing: out.length ? running : opening }
}
