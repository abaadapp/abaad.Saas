/**
 * المستندُ المعدِّل لطلبٍ بلا فاتورة عميل (RCN). المادّة 155 تطلب له بيانات المادّة 144 كلَّها، ورقمَ الفاتورة الأصل، وقيمةَ الضريبة المعدَّلة.
 * اسمُه بحسب سببه: التخفيضُ «إشعار دائن» (المادّة 49)، والإرجاعُ والإلغاءُ سمّتهما المادّةُ 48 «إشعار مدين» والعرفُ «إشعار دائن»: فيُكتب
 * «مستند معدل» وتحته السببُ والمادّة، حتى يختار المحاسبُ الاسم. يُقرأ ممّا كُتب ولا يكتب.
 */
import { num } from '../console/ctx.js'
import { Abort, type Reply } from '../settings/http.js'
import { amount3, round3 } from '../t3/money.js'
import { id, type F } from './core.js'
import { enabled, ENTRY } from './support/paymob_refunds.js'

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export async function note(f: F): Promise<Reply> {
  const { x, bid } = f
  if (!enabled(ENTRY, bid)) throw new Abort(404)
  const m = await x.one(
    `select t.*, o.number as original, o.ordered_at, o.total, o.tax as original_tax, o.subtotal, o.discount, o.delivery_fee, o.delivery_address, i.paid_at, coalesce(nullif(c.legal_name, ''), c.name) as customer, coalesce(nullif(c.billing_address, ''), c.address) as customer_address, c.tax_number, b.name as shop, b.address as shop_address, b.phone as shop_phone,
        (select coalesce(json_agg(json_build_object('name', d.name, 'quantity', d.quantity) order by d.id), '[]') from order_items d where d.order_id = o.id) as sold,
        (select coalesce(sum(p.tax), 0) from paymob_refund_treatments p join paymob_refunds q on q.id = p.paymob_refund_id join store_payment_intents j on j.id = q.store_payment_intent_id where j.order_id = o.id and p.kind = 'reduction' and p.undone_at is null and p.id < t.id) as earlier_tax, r.provider_refund_id,
        (select coalesce(sum(p.amount), 0) from paymob_refund_treatments p join paymob_refunds q on q.id = p.paymob_refund_id join store_payment_intents j on j.id = q.store_payment_intent_id where j.order_id = o.id and p.kind = 'reduction' and p.undone_at is null and p.id < t.id) as earlier
       from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id join store_payment_intents i on i.id = r.store_payment_intent_id join orders o on o.id = i.order_id join businesses b on b.id = t.business_id left join customers c on c.id = o.customer_id
      where t.business_id = $1 and t.id = $2 and t.kind = 'reduction'`, [bid, Number(id(f))])
  if (!m) throw new Abort(404)
  const taxed = num(m.original_tax) > 0, lowers = num(m.tax) > 0, goods = m.basis === 'return'
  const vat = lowers || taxed ? await x.value(`select value from settings where business_id = $1 and key = 'vat_number' limit 1`, [bid]) : null
  const before = num(m.total) - num(m.earlier), taxBefore = num(m.original_tax) - num(m.earlier_tax), base = num(m.subtotal) - num(m.discount), rate = taxed && base > 0 ? round3((num(m.original_tax) / base) * 100).toFixed(1).replace(/\.0$/, '') : null
  const list = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v) as any[], day = (v: unknown) => String(v ?? '').slice(0, 10) || '—'
  const line = (ar: string, en: string, v: unknown) => `<tr><th>${ar}<small>${en}</small></th><td><bdi>${esc(v)}</bdi></td></tr>`, title = goods ? ['مستند معدل — إرجاع بضاعة', 'Adjustment document: goods returned'] : ['إشعار دائن', 'Credit note']
  const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${esc(m.number)}</title><style>body{font:14px/1.7 'IBM Plex Sans Arabic',Tajawal,sans-serif;max-width:720px;margin:32px auto;color:#111;padding:0 20px}h1{font-size:22px;margin:0}small{display:block;color:#6b7280;font-size:11px;font-weight:400}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border-bottom:1px solid #e5e7eb;padding:8px 4px;text-align:start;vertical-align:top}td{text-align:end;font-variant-numeric:tabular-nums}.void{color:#b91c1c;font-weight:700}@media print{body{margin:0}}</style>
<h1>${title[0]}<small>${title[1]}</small></h1><p>${esc(m.shop)}<small>${esc([m.shop_address, m.shop_phone].filter(Boolean).join(' · '))}</small>${vat ? `<small>الرقم الضريبي · VAT no. <bdi>${esc(vat)}</bdi></small>` : ''}</p>${m.undone_at ? '<p class="void">أُلغي هذا المستند · Cancelled</p>' : ''}
<table>${line('الرقم', 'Number', m.number)}${line('تاريخ الإصدار', 'Issue date', day(m.treated_on))}${line('الفاتورة الأصلية', 'Original invoice', m.original)}${line('تاريخ البيع', 'Supply date', day(m.ordered_at))}${line('تاريخ الدفع', 'Payment date', day(m.paid_at))}
${line('العميل', 'Customer', m.customer ?? '—')}${line('عنوان العميل', 'Customer address', m.customer_address ?? m.delivery_address ?? '—')}${m.tax_number ? line('الرقم الضريبي للعميل', 'Customer VAT no.', m.tax_number) : ''}${line('السبب', 'Reason', m.reason)}${goods ? line('القطع التي رجعت', 'Returned pieces', list(m.items ?? []).map((p) => `${p.name} × ${p.quantity}${p.sound ? '' : ' (تالفة · damaged)'}`).join('، ')) : line('أصناف الفاتورة', 'Items of the invoice', list(m.sold).map((p) => `${p.name} × ${p.quantity}`).join('، '))}
${line('القيمة قبل التعديل', 'Total before', amount3(before))}${taxed ? line('ومنها ضريبة القيمة المضافة', 'of which VAT', amount3(taxBefore)) : ''}${line('التخفيض دون ضريبة', 'Reduction without VAT', amount3(num(m.amount) - num(m.tax)))}${taxed ? line('نسبة الضريبة', 'VAT rate', `${rate}%`) + line('الضريبة المعدلة', 'VAT adjusted', amount3(num(m.tax))) : ''}${line('مجموع التخفيض', 'Total reduction', amount3(num(m.amount)))}${line('القيمة بعد التعديل', 'Total after', amount3(before - num(m.amount)))}${taxed ? line('ومنها ضريبة القيمة المضافة', 'of which VAT', amount3(taxBefore - num(m.tax))) : ''}${taxed && !lowers ? line('ملاحظة', 'Note', 'لا يعدّل هذا المستند ضريبة الفاتورة الأصلية · Does not adjust VAT') : ''}${line('استرجاع Paymob', 'Paymob refund', m.provider_refund_id)}</table></html>`
  return { raw: html, type: 'text/html; charset=UTF-8' } as unknown as Reply // بابُ `behind` يردّ النصَّ كما هو
}
