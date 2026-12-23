/** C6 — أرقامُ الورقة كما يحسبها ‎App\Models\CustomerInvoice‎: المدفوع، والإشعاران، والباقي، وحالُ السداد */
import { day, now } from '../console/clock.js'
import { num, round3, type Books, type Row } from './kit.js'

export const DRAFT = 'مسودة', ISSUED = 'صادرة', CANCELLED = 'ملغاة'
const BOUNCED = 'مرتجع'
const PAID = `(select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
  where a.customer_invoice_id = i.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> '${BOUNCED}'))`
/** أعمدةٌ تُضاف إلى ‎`from customer_invoices i`‎ */
export const SUMS = `${PAID} as paid_sum, (select sum(n.amount) from customer_credit_notes n where n.customer_invoice_id = i.id) as credited_sum,
  (select sum(d.amount) from customer_debit_notes d where d.customer_invoice_id = i.id) as debited_sum`

export const paidTotal = (i: Row): number => round3(num(i.paid_sum))
export const effectiveTotal = (i: Row): number => round3(num(i.total) + round3(num(i.debited_sum)) - round3(num(i.credited_sum)))
export const outstanding = (i: Row): number => (i.status === ISSUED ? round3(Math.max(0, effectiveTotal(i) - paidTotal(i))) : 0)
export function paymentState(i: Row): string {
  if (i.status === CANCELLED) return 'ملغاة'
  if (i.status === DRAFT) return 'مسودة'
  if (outstanding(i) <= 0) return 'مدفوعة'
  if (i.due_at !== null && i.due_at < day(now())) return 'متأخرة'
  return paidTotal(i) > 0 ? 'مدفوعة جزئيًا' : 'غير مدفوعة'
}
export const invoices = (x: Books, where: string, values: unknown[], tail = ''): Promise<Row[]> => x.q(`select i.*, ${SUMS} from customer_invoices i where ${where} ${tail}`, values)
