/** C8 — عباراتُ CustomerInvoice (paidSql وأخواتها) على جدول customer_invoices */
import { C as R } from '../../reports/constants.js'

export const ISSUED = R.STR.INVOICE_ISSUED
export const INVOICE_CANCELLED = R.STR.INVOICE_CANCELLED
export const DRAFT = 'مسودة'
export const BOUNCED = 'مرتجع'
export const CHEQUE_PENDING = 'تحت التحصيل'
export const PAID_SQL = `(select coalesce(sum(a.amount), 0) from customer_payment_allocations a
  join customer_payments p on p.id = a.customer_payment_id
  where a.customer_invoice_id = customer_invoices.id and p.cancelled_at is null
  and (p.cheque_status is null or p.cheque_status <> '${BOUNCED}'))`
export const CREDITED_SQL = `(select coalesce(sum(n.amount), 0) from customer_credit_notes n where n.customer_invoice_id = customer_invoices.id)`
export const DEBITED_SQL = `(select coalesce(sum(d.amount), 0) from customer_debit_notes d where d.customer_invoice_id = customer_invoices.id)`
export const OUTSTANDING_SQL = `(customer_invoices.total + ${DEBITED_SQL} - ${PAID_SQL} - ${CREDITED_SQL})`
/** OrderPaymentState::joinCover — الفاتورةُ القائمة التي تغطّي الطلب `o` */
export const JOIN_COVER = `left join customer_invoices on customer_invoices.id = (select min(l.customer_invoice_id)
  from customer_invoice_orders l join customer_invoices x on x.id = l.customer_invoice_id
  where l.order_id = o.id and x.status <> '${INVOICE_CANCELLED}')`
