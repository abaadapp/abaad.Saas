/** C8 — قائمةُ الطلبات: OrdersList (الاستعلامُ والصفّ)، وPaidLinksList (تحصيلاتُ روابط الدفع)، وAllSalesList (الاثنان معًا) */
import { C } from '../constants.js'
import { C as R } from '../../reports/constants.js'
import { customerLabel } from '../../reports/context.js'
import { searchTerm } from '../../reports/lists.js'
import type { Query } from '../../reports/period.js'
import { addDays, endOfDay, fl, r3, stamp, startOfDay, t, truthy } from '../../reports/php.js'
import { paymentLinksReady } from '../../reports/sale_lists.js'
import { list, NONE, raw, sql, when, type Frag, type Row } from '../../reports/sql.js'
import * as P from '../../settings/permissions.js'
import { branchNow, everything, pageNumber, period, row, rows, sortSql, text } from './ctx.js'
import type { Reading } from './ctx.js'
import { metaOf, needsReview } from './payment_links.js'
import { isFilled } from './php.js'
import { channelLabel } from './register.js'
import * as cells from './sale_cells.js'

const minute = (v: string | null) => (v === null ? '—' : v.slice(0, 16))
export const orderPeriod = (r: Reading, q: Query) => period(r, q, everything(r), ['dates'])

function search(q: Query, columns: string[]): Frag {
  const term = searchTerm(q)
  if (!truthy(term)) return NONE
  const any = columns.reduce<Frag>(
    (all, column, i) => sql`${all}${raw(i ? ' or ' : '')}${raw(column)} ilike ${`%${term}%`}`,
    NONE
  )
  return sql` and (${any})`
}

// ───── الطلبات ─────
export const ORDER_SORTS: Record<string, string> = {
  id: 'number',
  customer: 'customer_name',
  employee: 'employee_name',
  items_count: 'items_count',
  total: 'total',
  payment: 'payment_method',
  date: 'ordered_at',
  scheduled: 'scheduled_for',
}
function scheduled(r: Reading, value: string): Frag {
  const day = (n: number): Frag => {
    const at = addDays(r.now, n)
    return sql` and scheduled_for between ${stamp(startOfDay(at))} and ${stamp(endOfDay(at))}`
  }
  if (value === 'today') return day(0)
  if (value === 'tomorrow') return day(1)
  if (value === 'upcoming')
    return sql` and scheduled_for > ${stamp(endOfDay(addDays(r.now, 1)))}`
  if (value === 'overdue')
    return sql` and scheduled_for < ${stamp(r.now)} and status not in (${list(C.STATUS.CLOSED)})`
  return NONE
}
/** OrdersList::filtered — شرطُ القائمة على جدول orders */
export async function orderFilter(r: Reading, q: Query): Promise<Frag> {
  const branch = await branchNow(r)
  const channel = q.channel
  const equal = (column: string, v: unknown) =>
    when(truthy(v), () => sql` and ${raw(column)} = ${v}`)
  return sql`from orders where business_id = ${r.bid} and is_held = false${when(branch, () => sql` and branch_id = ${branch}`)}${search(
    q,
    ['number', 'customer_name', 'employee_name']
  )}${equal('payment_method', q.payment)}${equal('status', q.status)}${
    channel === undefined || channel === null || channel === ''
      ? NONE
      : channel === 'unknown'
        ? raw(' and channel is null')
        : sql` and channel = ${channel}`
  }${orderPeriod(r, q).bound('ordered_at')}${scheduled(r, text(q, 'when'))}`
}
const COUNTED = raw(`orders.*,
  (select count(*) from order_items i where i.order_id = orders.id) as items_count,
  (select count(*) from order_items i where i.order_id = orders.id and i.standalone_addon_id is null) as product_lines,
  (select sum(i.quantity) from order_items i where i.order_id = orders.id and i.standalone_addon_id is null) as pieces,
  (select count(*) from order_items i where i.order_id = orders.id and i.standalone_addon_id is not null) as addon_lines`)
/** Order::sellerForViewer */
export const sellerFor = (r: Reading, o: Row): string | null =>
  o.attribution !== R.SALE.UNVERIFIED
    ? o.employee_name
    : P.isOwner(r.http.user)
      ? t(r.locale, 'بائع غير معروف — للمراجعة')
      : null
