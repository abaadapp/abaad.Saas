/** C6 — قائمةُ فواتير العملاء: ‎Lists\CustomerInvoiceList‎ و‎CustomerInvoiceController::index‎ */
import { now, stamp, day } from '../console/clock.js'
import { whatsappPhone } from '../core/validation/custom_rules.js'
import { carbonParse } from '../core/validation/timelib.js'
import { toJs } from '../core/validation/php.js'
import { C } from '../reports/constants.js'
import { Period, type Query } from '../reports/period.js'
import { Abort as ReportAbort, parse } from '../reports/php.js'
import { compile, type Frag } from '../reports/sql.js'
import { may } from '../settings/permissions.js'
import { Abort } from '../settings/http.js'
import { CANCELLED, DRAFT, ISSUED, outstanding, paidTotal, paymentState, SUMS } from './figures.js'
import { action, binds, dateOf, empty, integer, num, only, paginate, round3, text, type Api, type Bind, type Row } from './kit.js'
import { customers } from './projects.js'

const PAID = `(select coalesce(sum(a.amount), 0) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
  where a.customer_invoice_id = i.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> 'مرتجع'))`
const CREDITED = '(select coalesce(sum(n.amount), 0) from customer_credit_notes n where n.customer_invoice_id = i.id)'
const DEBITED = '(select coalesce(sum(d.amount), 0) from customer_debit_notes d where d.customer_invoice_id = i.id)'
const LEFT = `(i.total + ${DEBITED} - ${PAID} - ${CREDITED})`
export const EVERYTHING = { presets: C.RANGES, yesterday: true, previous_week: true, previous_month: true, previous_year: true, month: true, month_range: true, year: true, custom: true, all: true }

/** ‎Customers::idsByPhone‎ — الرقمُ كما يُكتب بأيّ صيغة: دوليًّا أو محلّيًّا أو بفواصل */
export async function idsByPhone({ x, bid }: Api, term: string): Promise<number[]> {
  const western = (s: string) => s.replace(/[٠-٩۰-۹]/g, (d) => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10))
  const typed = western(term.trim())
  if (!/^[\d\s+()./-]+$/.test(typed)) return []
  const needle = typed.replace(/\D+/g, '').replace(/^00/, '')
  if (needle.length < 3) return []
  const matches = (phone: string | null) => !empty(phone) && [whatsappPhone(phone), western(phone!).replace(/\D+/g, '')].some((k) => k?.includes(needle))
  return (await x.q('select id, phone, contact_phone from customers where business_id = $1 and deleted_at is null', [bid])).filter((r) => matches(r.phone) || matches(r.contact_phone)).map((r) => r.id)
}
const overdue = (p: Bind) => `i.status = ${p(ISSUED)} and i.due_at < ${p(day(now()))} and ${LEFT} > 0.0005`
function inState(state: string, p: Bind): string {
  const open = () => `i.status = ${p(ISSUED)} and ${LEFT} > 0.0005 and (i.due_at is null or i.due_at >= ${p(day(now()))})`
  switch (state) {
    case 'مسودة': return `i.status = ${p(DRAFT)}`
    case 'ملغاة': return `i.status = ${p(CANCELLED)}`
    case 'مدفوعة': return `i.status = ${p(ISSUED)} and ${LEFT} <= 0.0005`
    case 'متأخرة': return overdue(p)
    case 'مدفوعة جزئيًا': return `${open()} and ${PAID} > 0`
    case 'غير مدفوعة': return `${open()} and ${PAID} <= 0`
    default: return '1 = 0'
  }
}
/** شرطُ الفترة على عمود، بمعاملات هذا الاستعلام */
const within = (period: Period, column: string, p: Bind): string => {
  const { text: sql, values } = compile(period.bound(column, true) as Frag)
  const at = values.map(p)
  return sql.replace(/\$(\d+)/g, (_, n) => at[Number(n) - 1])
}
/** ‎filtered‎ بلا الفترة */
function filters({ request, bid }: Api, phones: number[], p: Bind): string {
  const on = (k: string) => { const v = text(request, k); return empty(v) ? null : v }
  const date = (k: string) => { if (!request.filled(k)) return null; const v = text(request, k); if (!carbonParse(v)) throw new Error('InvalidFormatException'); return dateOf(v) }
  const conditions = [`i.business_id = ${p(bid)}`]
  const q = on('q'), customer = integer(request, 'customer_id'), status = on('status'), state = on('state')
  if (q) {
    const like = p(`%${q}%`)
    conditions.push(`(i.number ilike ${like} or i.po_number ilike ${like} or exists (select 1 from customers c where c.id = i.customer_id and c.deleted_at is null and (c.name ilike ${like} or c.name_en ilike ${like}))${phones.length ? ` or i.customer_id = any(${p(phones)})` : ''})`)
  }
  if (customer) conditions.push(`i.customer_id = ${p(customer)}`)
  if (status) conditions.push(`i.status = ${p(status)}`)
  if (state) conditions.push(`(${inState(state, p)})`)
  if (request.boolean('overdue')) conditions.push(overdue(p))
  const from = date('due_from'), to = date('due_to')
  if (from) conditions.push(`i.due_at >= ${p(from)}`)
  if (to) conditions.push(`i.due_at <= ${p(to)}`)
  return conditions.join(' and ')
}

