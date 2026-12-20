/**
 * T3D — إلغاء طلبٍ تحمله فاتورةُ عميل (الآجل بفاتورة)، منقولًا من Laravel:
 *   BilledOrderCancel::refusal (رفضٌ برسالة: فاتورةٌ لم يبقَ منها ما يغطّي الطلب) + CustomerInvoices::onOrderCancelled ← creditNote (مصدر «إلغاء طلب»):
 *   إشعارُ دائنٍ بمبلغ الطلب كاملًا (لا قيد له: قيد البيعة عُكس قبله)، وسطر نشاط. الفاتورة لا تُمسّ، والتحصيلاتُ تبقى (الزائد يصير رصيدًا للعميل).
 * ما لم يُنقل (501 بلا كتابة): فاتورةٌ عليها إشعارٌ دائن أو مدين أو إشعارُ مسمّى بطلب، فاتورةٌ فيها بوتيك أو تجهيز، فاتورةٌ حملت نقاطًا مستبدَلة (returnPointsByAmount)،
 *   وقواعد نقاط الإرجاع المفعَّلة.
 */
import { NotPorted, STAMP, type Q } from '../t3/sale.js'
import { float14, round3 } from '../t3/money.js'
import { D } from './consts.js'

const f = (v: any): number => { if (v === null || v === undefined) return 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
const fill = (t: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, String(v)), t)

/** الفاتورةُ الصادرةُ التي تحمل الطلب (أوّلها) */
async function carrier(c: Q, order: any) {
  return (await c.query(
    `select * from customer_invoices i where i.business_id = $1 and i.status = 'صادرة' and exists (select 1 from customer_invoice_orders x where x.customer_invoice_id = i.id and x.order_id = $2) order by i.id limit 1`,
    [order.business_id, order.id])).rows[0]
}

/** ما لا يُنقل من أثر الفاتورة */
async function assertPortable(c: Q, bid: number, invoice: any) {
  const has = async (sql: string, p: any[]) => ((await c.query(sql, p)).rowCount ?? 0) > 0
  if (await has('select 1 from customer_credit_notes where customer_invoice_id = $1', [invoice.id]) || await has('select 1 from customer_credit_note_orders where customer_invoice_id = $1', [invoice.id])) throw new NotPorted('invoice has credit notes')
  if (await has('select 1 from customer_debit_notes where customer_invoice_id = $1', [invoice.id])) throw new NotPorted('invoice has debit notes')
  if (await has('select 1 from customer_invoice_preparations where customer_invoice_id = $1', [invoice.id])) throw new NotPorted('invoice has a preparation')
  if (await has('select 1 from boutique_invoice_lines where customer_invoice_id = $1', [invoice.id])) throw new NotPorted('invoice has boutique lines')
  if (f(invoice.loyalty_points) > 0) throw new NotPorted('invoice carried redeemed loyalty points (returnPointsByAmount)')
  if (await has(`select 1 from settings where business_id = $1 and key = 'accounting_policy.loyalty_return_rules' and value is not null and value <> ''`, [bid])) throw new NotPorted('loyalty return rules on')
}

/** BilledOrderCancel::refusal — الرسالة أو null (للفاتورة الحاملة الصادرة وحدها) */
export async function billedRefusal(c: Q, order: any, locale: string): Promise<string | null> {
  const invoice = await carrier(c, order)
  if (!invoice) return null
  await assertPortable(c, Number(order.business_id), invoice)
  const M = D.MESSAGES[locale === 'en' ? 'en' : 'ar']
  // بلا إشعاراتٍ ولا قيودٍ مسمّاة: المتبقّي هو الإجماليّ والضريبةُ الكاملة
  if (f(order.total) > f(invoice.total) + 0.0005 || f(order.tax) > f(invoice.tax_total) + 0.0005) {
    return fill(M.cb_left, { order: order.number, invoice: invoice.number })
  }
  return null
}

/** BilledOrderCancel::assertUnderLock — يُسأل ثانيةً تحت قفل المتجر */
export async function assertUnderLock(c: Q, order: any, locale: string, Danger: new (m: string) => Error): Promise<void> {
  await c.query('select id from businesses where id = $1 for update', [order.business_id])
  const why = await billedRefusal(c, order, locale)
  if (why !== null) throw new Danger(why)
}

/** CustomerInvoices::onOrderCancelled — بعد أن صارت حالة الطلب «ملغي» وقبل سطر التصحيح */
export async function issueCancelNote(c: Q, user: any, order: any, reason: string, logIn: (...x: any[]) => Promise<any>): Promise<void> {
  const invoice = await carrier(c, order)
  if (!invoice) return
  const bid = Number(order.business_id)
  const dup = (await c.query('select 1 from customer_credit_notes where customer_invoice_id = $1 and order_id = $2', [invoice.id, order.id])).rowCount
  if (dup) return
  const paid = round3(f((await c.query(
    `select coalesce(sum(a.amount), 0)::text s from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
      where a.customer_invoice_id = $1 and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> 'مرتجع')`, [invoice.id])).rows[0].s))
  const effective = round3(f(invoice.total))
  const outstanding = round3(Math.max(0, effective - paid))
  const amount = round3(Math.min(f(order.total), round3(outstanding + paid)))
  if (amount <= 0) return
  const tax = round3(Math.max(0, f(order.tax)))
  // creditNote(): المتجر مقفلٌ، الفاتورة تُقرأ ثانيةً، وحدُّ المبلغ
  await c.query('select id from businesses where id = $1 for update', [bid])
  const fresh = (await c.query('select status from customer_invoices where business_id = $1 and id = $2', [bid, invoice.id])).rows[0]
  if (fresh.status !== 'صادرة') throw new NotPorted('invoice changed under the lock')
  const last = (await c.query(`select coalesce(max(substring(substr(number, 4) from '^\\d+')::int), 0) n from customer_credit_notes where business_id = $1 and number like 'CN-%'`, [bid])).rows[0].n
  const number = 'CN-' + String(Number(last) + 1).padStart(6, '0')
  const note = (await c.query(
    `insert into customer_credit_notes (business_id, customer_invoice_id, number, amount, tax_amount, issued_at, reason, source, order_id, items, basis, revision_id, points_rule, created_by, request_key, request_fingerprint, updated_at, created_at)
     values ($1,$2,$3,$4::numeric,$5::numeric,(now() at time zone '${(await import('../t4/env.js')).K.APP_TZ}')::date,$6,$7,$8,null,null,null,null,$9,null,null,${STAMP},${STAMP}) returning id`,
    [bid, invoice.id, number, String(amount), String(tax), reason, D.CN_SOURCE_ORDER_CANCELLED, order.id, user.id])).rows[0]
  await logIn('customer_credit_note', Number(note.id), 'أُصدر إشعار دائن ' + number + ' بمبلغ ' + float14(amount) + ' على ' + invoice.number + ' بإلغاء طلب ' + order.number + ' — ' + reason, 'created', 'plus-circle', 'success')
}