export function orderRow(r: Reading, o: Row) {
  return {
    id: o.number,
    customer: customerLabel(r.locale, o.customer_name),
    employee: sellerFor(r, o) ?? '—',
    confirmation: cells.confirmation(r, o),
    branch: o.branch,
    items_count: o.items_count,
    products: cells.products(r, Number(o.product_lines), fl(o.pieces), Number(o.addon_lines)),
    total: fl(o.total),
    payment: o.payment_method,
    status: o.status,
    channel: o.channel || 'unknown',
    channel_label: channelLabel(r, o.channel),
    date: minute(o.ordered_at),
    scheduled: minute(o.scheduled_for),
    late:
      o.scheduled_for !== null &&
      !(C.STATUS.CLOSED as string[]).includes(o.status) &&
      o.scheduled_for < stamp(r.now),
    fulfillment: cells.fulfillmentLabel(r, o.fulfillment_type || null),
    handover: cells.handover(r, o.fulfillment_type, o.scheduled_for, o.scheduled_until),
  }
}
export async function orderPage(r: Reading, q: Query, filter: Frag, per: number) {
  const found = await rows(
    r,
    sql`select ${COUNTED} ${filter} order by ${raw(sortSql(q, ORDER_SORTS, 'ordered_at desc'))}, id desc
      limit ${raw(String(per))} offset ${(pageNumber(q) - 1) * per}`
  )
  return found.map((o) => orderRow(r, o))
}

// ───── تحصيلاتُ روابط الدفع ─────
export const LINK_SORTS: Record<string, string> = {
  id: 'p.number',
  customer: 'c.name',
  total: 'l.amount',
  date: 'l.paid_at',
}
export const isLinks = (q: Query): boolean => q.channel === R.SALE.LINK_SOURCE
const PAID = (bid: number): Frag => sql`from customer_payment_links as l
  join customer_payments as p on p.id = l.customer_payment_id and p.business_id = l.business_id
  join customers as c on c.id = l.customer_id and c.business_id = l.business_id
  left join customer_invoices as i on i.id = l.customer_invoice_id and i.business_id = l.business_id
  left join users as u on u.id = l.created_by and u.business_id = l.business_id
  left join branches as b on b.id = i.branch_id and b.business_id = l.business_id
  where l.business_id = ${bid} and l.status = 'paid' and l.is_live = true
    and l.provider_transaction_id is not null and l.paid_at is not null and p.cancelled_at is null`
async function linkFilter(r: Reading, q: Query): Promise<Frag> {
  const branch = await branchNow(r)
  return sql`${PAID(r.bid)}${when(branch, () => sql` and i.branch_id = ${branch}`)}${search(q, [
    'p.number',
    'c.name',
    'i.number',
    'l.provider_transaction_id',
    'l.reference',
    'u.name',
  ])}${orderPeriod(r, q).bound('l.paid_at')}`
}
const LINK_COLUMNS = raw(`l.id, l.reference, l.provider_transaction_id, l.amount, l.paid_at, l.meta, l.description,
  l.customer_invoice_id, i.number as invoice_number, b.name as branch_name, p.id as payment_id, p.number as payment_number,
  c.name as customer_name, u.name as creator_name`)