async function stats(a: Api, period: Period, phones: number[]): Promise<Row> {
  const { x, bid } = a
  const from = (p: Bind) => `from customer_invoices i where ${filters(a, phones, p)}${within(period, 'i.issued_at', p)} and i.status = ${p(ISSUED)}`
  const one = async (sql: (p: Bind) => string): Promise<Row> => { const [p, values] = binds(); return (await x.one(sql(p), values))! }
  const owed = `sum(case when ${LEFT} > 0.0005 then ${LEFT} else 0 end)`
  const all = await one((p) => `select count(*) as n, sum(i.total + ${DEBITED} - ${CREDITED}) as invoiced, sum(${PAID}) as collected, ${owed} as remaining ${from(p)}`)
  const late = await one((p) => `select count(*) as n, ${owed} as amount ${from(p)} and ${overdue(p)}`)
  // ما قُبض في الفترة على ما وافق المرشّحات، أيًّا كان يومُ الفاتورة
  const cash = await one((p) =>
    `select sum(a.amount) as s from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id in (select i.id from customer_invoices i where ${filters(a, phones, p)} and i.status = ${p(ISSUED)})
        and p.business_id = ${p(bid)} and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> 'مرتجع')${within(period, 'p.occurred_at', p)}`)
  return {
    count: all.n, invoiced: round3(num(all.invoiced)), collected: round3(num(all.collected)), remaining: round3(num(all.remaining)), overdue_count: late.n, overdue_amount: round3(num(late.amount)), collected_in_period: round3(num(cash.s)),
  }
}
/** أيّامُ التأخّر: ما مضى كاملًا بعد آخر يوم الاستحقاق */
const daysOverdue = (i: Row): number =>
  i.due_at === null || outstanding(i) <= 0 ? 0 : Math.max(0, Math.trunc(now().diff(now().set({ year: +i.due_at.slice(0, 4), month: +i.due_at.slice(5, 7), day: +i.due_at.slice(8, 10) }).endOf('day'), 'days').days))
export const invoiceRow = (i: Row): Row => ({
  id: i.id, number: i.number, customer: i.customer_label ?? i.customer_name ?? '—', customer_phone: empty(i.customer_phone) ? (empty(i.customer_contact_phone) ? null : i.customer_contact_phone) : i.customer_phone, customer_id: i.customer_id,
  status: i.status, state: paymentState(i), issued_at: i.issued_at, due_at: i.due_at, total: num(i.total), paid: paidTotal(i), outstanding: outstanding(i), days_overdue: daysOverdue(i), po_number: i.po_number,
})
export const WITH_CUSTOMER = `i.*, ${SUMS}, c.name as customer_label, c.phone as customer_phone, c.contact_phone as customer_contact_phone`

export const index = action(async (a) => {
  const { x, bid, c, request } = a
  const asked = integer(request, 'per_page'), per = [20, 50, 100].includes(asked) ? asked : 20
  const locale = c.locale === 'en' ? 'en' : 'ar', at = parse(stamp())
  const query = toJs(request.all) as Query
  let period: Period
  try {
    const env = { now: at, locale } as const
    period = Period.fromQuery(env, Array.isArray(query) ? {} : query, Period.all(env), ['dates'])
  } catch (e) {
    if (e instanceof ReportAbort) throw new Abort(e.status, e.message)
    throw e
  }
  const q = text(request, 'q'), phones = empty(q) ? [] : await idsByPhone(a, q)
  const [p, values] = binds()
  const where = `${filters(a, phones, p)}${within(period, 'i.issued_at', p)}`
  const { rows, meta } = await paginate(a, WITH_CUSTOMER, `from customer_invoices i left join customers c on c.id = i.customer_id and c.deleted_at is null where ${where}`, 'i.id desc', values, per)
  const reports = { db: { query: ({ text: sql, values: v }: any) => x.q(sql, v).then((r) => ({ rows: r })) }, bid, locale, user: null, now: at, cap: null } as any
  const picked = only(request, 'q', 'customer_id', 'status', 'state', 'due_from', 'due_to', 'overdue', 'per_page')
  const kept = { ...period.params, ...(Array.isArray(picked) ? {} : picked) }
  return {
    page: 'Admin/CustomerInvoices/Index',
    props: {
      invoices: rows.map(invoiceRow), pagination: meta, filters: Object.keys(kept).length ? kept : [], period: await period.screen(reports, EVERYTHING), stats: await stats(a, period, phones),
      states: ['غير مدفوعة', 'مدفوعة جزئيًا', 'مدفوعة', 'متأخرة'], statuses: [DRAFT, ISSUED, CANCELLED], customers: await customers(x, bid),
      pendingCorrections: may(c.user, 'financialCorrection.approve')
        ? (await x.one("select count(*) as n from financial_corrections where business_id = $1 and status = 'pending' and requested_by <> $2", [bid, c.user.id]))!.n : null,
    },
  }
})
