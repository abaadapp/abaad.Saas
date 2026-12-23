/** C6 — نقاطُ الولاء على الفاتورة: ‎InvoiceLoyalty::reversePayment‎ وما تقرؤه (الاكتسابُ نفسُه في C3 ‎console/support/loyalty.ts‎) */
import { DEFAULTS, floor6 } from '../console/support/loyalty.js'
import { allows } from '../console/support/features.js'
import { strLimit } from '../console/support/str.js'
import { stamp } from '../console/clock.js'
import { num, round3, type Books, type Row } from './kit.js'

/** ‎InvoiceLoyalty::rate‎ — صفرٌ حين يكون البرنامجُ متوقّفًا أو خارج الباقة */
export async function rate(x: Books, bid: number): Promise<number> {
  const saved = Object.fromEntries((await x.q("select key, value from settings where business_id = $1 and key in ('loyalty_enabled', 'loyalty_earn_rate')", [bid])).map((r) => [r.key, r.value]))
  const v = (k: string) => String(saved[k] ?? DEFAULTS[k])
  if (v('loyalty_enabled') === '0' || !(await allows(x, await x.one('select * from businesses where id = $1', [bid]), 'loyalty'))) return 0
  return Math.max(0, num(v('loyalty_earn_rate')))
}
/** ‎eligibleShare‎ — ما لم تكتسب طلباتُه نقاطًا عند البيع */
export async function eligibleShare(x: Books, invoice: Row): Promise<number> {
  const total = round3(num(invoice.total))
  if (total <= 0) return 0
  const earned = round3(num((await x.one(
    `select sum(o.total) as s from customer_invoice_orders c join orders o on o.id = c.order_id where c.customer_invoice_id = $1
        and (o.points_earned > 0 or exists (select 1 from point_transactions t where t.order_id = o.id and t.type = 'earn'))`, [invoice.id]))!.s))
  return Math.max(0, Math.min(1, (total - Math.min(earned, total)) / total))
}
/** كم يُسحب عن هذا الاكتساب: ما زاد عمّا يستحقّه الباقي من التحصيلات الحيّة، ولا يبعد عنه أكثر من نقطة */
async function reversal(x: Books, earn: Row, payment: Row): Promise<number> {
  const invoice = await x.one('select * from customer_invoices where business_id = $1 and id = $2', [payment.business_id, earn.customer_invoice_id])
  const r = await rate(x, payment.business_id)
  if (!invoice || r <= 0) return earn.points
  const held = Number((await x.one("select coalesce(sum(points), 0) as s from point_transactions where customer_invoice_id = $1 and customer_id = $2 and source_key like 'link:%'", [invoice.id, earn.customer_id]))!.s)
  const live = round3(num((await x.one(
    `select sum(amount) as s from customer_payment_allocations where customer_invoice_id = $1
        and customer_payment_id in (select customer_payment_id from point_transactions where customer_invoice_id = $1 and type = 'earn' and source_key like 'link:%')
        and customer_payment_id in (select id from customer_payments where cancelled_at is null)`, [invoice.id]))!.s))
  const due = floor6(live * (await eligibleShare(x, invoice)) * r)
  return Math.max(0, Math.min(earn.points + 1, Math.max(earn.points - 1, held - due)))
}
/** إلغاءُ تحصيلٍ يسحب ما اكتسبه رابطُه، مرّةً — ولا ينزل الرصيدُ تحت الصفر */
export async function reversePayment(x: Books, payment: Row): Promise<void> {
  for (const earn of await x.q("select * from point_transactions where business_id = $1 and customer_payment_id = $2 and type = 'earn' and source_key like 'link:%' order by id", [payment.business_id, payment.id])) {
    const key = earn.source_key + ':reverse'
    if (await x.one('select 1 from point_transactions where source_key = $1', [key])) continue
    const customer = await x.one('select * from customers where business_id = $1 and id = $2 for update', [payment.business_id, earn.customer_id])
    if (!customer) continue
    const take = Math.min(await reversal(x, earn, payment), Math.max(0, customer.points))
    if (take > 0) await x.q('update customers set points = points - $2, updated_at = $3 where id = $1', [customer.id, take, stamp()])
    await x.insert('point_transactions', {
      business_id: payment.business_id, customer_id: customer.id, customer_invoice_id: earn.customer_invoice_id, customer_payment_id: payment.id, type: 'redeem', points: -take,
      balance_after: customer.points - take, note: strLimit('عكس نقاط تحصيلٍ أُلغي — ' + payment.number, 250, ''), source_key: key,
    })
  }
}