type Context = {
  orders: string[]
  branches: string[]
  schedules: (cells.Handover & { order: string })[]
  products?: { lines: number; pieces: number; addons: number }
  prep?: { branch: string | null; handover: cells.Handover | null }
}
/** ما وراء فاتورة التحصيل: طلباتُها وفروعُها ومواعيدُها وبنودُها وتجهيزُها */
async function linkContext(r: Reading, links: Row[]): Promise<Map<number, Context>> {
  const ids = [
    ...new Set(links.filter((x) => x.customer_invoice_id).map((x) => Number(x.customer_invoice_id))),
  ]
  const out = new Map<number, Context>(
    ids.map((id) => [id, { orders: [], branches: [], schedules: [] }])
  )
  if (!ids.length) return out
  const of = (x: Row) => out.get(Number(x.customer_invoice_id))!
  const orders = await rows(
    r,
    sql`select x.customer_invoice_id, o.number, o.branch, o.fulfillment_type, o.scheduled_for, o.scheduled_until
      from customer_invoice_orders x join orders o on o.id = x.order_id
        join customer_invoices ci on ci.id = x.customer_invoice_id and ci.business_id = o.business_id
      where x.customer_invoice_id in (${list(ids)}) and o.business_id = ${r.bid} order by o.id`
  )
  for (const o of orders) {
    const at = of(o)
    at.orders.push(o.number)
    if (isFilled(o.branch) && !at.branches.includes(o.branch)) at.branches.push(o.branch)
    const when_ = cells.handover(r, o.fulfillment_type, o.scheduled_for, o.scheduled_until)
    if (when_) at.schedules.push({ ...when_, order: o.number })
  }
  const product = raw('t.addon_id is null and t.parent_item_id is null')
  const items = await rows(
    r,
    sql`select t.customer_invoice_id, count(*) filter (where ${product}) as lines,
        coalesce(sum(t.quantity) filter (where ${product}), 0) as pieces, count(*) filter (where not (${product})) as addons
      from customer_invoice_items t join customer_invoices ci on ci.id = t.customer_invoice_id
      where ci.business_id = ${r.bid} and t.customer_invoice_id in (${list(ids)}) group by t.customer_invoice_id`
  )
  for (const x of items)
    of(x).products = { lines: Number(x.lines), pieces: fl(x.pieces), addons: Number(x.addons) }
  const preps = await rows(
    r,
    sql`select r.customer_invoice_id, r.fulfillment_type, r.scheduled_for, b.name as branch from customer_invoice_preparations r
        left join branches b on b.id = r.branch_id and b.business_id = r.business_id
      where r.business_id = ${r.bid} and r.customer_invoice_id in (${list(ids)})`
  )
  for (const p of preps)
    of(p).prep = {
      branch: p.branch,
      handover: cells.handover(r, p.fulfillment_type, p.scheduled_for),
    }
  return out
}
function branchOf(r: Reading, invoiceBranch: string | null, ctx?: Context): [string | null, string[]] {
  const from = ctx?.branches ?? []
  if (from.length > 1) return [t(r.locale, 'فروع متعددة'), from]
  if (isFilled(invoiceBranch)) return [invoiceBranch, []]
  if (isFilled(ctx?.prep?.branch)) return [ctx!.prep!.branch, []]
  return [from[0] ?? null, []]
}
function handoverOf(r: Reading, ctx?: Context) {
  if (ctx?.prep?.handover) return ctx.prep.handover
  const distinct = (ctx?.schedules ?? []).filter(
    (h, i, all) => all.findIndex((x) => x.label === h.label) === i
  )
  if (distinct.length > 1)
    return {
      kind: null,
      type: null,
      when: null,
      label: t(r.locale, 'مواعيد متعددة'),
      details: distinct.map((h) => `${h.order}: ${h.label}`),
    }
  if (!distinct.length) return null
  const { order: _, ...only } = distinct[0]
  return only
}
function linkRow(r: Reading, x: Row, context: Map<number, Context>) {
  const invoice = x.customer_invoice_id ? Number(x.customer_invoice_id) : null
  const ctx = invoice === null ? undefined : context.get(invoice)
  const [branch, branches] = branchOf(r, x.branch_name, ctx)
  const p = ctx?.products
  return {
    key: `link:${x.id}`,
    link_id: Number(x.id),
    id: x.payment_number,
    reference: x.provider_transaction_id,
    customer: customerLabel(r.locale, x.customer_name),
    type: invoice ? 'تحصيل فاتورة' : 'تحصيل عبر رابط دفع',
    invoice: invoice ? { id: invoice, number: x.invoice_number } : null,
    orders: ctx?.orders ?? [],
    creator: isFilled(x.creator_name) ? x.creator_name : null,
    branch,
    branches,
    products: p ? cells.products(r, p.lines, p.pieces, p.addons) : null,
    handover: handoverOf(r, ctx),
    amount: r3(fl(x.amount)),
    date: minute(x.paid_at),
    status: 'مدفوع',
    review: needsReview(metaOf(x.meta)),
    payment: { id: Number(x.payment_id), number: x.payment_number },
  }
}
export async function linkPage(r: Reading, q: Query, per: number) {
  const filter = await linkFilter(r, q)
  const found = await rows(
    r,
    sql`select ${LINK_COLUMNS} ${filter} order by ${raw(sortSql(q, LINK_SORTS, 'l.paid_at desc'))}, l.id desc
      limit ${raw(String(per))} offset ${(pageNumber(q) - 1) * per}`
  )
  const context = await linkContext(r, found)
  return found.map((x) => linkRow(r, x, context))
}
export async function linkTotals(r: Reading, q: Query) {
  const x = (await row(
    r,
    sql`select count(*) as n, coalesce(sum(l.amount), 0) as amount, count(l.customer_invoice_id) as on_n,
      coalesce(sum(l.amount) filter (where l.customer_invoice_id is not null), 0) as on_amount,
      coalesce(sum(l.amount) filter (where l.customer_invoice_id is null), 0) as alone ${await linkFilter(r, q)}`
  ))!
  const [n, on] = [Number(x.n), Number(x.on_n)]
  return {
    count: n,
    amount: r3(fl(x.amount)),
    on_invoices: { count: on, amount: r3(fl(x.on_amount)) },
    standalone: { count: n - on, amount: r3(fl(x.alone)) },
  }
}
export async function linkDetail(r: Reading, id: string) {
  const x = await row(r, sql`select ${LINK_COLUMNS} ${PAID(r.bid)} and l.id = ${id}`)
  if (!x) return null
  return {
    ...linkRow(r, x, await linkContext(r, [x])),
    link_reference: x.reference,
    description: x.description,
  }
}

