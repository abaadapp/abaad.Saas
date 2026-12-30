/** ضريبةُ المرتجعات: ما ينتظر المراجعة، وقرارُه، وورقةُ المستند المعدِّل. من يملك «إقفال الدفاتر» وحدَه يقرّر */
import { num, type Row } from '../console/ctx.js'
import { Abort, type Reply } from '../settings/http.js'
import { amount3, round3 } from '../t3/money.js'
import { id, toast, type F } from './core.js'
import { decide, reviews, switched } from './support/vat_returns.js'

const SHOWN = 200, DECIDE = 'books.close'
const day = (v: unknown) => (v === null || v === undefined ? null : String(v).slice(0, 10))
/** من أُطفئ مفتاحُه بعد حالاتٍ كُتبت يبقى يقرؤها ويقرّر فيها: المالُ في 1255 لا يُترك بلا باب */
async function open(f: F): Promise<void> {
  if (switched(f.bid) && (await reviews(f.x, f.bid))) return
  if (!(await f.x.one("select 1 from information_schema.tables where table_schema = current_schema() and table_name = 'vat_returns'")) || !(await f.x.one('select 1 from vat_returns where business_id = $1 limit 1', [f.bid]))) throw new Abort(404)
}
export async function page(f: F): Promise<Reply> {
  await open(f)
  const rows = await f.x.q(`select v.*, o.number as order_number, u.name as decider from vat_returns v left join orders o on o.id = v.order_id left join users u on u.id = v.decided_by where v.business_id = $1 and v.tax > 0 order by (v.state = 'held') desc, v.id desc limit ${SHOWN}`, [f.bid])
  const held = (await f.x.one("select count(*) as n, coalesce(sum(tax), 0) as tax from vat_returns where business_id = $1 and state = 'held'", [f.bid]))!
  return { page: 'Admin/Finance/VatReturns', props: { may: f.may(DECIDE), held: { count: num(held.n), tax: num(held.tax) }, rows: rows.map((r) => ({ id: Number(r.id), kind: r.kind, reference: r.reference, order: r.order_number, invoice_id: r.customer_invoice_id === null ? null : Number(r.customer_invoice_id), supplied_on: day(r.supplied_on), happened_on: day(r.happened_on), net: round3(num(r.net) + num(r.delivery)), tax: num(r.tax), why: r.why, state: r.state, number: r.number, decided_on: day(r.decided_on), decider: r.decider, note: r.decision_note })) } }
}
export async function settle(f: F): Promise<Reply> {
  await open(f)
  const data = await f.r.validateSet({ rules: { allow: ['required', 'boolean'], confirmed: ['required', 'accepted'], note: ['required', 'string', 'min:3', 'max:200'] } }), allow = [true, 1, '1', 'true'].includes(data.allow), at = Number(id(f))
  if (!(await f.x.one('select 1 from vat_returns where business_id = $1 and id = $2', [f.bid, at]))) throw new Abort(404)
  const r = await decide(f.x, f.bid, at, allow, data.note, f.uid)
  if (!r) return toast(f.t('بُتّ في هذه الضريبة من قبل'), 'info')
  await f.x.log('updated', `${allow ? 'خفّض ضريبة مرتجع بعد المراجعة' : 'أبقى ضريبة مرتجع على المتجر'}: ${r.reference} — ${amount3(num(r.tax))} — ${data.note}`, { subjectId: at, subjectType: 'vat_return' })
  return toast(allow ? f.t('خُفّضت الضريبة') : f.t('بقيت الضريبة وسُجّلت مصروفًا'))
}
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** المستندُ المعدِّل (المادّتان 155 و144): بياناتُ الفاتورة، والأصلُ محلُّ التعديل، وقيمةُ الضريبة المعدَّلة. ولا يصدر لما لم تُخفَّض ضريبتُه */
export async function paper(f: F): Promise<Reply> {
  await open(f)
  const m = await f.x.one(
    `select v.*, b.name as shop, b.address as shop_address, b.phone as shop_phone, coalesce(o.ordered_at::date, i.issued_at) as sold_on, coalesce(nullif(c.legal_name, ''), c.name, o.customer_name, i.customer_name) as customer, coalesce(nullif(c.billing_address, ''), c.address, o.delivery_address) as customer_address, c.tax_number,
        coalesce((select json_agg(json_build_object('name', d.name, 'quantity', d.quantity) order by d.id) from order_items d where d.order_id = o.id and v.kind = 'order'), (select json_agg(json_build_object('name', d.description, 'quantity', d.quantity::float8) order by d.id) from customer_invoice_items d where d.customer_invoice_id = i.id), '[]') as sold
       from vat_returns v join businesses b on b.id = v.business_id left join orders o on o.id = v.order_id left join customer_invoices i on i.id = v.customer_invoice_id left join customers c on c.id = coalesce(o.customer_id, i.customer_id)
      where v.business_id = $1 and v.id = $2 and v.number is not null`, [f.bid, Number(id(f))])
  if (!m) throw new Abort(404)
  const vat = await f.x.value("select value from settings where business_id = $1 and key = 'vat_number' limit 1", [f.bid]), net = num(m.net) + num(m.delivery)
  // النسبةُ تُقال حين تصدق على المبلغ كلِّه؛ وما جمع نسبًا لا تُخترع له نسبة
  const near = num(m.net) > 0 ? Math.round((num(m.tax) / num(m.net)) * 100) : 0, rate = near > 0 && Math.abs(round3((num(m.net) * near) / 100) - num(m.tax)) < 0.0025 ? String(near) : null
  const line = (ar: string, en: string, v: unknown) => `<tr><th>${ar}<small>${en}</small></th><td><bdi>${esc(v)}</bdi></td></tr>`, sold = (typeof m.sold === 'string' ? JSON.parse(m.sold) : m.sold) as Row[]
  const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${esc(m.number)}</title><style>body{font:14px/1.7 'IBM Plex Sans Arabic',Tajawal,sans-serif;max-width:720px;margin:32px auto;color:#111;padding:0 20px}h1{font-size:22px;margin:0}small{display:block;color:#6b7280;font-size:11px;font-weight:400}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border-bottom:1px solid #e5e7eb;padding:8px 4px;text-align:start;vertical-align:top}td{text-align:end;font-variant-numeric:tabular-nums}@media print{body{margin:0}}</style>
<h1>مستند معدل — إلغاء بيع<small>Adjustment document: cancelled sale</small></h1><p>${esc(m.shop)}<small>${esc([m.shop_address, m.shop_phone].filter(Boolean).join(' · '))}</small>${vat ? `<small>الرقم الضريبي · VAT no. <bdi>${esc(vat)}</bdi></small>` : ''}</p>
<table>${line('الرقم', 'Number', m.number)}${line('تاريخ الإصدار', 'Issue date', day(m.decided_on ?? m.happened_on))}${line('الفاتورة الأصلية', 'Original invoice', m.reference)}${line('تاريخ البيع', 'Supply date', day(m.sold_on) ?? '—')}${line('تاريخ الإلغاء', 'Cancelled on', day(m.happened_on))}
${line('العميل', 'Customer', m.customer ?? '—')}${line('عنوان العميل', 'Customer address', m.customer_address ?? '—')}${m.tax_number ? line('الرقم الضريبي للعميل', 'Customer VAT no.', m.tax_number) : ''}${line('الأصناف', 'Items', sold.map((p) => `${p.name} × ${p.quantity}`).join('، ') || '—')}
${line('القيمة الملغاة دون ضريبة', 'Cancelled value without VAT', amount3(net))}${rate ? line('نسبة الضريبة', 'VAT rate', `${rate}%`) : ''}${line('الضريبة المعدلة', 'VAT adjusted', amount3(num(m.tax)))}${line('المجموع', 'Total', amount3(net + num(m.tax)))}</table></html>`
  return { raw: html, type: 'text/html; charset=UTF-8' } as unknown as Reply // بابُ `behind` يردّ النصَّ كما هو
}
