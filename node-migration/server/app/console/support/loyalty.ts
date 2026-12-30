/** C3 — InvoiceLoyalty::award/reconcile: نقاطُ رابط دفعٍ سُدّد وكُتب عليه «بانتظار النقاط»، مرّةً واحدة تحت قفل الرابط */
import { type Ctx, type Row, num } from '../ctx.js'
import { stamp } from '../clock.js'
import { round3 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { allows } from './features.js'
import { jsonDecode, jsonEncode, strLimit } from './str.js'

export const DEFAULTS: Record<string, string> = {
  loyalty_enabled: '1', loyalty_earn_rate: '5', loyalty_redeem_enabled: '1', loyalty_redeem_min: '100', loyalty_redeem_mode: 'fixed', loyalty_redeem_points: '100',
  loyalty_redeem_value: '1', loyalty_redeem_percent: '10', loyalty_redeem_min_invoice: '0', loyalty_redeem_max_pct: '50', loyalty_redeem_max_amount: '',
}
/** (int) floor(round($value, 6)) */
export const floor6 = (v: number) => Math.floor(roundN(v, 6))

/** Loyalty::rules — ما يحتاجه الاكتساب: أيعمل، ونسبتُه */
async function rules(x: Ctx, bid: number): Promise<{ on: boolean; rate: number }> {
  const saved: Record<string, string | null> = {}
  for (const r of await x.q('select key, value from settings where business_id = $1 and key = any($2)', [bid, Object.keys(DEFAULTS)])) saved[r.key] = r.value
  const v = (k: string) => String(saved[k] ?? DEFAULTS[k])
  const on = v('loyalty_enabled') !== '0' && (await allows(x, await x.one('select * from businesses where id = $1', [bid]), 'loyalty'))
  return { on, rate: Math.max(0, num(v('loyalty_earn_rate').trimStart())) }
}
/** InvoiceLoyalty::eligibleShare — ما لم تكتسب طلباتُه نقاطًا عند البيع */
async function eligibleShare(x: Ctx, invoice: Row): Promise<number> {
  const total = round3(num(invoice.total))
  if (total <= 0) return 0
  const earned = round3(num((await x.one(`select sum(o.total) as s from customer_invoice_orders cio join orders o on o.id = cio.order_id where cio.customer_invoice_id = $1
    and (o.points_earned > 0 or exists (select 1 from point_transactions pt where pt.order_id = o.id and pt.type = 'earn'))`, [invoice.id]))!.s))
  return Math.max(0, Math.min(1, (total - Math.min(earned, total)) / total))
}
/** InvoiceLoyalty::earnedAllocations — ما خُصّص للفاتورة من تحصيلاتٍ حيّةٍ اكتسبت من قبل */
const earnedAllocations = async (x: Ctx, invoiceId: number, except: number) => round3(num((await x.one(`select sum(amount) as s from customer_payment_allocations where customer_invoice_id = $1
  and customer_payment_id in (select customer_payment_id from point_transactions where customer_invoice_id = $1 and type = 'earn' and source_key like 'link:%')
  and customer_payment_id in (select id from customer_payments where cancelled_at is null) and customer_payment_id <> $2`, [invoiceId, except]))!.s))

type Decision = { points: number; why: string | null; invoice?: Row; payment?: Row }
async function decide(x: Ctx, link: Row): Promise<Decision> {
  const bid = Number(link.business_id); const none = (why: string): Decision => ({ points: 0, why })
  const payment = await x.one('select * from customer_payments where business_id = $1 and id = $2 limit 1', [bid, link.customer_payment_id])
  if (!payment || payment.cancelled_at !== null) return none('التحصيل ملغى')
  const invoice = link.customer_invoice_id ? await x.one('select * from customer_invoices where business_id = $1 and id = $2 limit 1', [bid, link.customer_invoice_id]) : null
  if (!invoice) return none('رابطُ تحصيلٍ بلا فاتورة بيع')
  if (Number(invoice.customer_id) !== Number(link.customer_id) || Number(payment.customer_id) !== Number(link.customer_id)) return none('الفاتورة ليست على عميل الرابط')
  const r = await rules(x, bid)
  if (!r.on) return none('برنامج الولاء متوقّف أو خارج باقة المتجر')
  if (r.rate <= 0) return none('نسبة الاكتساب صفر')
  const allocated = round3(num((await x.one('select sum(amount) as s from customer_payment_allocations where customer_payment_id = $1 and customer_invoice_id = $2', [payment.id, invoice.id]))!.s))
  if (allocated <= 0) return none('لم يُخصَّص للفاتورة شيء — بقي المبلغ رصيدًا للعميل')
  const share = await eligibleShare(x, invoice)
  if (share <= 0) return none('الفاتورة تغطّي طلباتٍ اكتسبت نقاطها عند البيع')
  const before = await earnedAllocations(x, Number(invoice.id), Number(payment.id))
  const points = floor6((before + allocated) * share * r.rate) - floor6(before * share * r.rate)
  return points > 0 ? { points, why: null, invoice, payment } : none('المبلغ أصغر من أن يعطي نقطة')
}
const save = (x: Ctx, link: Row, meta: Row) => x.q('update customer_payment_links set meta = $2, updated_at = $3 where id = $1', [link.id, jsonEncode(meta), stamp()])
async function flag(x: Ctx, link: Row, state: string, why: string | null) {
  const meta = { ...(link.meta === null ? {} : jsonDecode(link.meta)) }
  delete meta.loyalty_error
  meta.loyalty = state
  if (why !== null) meta.loyalty_note = why
  await save(x, link, meta)
}
/** اكتسابُ الرابط مرّةً؛ ولتحصيلٍ حلّ محلَّ ما أُلغي منه (رُدّ جزءٌ منه) مفتاحُه */
const earnKey = async (x: Ctx, link: Row, payment: unknown) => ((await x.one('select 1 from point_transactions where source_key = $1', ['link:' + link.id])) ? `link:${link.id}:${payment}` : 'link:' + link.id)
export async function award(x: Ctx, linkId: number): Promise<boolean> {
  return x.tx(async () => {
    const link = await x.one('select * from customer_payment_links where id = $1 limit 1 for update', [linkId])
    if (!link || (link.meta === null ? null : jsonDecode(link.meta)?.loyalty) !== 'pending') return false
    const { points, why, invoice, payment } = await decide(x, link)
    if (points <= 0) { await flag(x, link, 'none', why); return false }
    const customer = await x.one('select * from customers where business_id = $1 and id = $2 limit 1 for update', [link.business_id, link.customer_id])
    if (!customer) throw new Error('No query results for model [App\\Models\\Customer].')
    const balance = Number((await x.q('update customers set points = points + $2, updated_at = $3 where id = $1 returning points', [customer.id, points, stamp()]))[0].points)
    await x.insert('point_transactions', {
      business_id: Number(link.business_id), customer_id: customer.id, customer_invoice_id: invoice!.id, customer_payment_id: payment!.id, type: 'earn', points, balance_after: balance,
      note: strLimit('اكتساب من سداد الفاتورة ' + (invoice!.number ?? '') + ' برابط الدفع — التحصيل ' + payment!.number, 250, ''), source_key: await earnKey(x, link, payment!.id),
    })
    await flag(x, link, 'awarded', null)
    return true
  })
}
/** InvoiceLoyalty::reconcile — ورابطٌ يسقط يُكتب سببُه عليه ولا يوقف بقيّتها */
export async function reconcile(x: Ctx): Promise<number> {
  let done = 0
  for (let last = 0; ;) {
    const links = await x.q(`select id from customer_payment_links where status = 'paid' and meta->>'loyalty' = 'pending' and id > $1 order by id limit 100`, [last])
    for (const l of links) {
      try { if (await award(x, Number(l.id))) done++ } catch (e: any) {
        x.report(e)
        try {
          const fresh = await x.one('select * from customer_payment_links where id = $1', [l.id])
          if (fresh) await save(x, fresh, { ...(fresh.meta === null ? {} : jsonDecode(fresh.meta)), loyalty_error: strLimit(e.message, 300) })
        } catch { /* كما في Laravel: ما تعذّر تذكُّره يبقى «بانتظار النقاط» ويُعاد */ }
      }
    }
    if (links.length < 100) return done
    last = Number(links.at(-1)!.id)
  }
}