// ───── الطلباتُ والتحصيلات في قائمةٍ واحدة ─────
const ALL_SORTS: Record<string, string> = {
  id: 'code',
  customer: 'customer',
  employee: 'employee',
  items_count: 'items',
  total: 'amount',
  payment: 'payment',
  date: 'sold_at',
  scheduled: 'scheduled',
}
/** لا يُدمجان مع مرشِّحٍ لا معنى له للتحصيل، ولا قبل أن تُفتح روابطُ الدفع */
export async function merges(r: Reading, q: Query): Promise<boolean> {
  if (['channel', 'status', 'payment', 'when'].some((k) => isFilled(q[k]))) return false
  return paymentLinksReady(r)
}
export async function allPage(r: Reading, q: Query, orders: Frag, per: number) {
  const union = sql`(select 'order' as kind, orders.id as rid, orders.ordered_at as sold_at, orders.total as amount,
      orders.customer_name as customer, orders.number as code, orders.employee_name as employee, orders.payment_method as payment,
      orders.scheduled_for as scheduled, (select count(*) from order_items where order_items.order_id = orders.id) as items ${orders}
    union all select 'link', l.id, l.paid_at, l.amount, c.name, p.number, u.name, 'Paymob', null, null ${await linkFilter(r, q)}) as u`
  const column = sortSql(q, ALL_SORTS, '')
  const first = raw(column === '' ? '' : `case when ${column.split(' ')[0]} is null then 1 else 0 end, ${column}, `)
  const keys = await rows(
    r,
    sql`select u.kind, u.rid from ${union} order by ${first}sold_at desc, kind asc, rid desc
      limit ${raw(String(per))} offset ${(pageNumber(q) - 1) * per}`
  )
  const total = (await row(r, sql`select count(*) as n from ${union}`))!.n as number
  const ids = (kind: string) => keys.filter((k) => k.kind === kind).map((k) => Number(k.rid))
  const orderRows = new Map(
    (
      await rows(
        r,
        sql`select ${COUNTED} from orders where business_id = ${r.bid} and id = any(${ids('order')}::bigint[])`
      )
    ).map((o) => [Number(o.id), { kind: 'order', ...orderRow(r, o) }])
  )
  const links = await rows(
    r,
    sql`select ${LINK_COLUMNS} ${await linkFilter(r, q)} and l.id = any(${ids('link')}::bigint[])`
  )
  const context = await linkContext(r, links)
  const linkRows = new Map(
    links.map((x) => [Number(x.id), { kind: 'link', ...linkRow(r, x, context) }])
  )
  const shown = keys.map((k) => (k.kind === 'order' ? orderRows : linkRows).get(Number(k.rid)))
  return { rows: shown.filter((x) => x !== undefined), total }
}
