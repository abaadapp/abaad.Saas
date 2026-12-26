/** C8 — app/Support/OrderPaymentState.php: حالُ سداد الطلب، ووسمُها حين يُستردّ مالٌ أو ينتظر شيك */
import { C } from '../constants.js'
import { fl } from '../../reports/php.js'
import { list, raw, sql, type Row } from '../../reports/sql.js'
import { rows, type Reading } from './ctx.js'
import { CHEQUE_PENDING, ISSUED, JOIN_COVER, OUTSTANDING_SQL, PAID_SQL } from './invoice_sql.js'
import { C as R } from '../../reports/constants.js'

const { PAID, PARTIAL, UNPAID, VOID } = C.REGISTER
const REFUNDED = 'مسترد بالكامل'
const PARTLY_REFUNDED = 'مسترد جزئيًا'
const CHEQUE = 'شيك تحت التحصيل'
export const STATE_SQL = `case when o.status = '${R.STR.CANCELLED}' then '${VOID}'
  when customer_invoices.status = '${ISSUED}' then (case when ${OUTSTANDING_SQL} <= 0.0005 then '${PAID}'
    when ${PAID_SQL} > 0 then '${PARTIAL}' else '${UNPAID}' end)
  when o.payment_status = 'غير مدفوع' then '${UNPAID}'
  when coalesce(o.balance_due, 0) > 0.0005 then '${PARTIAL}' else '${PAID}' end`

export type PayState = { state: string; label: string }
async function chequesPending(r: Reading, invoices: number[]): Promise<Map<number, number>> {
  if (!invoices.length) return new Map()
  const found = await rows(
    r,
    sql`select a.customer_invoice_id as id, coalesce(sum(a.amount), 0) as s
      from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
      where a.customer_invoice_id in (${list(invoices)}) and p.cancelled_at is null and p.cheque_status = ${CHEQUE_PENDING}
      group by a.customer_invoice_id`
  )
  return new Map(found.map((x) => [Number(x.id), fl(x.s)]))
}
function labelOf(o: Row, refunded: number, cheque: number): string {
  if (o.pay_state !== PAID) return o.pay_state
  if (refunded > 0.0005) return fl(o.total) <= 0.0005 ? REFUNDED : PARTLY_REFUNDED
  return cheque > 0.0005 ? CHEQUE : PAID
}
/** OrderPaymentState::forOrders */
export async function payStates(r: Reading, orderIds: number[]): Promise<Map<number, PayState>> {
  const ids = [...new Set(orderIds)]
  if (!ids.length) return new Map()
  const found = await rows(
    r,
    sql`select o.id, o.total, customer_invoices.id as cover_id, ${raw(STATE_SQL)} as pay_state
      from orders as o ${raw(JOIN_COVER)} where o.business_id = ${r.bid} and o.id in (${list(ids)})`
  )
  const back = await rows(
    r,
    sql`select order_id, coalesce(sum(amount), 0) as s from transactions
      where business_id = ${r.bid} and order_id in (${list(ids)}) and kind = 'order_refund' and deleted_at is null group by order_id`
  )
  const refunds = new Map(back.map((x) => [Number(x.order_id), fl(x.s)]))
  const covers = [...new Set(found.filter((x) => x.cover_id).map((x) => Number(x.cover_id)))]
  const cheques = await chequesPending(r, covers)
  return new Map(
    found.map((o) => {
      const refunded = refunds.get(Number(o.id)) ?? 0
      const cheque = o.cover_id ? (cheques.get(Number(o.cover_id)) ?? 0) : 0
      return [Number(o.id), { state: o.pay_state, label: labelOf(o, refunded, cheque) }]
    })
  )
}
