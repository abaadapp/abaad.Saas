/** ورقةُ الإشعار الدائن لتخفيض سعر طلبٍ بلا فاتورة عميل (RCN): تسمّي الطلبَ الأصل وتاريخَه، والقيمةَ قبل وبعد، والضريبة. تُقرأ ممّا كُتب ولا تكتب */
import { num } from '../console/ctx.js'
import { Abort, type Reply } from '../settings/http.js'
import { amount3 } from '../t3/money.js'
import { id, type F } from './core.js'
import { enabled, ENTRY } from './support/paymob_refunds.js'

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export async function note(f: F): Promise<Reply> {
  const { x, bid } = f
  if (!enabled(ENTRY, bid)) throw new Abort(404)
  const m = await x.one(
    `select t.*, o.number as original, o.ordered_at, o.total, o.tax as original_tax, c.name as customer, b.name as shop, r.provider_refund_id,
        (select coalesce(sum(p.amount), 0) from paymob_refund_treatments p join paymob_refunds q on q.id = p.paymob_refund_id join store_payment_intents j on j.id = q.store_payment_intent_id where j.order_id = o.id and p.kind = 'reduction' and p.undone_at is null and p.id < t.id) as earlier
       from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id join store_payment_intents i on i.id = r.store_payment_intent_id join orders o on o.id = i.order_id join businesses b on b.id = t.business_id left join customers c on c.id = o.customer_id
      where t.business_id = $1 and t.id = $2 and t.kind = 'reduction'`, [bid, Number(id(f))])
  if (!m) throw new Abort(404)
  const vat = num(m.tax) > 0 || num(m.original_tax) > 0 ? await x.value(`select value from settings where business_id = $1 and key = 'vat_number' limit 1`, [bid]) : null
  const before = num(m.total) - num(m.earlier), line = (ar: string, en: string, v: unknown) => `<tr><th>${ar}<small>${en}</small></th><td><bdi>${esc(v)}</bdi></td></tr>`
  const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${esc(m.number)}</title><style>body{font:14px/1.7 'IBM Plex Sans Arabic',Tajawal,sans-serif;max-width:720px;margin:32px auto;color:#111;padding:0 20px}h1{font-size:22px;margin:0}small{display:block;color:#6b7280;font-size:11px;font-weight:400}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border-bottom:1px solid #e5e7eb;padding:8px 4px;text-align:start;vertical-align:top}td{text-align:end;font-variant-numeric:tabular-nums}.void{color:#b91c1c;font-weight:700}@media print{body{margin:0}}</style>
<h1>إشعار دائن<small>Credit note</small></h1><p>${esc(m.shop)}${vat ? `<small>الرقم الضريبي · VAT no. <bdi>${esc(vat)}</bdi></small>` : ''}</p>${m.undone_at ? '<p class="void">أُلغي هذا الإشعار · Cancelled</p>' : ''}
<table>${line('رقم الإشعار', 'Number', m.number)}${line('التاريخ', 'Date', String(m.treated_on).slice(0, 10))}${line('الفاتورة الأصلية', 'Original invoice', `${m.original} — ${String(m.ordered_at ?? '').slice(0, 10)}`)}${line('العميل', 'Customer', m.customer ?? '—')}${line('السبب', 'Reason', m.reason)}
${line('القيمة قبل التعديل', 'Value before', amount3(before))}${line('التخفيض دون ضريبة', 'Reduction without tax', amount3(num(m.amount) - num(m.tax)))}${line('ضريبة القيمة المضافة', 'VAT', amount3(num(m.tax)))}${line('مجموع التخفيض', 'Total reduction', amount3(num(m.amount)))}${line('القيمة بعد التعديل', 'Value after', amount3(before - num(m.amount)))}${num(m.original_tax) > 0 && num(m.tax) <= 0 ? line('الضريبة', 'VAT', 'لا يعدّل هذا الإشعار ضريبة الفاتورة الأصلية · Does not adjust VAT') : ''}${m.items ? line('القطع التي عادت', 'Returned pieces', (typeof m.items === 'string' ? JSON.parse(m.items) : m.items).map((p: any) => `${p.name} × ${p.quantity}${p.sound ? '' : ' (تالفة · damaged)'}`).join('، ')) : ''}${line('استرجاع Paymob', 'Paymob refund', m.provider_refund_id)}</table></html>`
  return { raw: html, type: 'text/html; charset=UTF-8' } as unknown as Reply // بابُ `behind` يردّ النصَّ كما هو
}
