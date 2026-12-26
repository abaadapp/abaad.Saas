/** C8 — app/Support/CustomerPurchases.php: ما اشتراه العميل — طلباتُه وفواتيرُه بلا طلب، ناقصًا إشعاراتِ الدائن وزائدًا المدينة */
import { C as R } from '../../reports/constants.js'
import { fl, r3 } from '../../reports/php.js'
import { raw, sql, type Row } from '../../reports/sql.js'
import { row, type Reading } from './ctx.js'

const { STR } = R
const lit = (s: string) => `'${s}'`
const ORDERS = `from orders where is_held = false and status <> ${lit(STR.CANCELLED)}
  and orders.customer_id = customers.id and orders.business_id = customers.business_id`
const INVOICES = `from customer_invoices as pi where pi.status = ${lit(STR.INVOICE_ISSUED)}
  and pi.customer_id = customers.id and pi.business_id = customers.business_id
  and not exists (select 1 from customer_invoice_orders as pl where pl.customer_invoice_id = pi.id)`
const CREDITS = `from customer_credit_notes as pn join customer_invoices as pni on pni.id = pn.customer_invoice_id
  where pni.status = ${lit(STR.INVOICE_ISSUED)} and pn.source = ${lit(STR.NOTE_MANUAL)}
  and not exists (select 1 from customer_credit_note_orders as pcn join orders as pco on pco.id = pcn.order_id
    where pcn.customer_credit_note_id = pn.id and pco.status = ${lit(STR.CANCELLED)})
  and pni.customer_id = customers.id and pni.business_id = customers.business_id`
const DEBITS = `from customer_debit_notes as pd join customer_invoices as pdi on pdi.id = pd.customer_invoice_id
  where pdi.status = ${lit(STR.INVOICE_ISSUED)} and pdi.customer_id = customers.id and pdi.business_id = customers.business_id`

const lastOrder = `(select max(orders.ordered_at) ${ORDERS})`
const lastInvoice = `(select max(cast(pi.issued_at as timestamp)) ${INVOICES})`
const order = (column: string) =>
  `(select orders.${column} ${ORDERS} order by orders.ordered_at desc, orders.id desc limit 1)`
const invoice = (column: string) =>
  `(select pi.${column} ${INVOICES} order by pi.issued_at desc, pi.id desc limit 1)`
/** CustomerPurchases::apply — أعمدةٌ تُضاف إلى استعلامٍ على customers */
export const PURCHASES = raw(`
  ((select count(*) ${ORDERS}) + (select count(*) ${INVOICES})) as purchases_count,
  ((select coalesce(sum(orders.total), 0) ${ORDERS}) + (select coalesce(sum(pi.total), 0) ${INVOICES})
    - (select coalesce(sum(pn.amount), 0) ${CREDITS}) + (select coalesce(sum(pd.amount), 0) ${DEBITS})) as purchases_total,
  greatest(${lastInvoice}, ${lastOrder}) as last_purchase_at,
  ${order('id')} as last_order_id, ${order('number')} as last_order_number,
  ${order('total')} as last_order_total, ${order('ordered_at')} as last_order_at,
  ${invoice('id')} as last_invoice_id, ${invoice('number')} as last_invoice_number,
  ${invoice('total')} as last_invoice_amount, ${invoice('issued_at')} as last_invoice_on`)

/** آخرُ شراء: الأحدثُ من الطلب والفاتورة، والفاتورةُ عند التساوي (يومُها من أوّله) */
export function lastPurchase(c: Row) {
  const o = c.last_order_id === null ? null : String(c.last_order_at ?? '')
  const i = c.last_invoice_id === null ? null : `${String(c.last_invoice_on).slice(0, 10)} 00:00:00`
  if (o === null && i === null) return null
  return i !== null && (o === null || i >= o)
    ? {
        kind: 'invoice',
        id: Number(c.last_invoice_id),
        number: c.last_invoice_number,
        amount: r3(fl(c.last_invoice_amount)),
        date: i.slice(0, 10),
      }
    : {
        kind: 'order',
        id: Number(c.last_order_id),
        number: c.last_order_number,
        amount: r3(fl(c.last_order_total)),
        date: o!.slice(0, 10),
      }
}
export const purchasesCount = (c: Row): number => Number(c.purchases_count ?? 0)
export const purchasesTotal = (c: Row): number => r3(fl(c.purchases_total))

/** CustomerPurchases::storeTotal: كلُّ مجموعٍ يُجمع عشريًّا ثمّ تُجمع الأربعةُ أعدادًا عائمة */
export async function storeTotal(r: Reading): Promise<number> {
  const of = (sum: string, from: string) =>
    `(select coalesce(sum(x.v), 0) from customers cross join lateral (select ${sum} as v ${from}) x
      where customers.business_id = b.id and customers.deleted_at is null)`
  const t = await row(
    r,
    sql`select ${raw(of('orders.total', ORDERS))} as o, ${raw(of('pi.total', INVOICES))} as i,
      ${raw(of('pn.amount', CREDITS))} as c, ${raw(of('pd.amount', DEBITS))} as d
      from businesses b where b.id = ${r.bid}`
  )
  return r3(fl(t!.o) + fl(t!.i) - fl(t!.c) + fl(t!.d))
}
