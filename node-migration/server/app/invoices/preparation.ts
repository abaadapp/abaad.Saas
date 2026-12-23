/**
 * C6 — ما يفعله سدادُ الفاتورة بتجهيزها: ‎CustomerInvoicePreparations::afterPayment‎ و‎afterIssuedPaid‎ ← ‎activate‎ (اللوحةُ نفسُها لـC8).
 * سقوطُه لا يُسقط التحصيل: يُكتب سببُه على صفّ التجهيز ويُعاد في الأمر المجدول.
 */
import { stamp } from '../console/clock.js'
import { noticesOn } from './notices.js'
import { ISSUED, outstanding, SUMS } from './figures.js'
import { announce, queues } from './render/announce.js'
import { NotPorted, type Api, type Books, type Row } from './kit.js'

const PAYMOB = 'Paymob', BOUNCED = 'مرتجع', KIND = 'customer_invoice_preparation'

/** جوابُ طلب واتساب الآليّ بعد الظهور على اللوحة لـC16: يُسأل عنه داخل معاملة المال قبل أن تُثبَّت، فلا يُكتب نصفُ الأثر */
export async function assertPortable(x: Books, bid: number, invoiceIds: number[]): Promise<void> {
  const waiting = await x.one(
    `select p.id, exists (select 1 from whatsapp_order_sessions w where w.customer_invoice_id = p.customer_invoice_id) as whatsapp
       from customer_invoice_preparations p join businesses b on b.id = p.business_id
      where p.business_id = $1 and p.activated_at is null and b.customer_invoice_preparation_enabled and p.customer_invoice_id = any($2) order by whatsapp desc limit 1`, [bid, invoiceIds])
  if (waiting?.whatsapp) throw new NotPorted('WhatsAppOrders::prepared')
  if (waiting && noticesOn(bid) && !queues()) throw new NotPorted('SendWhatsAppMessage على طابورٍ غير database')
}

async function queuePaper(a: Api, prep: Row): Promise<void> {
  const { x, bid } = a
  const key = 'customer-invoice-internal:' + prep.id
  if (await x.one('select 1 from print_jobs where dedupe_key = $1 limit 1', [key])) return
  const device = prep.branch_id === null ? null : await x.one(
    `select d.id from pos_devices d where d.business_id = $1 and d.status = 'نشط' and d.branch_id = $2
        and exists (select 1 from pos_peripherals p where p.pos_device_id = d.id and p.active = true and p.type = 'طابعة' and p.auto_print_customer_invoices = true) order by d.id limit 1`, [bid, prep.branch_id])
  await x.insert('print_jobs', { business_id: bid, branch_id: prep.branch_id, pos_device_id: device?.id ?? null, kind: 'customer_invoice_internal', subject_type: KIND, subject_id: prep.id, dedupe_key: key, status: 'pending' })
  await a.log('created', 'كُتبت ورقة «فاتورة عميل — نسخة داخلية» لطابعة الصندوق', prep.id, KIND)
}
async function activate(a: Api, invoiceId: number, paymentId: number | null, userId: number | null, source: string): Promise<void> {
  const prep = await a.x.tx(async () => {
    const { x } = a
    const prep = await x.one('select * from customer_invoice_preparations where customer_invoice_id = $1 limit 1 for update', [invoiceId])
    if (!prep || prep.activated_at !== null) return
    await x.q('select id from customer_invoices where id = $1 for update', [invoiceId])
    const invoice = (await x.one(`select i.*, ${SUMS} from customer_invoices i where i.id = $1`, [invoiceId]))!
    // blocker
    const enabled = (await x.one('select customer_invoice_preparation_enabled as e from businesses where id = $1', [prep.business_id]))?.e
    if (!enabled || invoice.status !== ISSUED || outstanding(invoice) > 0.0005 || (await x.one('select 1 from customer_invoice_orders where customer_invoice_id = $1 limit 1', [invoiceId]))) return
    await x.update('customer_invoice_preparations', prep, { activated_at: stamp(), activation_source: source, activation_payment_id: paymentId, activated_by: userId, activation_error: null, status: 'مؤكّد', status_changed_at: stamp() }, { activated_at: 'datetime', status_changed_at: 'datetime' })
    await queuePaper(a, prep)
    await a.log('created', `وصلت الفاتورة ${invoice.number ?? ''} إلى لوحة التجهيز بعد سدادها`, prep.id, KIND)
    return prep
  })
  if (prep) await announce(a, prep.business_id, prep.id, null, 'مؤكّد')
}
async function settled(a: Api, invoiceId: number, paymentId: number | null, userId: number | null, source = 'payment'): Promise<void> {
  try {
    await activate(a, invoiceId, paymentId, userId, source)
  } catch (e) {
    a.x.report(e)
    await a.x.q('update customer_invoice_preparations set activation_error = $2, updated_at = $3 where customer_invoice_id = $1 and activated_at is null', [invoiceId, a.t('تعذّر إرسال المهمّة إلى لوحة التجهيز — ستُعاد المحاولة.'), stamp()])
  }
}
/** بعد تثبيت التحصيل */
export async function afterPayment(a: Api, paymentId: number): Promise<void> {
  const { x } = a
  const p = await x.one('select p.*, b.customer_invoice_preparation_enabled_at as since from customer_payments p join businesses b on b.id = p.business_id where p.id = $1', [paymentId])
  if (!p || p.method === PAYMOB || p.cancelled_at !== null || p.cheque_status === BOUNCED || (p.since !== null && p.created_at < p.since)) return
  const waiting = await x.q(
    'select customer_invoice_id as id from customer_invoice_preparations where business_id = $1 and activated_at is null and customer_invoice_id in (select customer_invoice_id from customer_payment_allocations where customer_payment_id = $2) order by id', [p.business_id, paymentId])
  for (const { id } of waiting) await settled(a, id, paymentId, p.created_by)
}
export const afterIssuedPaid = (a: Api, invoiceId: number): Promise<void> => settled(a, invoiceId, null, a.c.user.id)
/** ‎afterLinkPaid‎ — رابطُ Paymob سُدّد في مدّته وتحصيلُه حيّ وبعد أن فُتحت الميزة */
export async function afterLinkPaid(a: Api, linkId: number): Promise<void> {
  const l = await a.x.one(
    `select l.*, b.customer_invoice_preparation_enabled_at as since from customer_payment_links l join businesses b on b.id = l.business_id join customer_payments p on p.id = l.customer_payment_id and p.business_id = l.business_id and p.cancelled_at is null
      where l.id = $1 and l.status = 'paid' and l.customer_invoice_id is not null and l.cancelled_at is null`, [linkId])
  if (!l || (l.expires_at !== null && l.paid_at > l.expires_at) || (l.since !== null && l.paid_at < l.since)) return
  await settled(a, l.customer_invoice_id, l.customer_payment_id, null, 'paymob')
}
