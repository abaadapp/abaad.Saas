// C15 — مساراتُ الورق على الخادمين الحيّين: كلُّ مسار × أدوار × لغتين × HTML/XHR، ومتجرٌ آخر، ومعرّفٌ مفقود، ورابطٌ قديم الجلسة.
// يُقارَن: الحالة، التحويل، نوعُ المحتوى واسمُ الملفّ والتخزين، ونصُّ الرفض، وعددُ الصفحات ومقاسُها، وما كُتب (activity_logs، document_links، ختم المتجر).
//   node c15/http.mjs [--only re]
import { L, N, q, db, jarOf, dropJar, fetchPage, hostUnify } from '../auto/lib.mjs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }, ONLY = new RegExp(arg('only', ''))
const one = async (s, d = 1) => Object.values((await q(s))[0] ?? { x: d })[0], num = await one("select number from orders where number = 'C15-0001'"), I = (t, w = '') => one(`select id from ${t} where business_id = 1 ${w} order by id desc limit 1`)
const R = [
  ['reports/pdf', {}], ['finance/pdf', { range: 'month' }], ['orders/export-pdf', { range: 'month' }], ['products/export-pdf', {}], ['inventory/export-pdf', {}], ['expenses/export-pdf', {}], [`orders/${num}/pdf`], [`orders/${num}/receipt`], [`orders/${num}/tax-invoice`], [`orders/${num}/delivery-note`], [`orders/C15-0006/delivery-note/thermal`],
  [`customers/${await I('customers')}/statement`], [`customer-invoices/${await I('customer_invoices')}/pdf`], [`finance/receivables/${await I('customers')}/statement/pdf`], [`customer-invoices/credit-notes/${await I('customer_credit_notes')}/pdf`], [`customer-invoices/debit-notes/${await I('customer_debit_notes')}/pdf`], [`customer-payments/${await I('customer_payments')}/pdf`],
  [`inventory/receipts/${await I('goods_receipt_notes')}/pdf`], [`purchases/${await I('purchase_orders')}/pdf`], [`purchases/invoices/${await I('supplier_invoices')}/pdf`], [`preparation/${num}/receipt`], [`preparation/${num}/sheet`], [`preparation/${num}/delivery-note`], ['preparation/C15-0006/delivery-note/thermal'], [`preparation/customer-invoices/${await one('select max(id) from customer_invoice_preparations')}/sheet`], [`preparation/customer-invoices/${await one('select max(id) from customer_invoice_preparations')}/internal/pdf`], [`preparation/customer-invoices/${await one('select max(id) from customer_invoice_preparations')}/delivery-note/thermal`],
  [`quotations/${await I('quotations')}/pdf`], [`delivery-notes/${await I('delivery_notes')}/pdf`], ['customer-invoices/sales/export-pdf', { range: 'month' }], ['customers/export/pdf'], ['products/export/pdf'], ['suppliers/export/pdf'], ...['vat', 'branches', 'transfers', 'orders', 'activity', 'nope'].map((k) => [`reports/${k}/export/pdf`, { range: 'month' }]),
].filter(([p]) => ONLY.test(p)).map(([p, x = {}]) => [p, x])
const ACTORS = ['guest', 'super', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'cashier_a', 'delivery_a', 'manual_a', 'bound_a', 'admin_b', 'suspended_a'], bidOf = (k) => (k === 'admin_b' ? 2 : 1)
const pages = (b) => (b.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length, box = (b) => ((m) => (m ? [m[3] - m[1], m[4] - m[2]].map((x) => Math.round((x * 25.4) / 72)).join('×') : 'بلا'))(/\/MediaBox\s*\[\s*([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)/.exec(b))
const unesc = (s) => s.replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
const mark = async () => ({ a: Number(await one('select coalesce(max(id),0) from activity_logs')), d: Number(await one('select coalesce(max(id),0) from document_links')) })
const wrote = async (m) => JSON.stringify([(await q('select business_id, user_id, user_name, impersonator_id, action, subject_type, subject_id, description, icon, color, ip from activity_logs where id > $1 order by id', [m.a])), (await q('select business_id, linkable_type, linkable_id, length(token) n from document_links where id > $1 order by id', [m.d]))])
let pass = 0, fail = 0, debt = 0; const fails = [], per = {}
async function pair(who, path, o = {}) {
  const jar = who === 'guest' ? null : await jarOf(who), got = []
  for (const base of [L, N]) { // بالتتابع: ما يكتبه كلٌّ منهما يُنسب إليه
    await q('delete from document_links')
    await q("delete from cache where key like '%live-stamp:%'"); const m = await mark(), r = await fetchPage(base, jar, path, o)
    let w = await wrote(m), st; for (let i = 0; i < 8; i++) { st = JSON.stringify((await q("select replace(key, 'laravel-cache-', '') k from cache where key like '%live-stamp:%' order by 1")).map((x) => x.k.replace(/^.*live-stamp:/, ''))); if (base === L || st !== '[]' || JSON.parse(w)[0].length === 0) break; await new Promise((z) => setTimeout(z, 25)) }
    got.push({ ...r, w, st })
  }
  const [l, n] = got, name = `${who} ${path}${o.xhr ? ' (xhr)' : ''}${o.tag ?? ''}`, d = []
  if (l.status !== n.status) d.push(`الحالة ${l.status} ≠ ${n.status} ${n.text.slice(0, 200)}`)
  else if (l.location !== n.location && hostUnify(l.location ?? '') !== hostUnify(n.location ?? '')) d.push(`التحويل ${l.location} ≠ ${n.location}`)
  else if (l.ctype === 'application/pdf' || n.ctype === 'application/pdf') {
    for (const h of ['content-type', 'content-disposition', 'cache-control']) if ((l.headers[h] ?? null) !== (n.headers[h] ?? null)) d.push(`${h}: ${l.headers[h]} ≠ ${n.headers[h]}`)
    if (pages(l.text) !== pages(n.text)) d.push(`صفحات ${pages(l.text)} ≠ ${pages(n.text)}`)
    if (box(l.text).split('×')[0] !== box(n.text).split('×')[0]) d.push(`مقاس ${box(l.text)} ≠ ${box(n.text)}`)
  } else if (l.status >= 400) { const msg = n.json?.message ?? n.text.trim(); if (l.json ? l.json.message !== n.json?.message : l.status === 409 || l.status === 422 ? hostUnify(l.text) !== hostUnify(n.text) : !(unesc(l.text).includes(msg) || (l.status === 404 && msg === 'Not Found'))) { if (l.status === 403 && /صلاحية/.test(msg)) debt++; else d.push(`رسالة «${msg.slice(0, 160)}»`) } }
  if (l.w !== n.w) d.push(`كُتب L ${l.w.slice(0, 400)} ≠ N ${n.w.slice(0, 400)}`)
  if (l.st !== n.st) d.push(`ختم L ${l.st} ≠ N ${n.st}`)
  const k = path.replace(/^\/admin\//, '').replace(/\?.*/, '').replace(/\/(\d+|C15-\d+)(?=\/|$)/g, '/{id}'); (per[k] ??= [0, 0])[d.length ? 1 : 0]++
  if (d.length) { fail++; if (fails.length < 40) fails.push(`✗ ${name}: ${d.join(' | ').slice(0, 900)}`) } else pass++
}
const orig = await q("select email, locale from users where email like '%@poc.test'")
try {
  for (const u of ACTORS) if (u !== 'guest') { dropJar(u); await jarOf(u) }
  for (const locale of ['ar', 'en']) {
    await q("update users set locale = $1 where email like '%@poc.test'", [locale])
    for (const [p, x] of R) {
      const url = (who, extra = {}) => `/admin/${p}?` + new URLSearchParams({ expected_business_id: String(bidOf(who)), ...x, ...extra })
      for (const who of locale === 'ar' ? ACTORS : ['admin_a', 'sales_a', 'admin_b']) await pair(who, url(who))
      if (locale === 'ar') { await pair('admin_a', url('admin_a'), { xhr: true }); await pair('admin_a', `/admin/${p}`, { tag: ' بلا رقم المتجر' }); await pair('admin_a', url('admin_a', { expected_business_id: '2' }), { tag: ' رقمٌ قديم' }); await pair('admin_a', url('admin_a'), { headers: { Accept: 'application/json' }, tag: ' json' }); if (/\/(\d+|C15-\d+)/.test(p)) await pair('admin_a', url('admin_a').replace(/\/(\d+|C15-\d+)(?=\/|\?)/, '/999999'), { tag: ' مفقود' }) }
    }
  }
} finally { for (const u of orig) await q('update users set locale = $2 where email = $1', [u.email, u.locale]) }
console.log(fails.join('\n')); const bad = Object.entries(per).filter(([, [, f]]) => f); console.log(`مساراتٌ بلا فرق: ${Object.keys(per).length - bad.length}/${Object.keys(per).length}${bad.length ? ' · فيها فرق: ' + bad.map(([k, [p, f]]) => `${k} ${f}/${p + f}`).join('، ') : ''}`)
console.log(`C15-HTTP pass=${pass} fail=${fail} (دَينٌ مشترك: ${debt} رسالة 403 بالعربيّة في الواجهة الإنجليزيّة)`); await db.end(); process.exit(fail ? 1 : 0)
