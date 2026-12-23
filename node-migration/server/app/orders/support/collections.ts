/** C8 — app/Support/CustomerCollections.php: ما قُبض من العميل — سنداتُ قبضه، وما دُفع عند بيعه، وما حُصّل ورُدّ بعده */
import { fl, r3, strcmp, sum } from '../../reports/php.js'
import { sql, type Row } from '../../reports/sql.js'
import { rows, type Reading } from './ctx.js'
import { BOUNCED, CHEQUE_PENDING } from './invoice_sql.js'
import { C as R } from '../../reports/constants.js'

const RECEIVED = 'مقبوض'
const CANCELLED = 'ملغى'
const REFUNDED = 'مردود'
type Collection = Row & { key: string; amount: number; counted: boolean; pending: boolean }
const day = (v: string | null) => (v === null ? '—' : v.slice(0, 10))
const groupBy = (list: Row[], key: string) => {
  const out = new Map<number, Row[]>()
  for (const x of list) out.set(Number(x[key]), [...(out.get(Number(x[key])) ?? []), x])
  return out
}

async function payments(r: Reading, customer: number) {
  const found = await rows(
    r,
    sql`select p.*, (select l.reference from customer_payment_links l where l.business_id = ${r.bid} and l.customer_payment_id = p.id
        order by l.id desc limit 1) as link
      from customer_payments p where p.business_id = ${r.bid} and p.customer_id = ${customer} order by p.occurred_at desc, p.id desc`
  )
  const allocations = groupBy(
    await rows(
      r,
      sql`select a.*, i.number from customer_payment_allocations a left join customer_invoices i on i.id = a.customer_invoice_id
        where a.customer_payment_id = any(${found.map((p) => p.id)}::bigint[]) order by a.id`
    ),
    'customer_payment_id'
  )
  const covered = groupBy(
    await rows(
      r,
      sql`select l.customer_invoice_id, o.id, o.number from customer_invoice_orders l join orders o on o.id = l.order_id
        where l.customer_invoice_id = any(${[...allocations.values()].flat().map((a) => a.customer_invoice_id)}::bigint[])
          and o.business_id = ${r.bid} order by o.ordered_at, o.id`
    ),
    'customer_invoice_id'
  )
  return found.map((p) => {
    const cancelled = p.cancelled_at !== null
    const bounced = p.cheque_status === BOUNCED
    const pending = !cancelled && p.cheque_status === CHEQUE_PENDING
    const parts = allocations.get(Number(p.id)) ?? []
    const amount = r3(fl(p.amount))
    return {
      key: `payment:${p.id}`,
      kind: 'payment',
      id: Number(p.id),
      number: p.number,
      date: day(p.occurred_at),
      at: `${p.occurred_at === null ? '' : day(p.occurred_at)} 23:59:59`,
      method: p.method ?? '',
      amount,
      state: cancelled ? CANCELLED : (p.cheque_status ?? RECEIVED),
      counted: !cancelled && !bounced && !pending,
      pending,
      void: cancelled || bounced,
      reference: p.external_reference,
      link: p.link,
      invoices: parts.map((a) => ({
        id: Number(a.customer_invoice_id),
        number: a.number,
        amount: r3(fl(a.amount)),
        orders: (covered.get(Number(a.customer_invoice_id)) ?? []).map((o) => ({
          id: Number(o.id),
          number: o.number,
        })),
      })),
      order: null,
      credit:
        cancelled || bounced
          ? 0
          : Math.max(0, r3(fl(p.amount) - r3(sum(parts, (a) => fl(a.amount))))),
    }
  })
}

const orderRow = (o: Row, over: Row): Collection => {
  const live = o.status !== R.STR.CANCELLED
  return {
    kind: 'sale',
    number: null,
    method: o.payment_method ?? '',
    pending: false,
    reference: null,
    link: null,
    invoices: [],
    order: { id: Number(o.id), number: o.number, source: o.channel },
    credit: 0,
    counted: live,
    void: !live,
    ...over,
  } as Row as Collection
}
export async function collections(r: Reading, customer: number): Promise<Row[]> {
  const orders = await rows(
    r,
    sql`select id, number, ordered_at, payment_method, total, balance_due, paid_after_sale, status, channel from orders
      where business_id = ${r.bid} and customer_id = ${customer} and is_held = false and payment_status <> 'غير مدفوع'
      order by ordered_at desc, id desc`
  )
  const byId = new Map(orders.map((o) => [Number(o.id), o]))
  const atSale = orders
    .map((o) =>
      orderRow(o, {
        key: `order:${o.id}`,
        id: Number(o.id),
        date: day(o.ordered_at),
        at: o.ordered_at,
        amount: r3(fl(o.total) - fl(o.balance_due) - fl(o.paid_after_sale)),
        state: o.status === R.STR.CANCELLED ? CANCELLED : RECEIVED,
      })
    )
    .filter((x) => x.amount > 0)
  const settled = (
    await rows(
      r,
      sql`select id, order_id, kind, method, amount, occurred_at from transactions
        where business_id = ${r.bid} and order_id = any(${[...byId.keys()]}::bigint[]) and kind in ('order_balance', 'order_refund')
          and deleted_at is null order by occurred_at desc, id desc`
    )
  ).map((x) => {
    const o = byId.get(Number(x.order_id))!
    const refund = x.kind === 'order_refund'
    return orderRow(o, {
      key: `settlement:${x.id}`,
      kind: refund ? 'refund' : 'balance',
      id: Number(x.id),
      date: day(x.occurred_at),
      at: x.occurred_at,
      method: x.method ?? '',
      amount: r3((refund ? -1 : 1) * fl(x.amount)),
      state: o.status === R.STR.CANCELLED ? CANCELLED : refund ? REFUNDED : RECEIVED,
    })
  })
  const all: Row[] = [...(await payments(r, customer)), ...atSale, ...settled]
  return all
    .sort((a, b) => strcmp(b.at ?? '', a.at ?? '') || strcmp(a.key, b.key))
    .map(({ at: _, ...x }) => x)
}
export const received = (list: Row[]): number =>
  r3(
    sum(
      list.filter((x) => x.counted),
      (x) => x.amount
    )
  )
export const pending = (list: Row[]): number =>
  r3(
    sum(
      list.filter((x) => x.pending),
      (x) => x.amount
    )
  )
