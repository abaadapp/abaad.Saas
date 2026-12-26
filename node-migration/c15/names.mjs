// C15 — أسماءُ ملفّات PDF على الخادمين الحيّين: رقمُ مستندٍ عربيٌّ أو فيه علامةٌ لا تصلح في ترويسة، وفترةُ تقريرٍ بغير اللاتينيّة، ورابطٌ رقمُ الطلب فيه عربيّ.
// يُقارَن بايتًا ببايت: الحالة وContent-Disposition وContent-Type، ونصُّ الرفض. الأرقامُ تُكتب ثمّ تُعاد كما كانت.   node c15/names.mjs
import { L, N, q, db, jarOf, fetchPage, hostUnify } from '../auto/lib.mjs'
const NAMES = ['طلب-٥', 'فاتورة رقم ١٢٣', 'ملفّ/سرّي\\٢', 'a"b;c=d', 'Ünï çødé', '%41-%D8', '🌹-7', '-.-', "o'neil, 5", 'Ａ１']
const last = async (t, w) => (await q(`select id, number from ${t} where ${w} order by id desc limit 1`))[0]
const T = [
  ['quotations', 'business_id = 1', (r) => `/admin/quotations/${r.id}/pdf`], ['customer_invoices', "business_id = 1 and status = 'صادرة'", (r) => `/admin/customer-invoices/${r.id}/pdf`], ['delivery_notes', 'business_id = 1', (r) => `/admin/delivery-notes/${r.id}/pdf`],
  ['customer_payments', 'business_id = 1', (r) => `/admin/customer-payments/${r.id}/pdf`], ['purchase_orders', 'business_id = 1', (r) => `/admin/purchases/${r.id}/pdf`], ['goods_receipt_notes', 'business_id = 1', (r) => `/admin/inventory/receipts/${r.id}/pdf`],
  ['platform_documents', 'true', (r) => `/super-admin/documents/${r.id}/pdf`, 'super'], ['orders', 'business_id = 1', (r, n) => `/admin/orders/${encodeURIComponent(n)}/pdf`], ['orders', 'business_id = 1', (r, n) => `/admin/orders/${encodeURIComponent(n)}/receipt`],
  ['invoices', 'true', (r, n) => `/super-admin/invoices/${encodeURIComponent(n)}/pdf`, 'super'], ['signup_request_documents', 'true', (r) => `/super-admin/signup-requests/${r.rq}/documents/${r.id}/pdf`, 'super'],
]
let ok = 0, bad = 0, files = 0, slash = 0
const pair = async (who, path, tag) => {
  const [l, n] = await Promise.all([L, N].map(async (b) => { const r = await fetchPage(b, await jarOf(who, b), path); return { s: r.status, d: r.headers['content-disposition'] ?? null, c: r.headers['content-type'] ?? null, t: r.status >= 400 ? hostUnify(r.text) : '' } }))
  if (JSON.stringify(l) === JSON.stringify(n)) { ok++; if (l.d) files++ } else if (/%2F/i.test(path) && l.s === 404) slash++ // الموجّهُ المشترك: Laravel يفكّ ‎%2F‎ قبل المطابقة فلا يجد مسارًا، وAdonis يطابق ثمّ يفكّ. ولا رقمَ في النظام فيه شرطةٌ مائلة
  else { bad++; console.log(`✗ ${tag}: L ${l.s} ${l.d} ${l.c} ≠ N ${n.s} ${n.d} ${n.c} ${l.t.slice(0, 80)} ${n.t.slice(0, 160)}`) }
}
for (const [t, w, url, who = 'admin_a'] of T) {
  const r = await last(t, w); if (!r) { console.log(`✗ ${t}: لا صفّ`); bad++; continue }
  if (t === 'signup_request_documents') r.rq = (await q(`select signup_request_id r from ${t} where id = $1`, [r.id]))[0].r
  try { for (const n of NAMES) { await q(`update ${t} set number = $2 where id = $1`, [r.id, n]); await pair(who, url(r, n), `${t} «${n}»`) } } finally { await q(`update ${t} set number = $2 where id = $1`, [r.id, r.number]) }
}
for (const k of ['orders', 'vat', 'activity']) for (const x of [{ range: 'شهر' }, { range: '٢٠٢٦' }, { month: '٢٠٢٦-١٠' }, { period: 'month', month: '٢٠٢٦-١٠' }, { period: 'year', year: '٢٠٢٦' }, { from: '٢٠٢٦-٠١-٠١', to: '٢٠٢٦-٠٢-٠١' }]) await pair('admin_a', `/admin/reports/${k}/export/pdf?` + new URLSearchParams({ expected_business_id: '1', ...x }), `${k} ${JSON.stringify(x)}`)
console.log(`C15-NAMES ${bad ? 'FAIL' : 'PASS'} متطابق=${ok} فرق=${bad} · منها ملفّاتٌ خرجت باسمها ${files} · شرطةٌ مرمّزةٌ في الرابط (الموجّه المشترك): ${slash}`); await db.end(); process.exit(bad || files < 40 ? 1 : 0)
