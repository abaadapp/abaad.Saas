/** C14 — BoutiqueHistory::refusal: ما يمنع حذفَ بوتيكٍ من سجلّه الماليّ والتجاريّ، وما حُصِّل وما ينتظر من بنود فواتير العملاء */
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { SOLD_SQL } from './constants.js'
import { exists, value, type Row } from './db.js'

const mine = (table: string, extra = '') => `select count(*) from ${table} where boutique_id = $2 and business_id = $1${extra}`
const SHEETS = '(select id from boutique_settlements where boutique_id = $2)', LINES = '(select id from boutique_invoice_lines where boutique_id = $2)'
/** الجدولُ وما يُعدّ منه، بترتيب ما يُقال */
const CHECKS: [string, string][] = [
  [mine('products'), ':n صنفًا مربوطًا به'],
  ['select count(*) from order_items where boutique_id = $2 and order_id in (select id from orders where business_id = $1 and is_held = false)', ':n بند بيع باسمه'],
  [`select count(*) from order_items where boutique_id = $2 and boutique_settlement_id is null and order_id in (select id from orders where business_id = $1 and ${SOLD_SQL})`, 'منها :n لم تحمله ورقة تسوية بعد'],
  [mine('boutique_settlements'), ':n ورقة تسوية، مسدَّدةً أو لا'],
  [mine('boutique_component_dues'), ':n قيدًا لقطعه في باقاتٍ أو إضافات'],
  [mine('boutique_credit_offsets'), ':n مقاصّة رصيد على ورقة'],
  [mine('boutique_returns'), ':n مرتجعًا أو مطالبة'],
  [mine('boutique_return_nettings'), ':n قطعةً رُدّت قبل ورقتها لتُخصم منها'],
  [mine('boutique_piece_checks'), ':n قطعةً أُلغي طلبُها بعد خروجها'],
  [mine('boutique_return_recoveries'), ':n استلامًا عن مطالبة'],
  [mine('boutique_invoice_lines'), ':n بند مستحقّ في فواتير عملاء'],
  [`select count(*) from boutique_invoice_returns where business_id = $1 and boutique_invoice_line_id in ${LINES}`, ':n مرتجع على بند في فاتورة عميل'],
  [mine('boutique_sheet_holds'), ':n مبلغًا معلّقًا من أوراقه'],
  [`select count(*) from boutique_sheet_payments where business_id = $1 and boutique_settlement_id in ${SHEETS}`, ':n سدادًا على أوراقه'],
  [mine('boutique_price_agreements'), ':n سعرًا متّفقًا عليه'],
  [mine('boutique_price_agreement_endings'), ':n إنهاءً لسعر متّفقٍ عليه'],
  [mine('order_edits'), ':n أثر تصحيح فاتورة بحصّته'],
  ["select count(*) from journal_entries where business_id = $1 and sourceable_type = 'App\\Models\\Boutique' and sourceable_id = $2", ':n قيدًا في الدفتر'],
]
export async function refusal(c: Ctx, q: Queryable, boutique: Row): Promise<string | null> {
  const why: string[] = []
  for (const [sql, text] of CHECKS) {
    const n = Number(await value(q, sql, [c.bid, boutique.id]))
    if (n > 0) why.push(c.t(text, { n }))
  }
  if (!why.length) return null
  return c.t('لا يُحذف «:name» لأنّ له سجلًّا ماليًّا أو تجاريًّا: :why. حذفُه يمحو أوراقه ويُضيّع ما له. أوقفه بدل الحذف: افتح «تعديل» وألغِ «نشط»، فيبقى سجلُّه كما هو.', {
    name: boutique.name, why: why.join(c.locale === 'en' ? ', ' : '، '),
  })
}

/** BoutiqueInvoiceDues::collectedSql — الفاتورةُ سُدّدت كلُّها بما لم يُلغَ من السدادات وما صُرف من الشيكات */
export const COLLECTED = `(customer_invoices.status = 'صادرة' and customer_invoices.total
  - (select coalesce(sum(a.amount), 0) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
      where a.customer_invoice_id = customer_invoices.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status = 'محصَّل'))
  - (select coalesce(sum(n.amount), 0) from customer_credit_notes n where n.customer_invoice_id = customer_invoices.id) <= 0.0005)`
/** بنودٌ مفتوحة: لا ورقةَ حملتها ولا أُلغيت وبقي منها ما لم يُردّ */
const OPEN = 'l.boutique_settlement_id is null and l.voided_at is null and l.quantity > l.returned_quantity'
/** BoutiqueInvoiceDues::ready — حُصِّل ثمنُها وما زال محصَّلًا */
export const READY = `l.business_id = $1 and ${OPEN} and l.collected_at is not null and exists (select 1 from customer_invoices where customer_invoices.id = l.customer_invoice_id and ${COLLECTED})`
export const openInvoiceDues = (q: Queryable, bid: number, boutiqueId: unknown) =>
  exists(q, `select 1 from boutique_invoice_lines l where l.boutique_id = $2 and ((l.business_id = $1 and ${OPEN} and l.collected_at is null) or (${READY})) limit 1`, [bid, boutiqueId])
/** BoutiquePolicy::orderCollectedSql */
export const ORDER_COLLECTED = `(orders.status <> 'ملغي' and ((orders.payment_status <> 'غير مدفوع' and coalesce(orders.balance_due, 0) <= 0.0005)
  or exists (select 1 from customer_invoice_orders cio join customer_invoices on customer_invoices.id = cio.customer_invoice_id where cio.order_id = orders.id and ${COLLECTED})))`
