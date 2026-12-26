/** C6 — حرّاسُ تصحيح فاتورةٍ صادرة: ‎ManualInvoiceAdjustments‎، وما يُطلب من العميل الآن، والإقرارُ الضريبيّ المقدَّم */
import { stamp } from '../console/clock.js'
import { amount3 } from '../t3/money.js'
import { ISSUED, creditedTotal, effectiveTotal, outstanding } from './figures.js'
import { Invalid, num, round3, type Books, type Row } from './kit.js'
import * as vat from './vat.js'

const ROUNDING = 0.001
export const BASES = ['error', 'return', 'discount']
export const coversOrders = async (x: Books, invoiceId: number): Promise<boolean> => (await x.one('select 1 from customer_invoice_orders where customer_invoice_id = $1 limit 1', [invoiceId])) !== null
/** ‎number_format($n, 3, '.', '')‎ */
const plain = (n: number) => n.toFixed(3)

/** ما طُلب من العميل برابطٍ حيٍّ لم يُدفع، ومحاولةٌ لم تُعرف نتيجتها (‎PaymentLinks::doubt‎) */
async function asked(x: Books, i: Row): Promise<number> {
  const pending = num((await x.one(
    "select sum(amount) as s from customer_payment_links where business_id = $1 and customer_invoice_id = $2 and status = 'pending' and is_live = true and (expires_at is null or expires_at > $3)", [i.business_id, i.id, stamp()]))!.s)
  const last = await x.one('select * from customer_payment_links where business_id = $1 and customer_invoice_id = $2 order by id desc limit 1', [i.business_id, i.id])
  const meta = last?.meta ? (typeof last.meta === 'string' ? JSON.parse(last.meta) : last.meta) : {}
  const doubt = last && last.status === 'failed' && meta.uncertain && (meta.replaced_by ?? null) === null && (last.expires_at === null || last.expires_at > stamp()) && last.is_live
  return round3(pending + (doubt ? num(last.amount) : 0))
}
/** أعلى الفاتورة ضريبةٌ في فترةٍ قُدّم إقرارُها؟ يومُ الإقرار أو null */
async function filed(x: Books, i: Row): Promise<string | null> {
  if (!((await vat.enabled(x, i.business_id)) || num(i.tax_total) > 0)) return null
  const through = await vat.filedThroughDay(x, i.business_id)
  return through !== null && i.issued_at !== null && i.issued_at <= through ? through : null
}

export async function cancelRefusal(x: Books, i: Row): Promise<string | null> {
  if (i.status !== ISSUED) return null
  if ((await asked(x, i)) > 0) return x.__('على الفاتورة رابط دفع لم يُدفع بعد أو محاولة لم تُعرف نتيجتها — ألغِ الرابط أولًا من «المالية ← روابط الدفع»، فلا يدفع العميل فاتورة ملغاة.')
  if (await coversOrders(x, i.id)) return null
  if (await x.one('select 1 from customer_credit_notes where customer_invoice_id = $1 limit 1', [i.id]))
    return x.__('على الفاتورة إشعار دائن بـ :c — إلغاؤها يعكس قيدها كلّه فيُنقص ما أنقصه الإشعار مرّة ثانية. لردّ الباقي أصدر إشعارًا دائنًا بـ :r.', {
      c: plain(creditedTotal(i)), r: plain(Math.max(0, round3(num(i.total) - creditedTotal(i)))),
    })
  const d = await filed(x, i)
  return d && x.__('الفاتورة في فترة ضريبية قُدّم إقرارها حتى :d — إلغاؤها يعكس ضريبتها في الفترة الجارية بلا مستند يشير إليها. إن أُلغي التوريد أو أُرجع بعد الإقرار فأصدر إشعارًا دائنًا بالمبلغ، وإن كان خطأً في الفاتورة فالقرار للمحاسب الضريبي.', { d })
}

/** ‎assertCreditNote‎ — سقفُ المبلغ وسقفُ ضريبته، وما لا يصحّ بعد الإقرار */
export async function assertCreditNote(x: Books, i: Row, amount: number, tax: number, basis: string): Promise<void> {
  const refuse = (field: string, why: string): never => { throw new Invalid(field, why) }
  const d = basis === 'error' ? await filed(x, i) : null
  if (d) refuse('basis', x.__('الفاتورة في فترة ضريبية قُدّم إقرارها حتى :d — تصحيح خطأ فيها قد يحتاج إقرارًا معدّلًا، والقرار للمحاسب الضريبي قبل إصدار المستند. والإرجاع أو الخصم بعد الإقرار يُصدر بسببه.', { d }))
  const room = i.status === ISSUED ? round3(Math.max(0, effectiveTotal(i))) : 0
  if (amount > room + ROUNDING / 2)
    refuse('amount', room <= 0 ? x.__('رُدّت الفاتورة كلها بإشعارات سابقة — لا يصدر عليها إشعار آخر.') : x.__('لا تتجاوز الإشعارات قيمة الفاتورة — الباقي منها :n.', { n: amount3(room) }))
  const due = await asked(x, i)
  if (due > 0 && due > round3(outstanding(i) - amount) + ROUNDING)
    refuse('amount', x.__('على الفاتورة رابط دفع بـ :n لم يُدفع بعد أو محاولة لم تُعرف نتيجتها — والإشعار يُنزل ما عليها تحته. ألغِ الرابط أولًا، فلا يُطلب من العميل أكثر مما عليه.', { n: amount3(due) }))
  const s = (await x.one(
    `select (select sum(tax_amount) from customer_debit_notes where customer_invoice_id = $1) as debited, (select sum(tax_amount) from customer_credit_notes where customer_invoice_id = $1) as credited,
            max(tax_rate) as high, min(tax_rate) as low from customer_invoice_items where customer_invoice_id = $1`, [i.id]))!
  const left = round3(Math.max(0, num(i.tax_total) + num(s.debited) - num(s.credited)))
  if (tax > left + ROUNDING) refuse('tax_amount', left <= 0 ? x.__('لم يبقَ على الفاتورة ضريبة — لا يحمل إشعارها ضريبة.') : x.__('لا تتجاوز ضريبة الإشعارات ضريبة الفاتورة — الباقي منها :n.', { n: amount3(left) }))
  if (s.high === null) return
  const rate = num(s.high)
  const most = round3((amount * rate) / (100 + rate))
  if (rate > 0 && num(s.low) > 0 && tax <= 0 && left > ROUNDING && most >= 0.001)
    refuse('tax_amount', x.__('إشعار الدائن على فاتورة ضريبية يحمل تعديل ضريبتها (اللائحة التنفيذية م155) — اكتب ضريبة الإشعار، وأقصاها :n.', { n: amount3(most) }))
  if (tax > most + ROUNDING)
    refuse('tax_amount', x.__('ضريبة الإشعار أكبر مما يحمله مبلغه بأعلى نسبة في الفاتورة (:r٪) — أقصاها :n.', { r: String(rate), n: amount3(most) }))
}
