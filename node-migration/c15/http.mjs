// C15 — مساراتُ الورق على الخادمين الحيّين: كلُّ مسار × أدوار × لغتين × HTML/XHR، ومتجرٌ آخر، ومعرّفٌ مفقود، ورابطٌ قديم الجلسة.
// يُقارَن: الحالة، التحويل، نوعُ المحتوى واسمُ الملفّ والتخزين، ونصُّ الرفض، وعددُ الصفحات ومقاسُها، وما كُتب (activity_logs، document_links، ختم المتجر).
//   node c15/http.mjs [--only re]
import { L, N, q, db, jarOf, dropJar, hostUnify } from '../auto/lib.mjs'
import { rmSync } from 'node:fs'
import { fetchPage, headerDiff, keep, skeleton } from './headers.mjs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1] }, ONLY = new RegExp(arg('only', ''))
const one = async (s, d = 1) => Object.values((await q(s))[0] ?? { x: d })[0], num = await one("select number from orders where number = 'C15-0001'"), I = (t, w = '') => one(`select id from ${t} where business_id = 1 ${w} order by id desc limit 1`)
const R = [
  ['reports/pdf', {}], ['finance/pdf', { range: 'month' }], ['orders/export-pdf', { range: 'month' }], ['products/export-pdf', {}], ['inventory/export-pdf', {}], ['expenses/export-pdf', {}], [`orders/${num}/pdf`], [`orders/${num}/receipt`], [`orders/${num}/tax-invoice`], [`orders/${num}/delivery-note`], [`orders/C15-0006/delivery-note/thermal`],
  [`customers/${await I('customers')}/statement`], [`customer-invoices/${await I('customer_invoices')}/pdf`], [`finance/receivables/${await I('customers')}/statement/pdf`], [`customer-invoices/credit-notes/${await I('customer_credit_notes')}/pdf`], [`customer-invoices/debit-notes/${await I('customer_debit_notes')}/pdf`], [`customer-payments/${await I('customer_payments')}/pdf`],
  [`inventory/receipts/${await I('goods_receipt_notes')}/pdf`], [`purchases/${await I('purchase_orders')}/pdf`], [`purchases/invoices/${await I('supplier_invoices')}/pdf`], [`preparation/${num}/receipt`], [`preparation/${num}/sheet`], [`preparation/${num}/delivery-note`], ['preparation/C15-0006/delivery-note/thermal'], [`preparation/customer-invoices/${await one('select max(id) from customer_invoice_preparations')}/sheet`], [`preparation/customer-invoices/${await one('select max(id) from customer_invoice_preparations')}/internal/pdf`], [`preparation/customer-invoices/${await one('select max(id) from customer_invoice_preparations')}/delivery-note/thermal`],
  [`quotations/${await I('quotations')}/pdf`], [`delivery-notes/${await I('delivery_notes')}/pdf`], ['customer-invoices/sales/export-pdf', { range: 'month' }], ['customers/export/pdf'], ['products/export/pdf'], ['suppliers/export/pdf'], ...['vat', 'branches', 'transfers', 'orders', 'activity', 'nope'].map((k) => [`reports/${k}/export/pdf`, { range: 'month' }]),
].filter(([p]) => ONLY.test(p)).map(([p, x = {}]) => [p, x])
// المنصّة: مديرُها ومبيعاتُها وتاجرٌ وزائر. والعامّ: رمزٌ معروفٌ يُكتب في الصفّ أثناء الاختبار ثمّ يُعاد ما كان
const doc1 = (await q('select id, signup_request_id r from signup_request_documents order by id limit 1'))[0], lead = (await q('select d.id, r.crm_lead_id l from signup_request_documents d join signup_requests r on r.id = d.signup_request_id where r.crm_lead_id is not null limit 1'))[0]
const PLAT = ['reports/pdf', 'businesses/export-pdf', 'businesses/export-pdf?q=' + encodeURIComponent('متجر'), 'subscriptions/invoices/pdf', 'service-terms/book', `invoices/${await one('select number from invoices order by id desc limit 1')}/pdf`, 'invoices/NOPE/pdf', `documents/${await one('select max(id) from platform_documents')}/pdf`, `documents/${await one('select min(id) from platform_documents')}/pdf`, 'documents/999999/pdf', `documents/templates/${await one('select min(id) from platform_document_templates')}/preview.pdf`, `businesses/${await one('select max(business_id) from invoices where signup_document_id is not null')}/final-invoice`, 'businesses/1/final-invoice', `businesses/${await one('select max(business_id) from invoices where signup_document_id is not null')}/subscription-file`, ...(await q('select id, business_id b from invoices where signup_document_id is not null order by id desc limit 1')).flatMap(({ id, b }) => ['addenda=0', `invoice=${id}`, 'invoice=999999', 'invoice=abc'].flatMap((x) => [`businesses/${b}/subscription-file?${x}`, `businesses/${b}/final-invoice?${x}`])), 'service-terms/book?format=docx', 'businesses/1/subscription-file', `signup-requests/${doc1.r}/documents/${doc1.id}/pdf`, `signup-requests/${doc1.r}/documents/${doc1.id}/pdf?download=1`, `signup-requests/${doc1.r}/documents/99999/pdf`, ...(lead ? [`crm/leads/${lead.l}/signup-documents/${lead.id}/pdf`, `crm/leads/999999/signup-documents/${lead.id}/pdf`] : [])].map((p) => '/super-admin/' + p).filter((p) => ONLY.test(p))
const T48 = 'c5'.repeat(24), T32 = 'c5'.repeat(16)
const PUB = [`/pi/${T48}/pdf`, `/pi/${'x'.repeat(48)}/pdf`, `/q/${T48}/pdf`, `/q/${'x'.repeat(48)}/pdf`, '/q/short/pdf', `/sign/${T32}/pdf`, `/sign/${'x'.repeat(32)}/pdf`].filter((p) => ONLY.test(p))
const ACTORS = ['guest', 'super', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'cashier_a', 'delivery_a', 'manual_a', 'bound_a', 'admin_b', 'suspended_a'].filter(() => R.length), bidOf = (k) => (k === 'admin_b' ? 2 : 1)
const pages = (b) => (b.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length, box = (b) => ((m) => (m ? [m[3] - m[1], m[4] - m[2]].map((x) => Math.round((x * 25.4) / 72)).join('×') : 'بلا'))(/\/MediaBox\s*\[\s*([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)/.exec(b))
let shown = 0, locale_ = 'ar'
const unesc = (s) => s.replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
const mark = async () => ({ a: Number(await one('select coalesce(max(id),0) from activity_logs')), d: Number(await one('select coalesce(max(id),0) from document_links')), p: (await q('select id from platform_attachments')).map((r) => Number(r.id)) })
const wrote = async (m) => JSON.stringify([(await q('select business_id, user_id, user_name, impersonator_id, action, subject_type, subject_id, description, icon, color, ip from activity_logs where id > $1 order by id', [m.a])), (await q('select business_id, linkable_type, linkable_id, length(token) n from document_links where id > $1 order by id', [m.d])), (await q('select business_id, kind, ref, name, mime, note, uploaded_by, uploaded_by_name from platform_attachments where id <> all($1) order by id', [m.p]))])
let pass = 0, fail = 0, debt = 0, edge = 0; const fails = [], per = {}
/** مجموعةُ طلباتٍ على رابطٍ واحد: كلُّ نظامٍ على حدة — أوّلُها وحده (هو من يُنشئ رمزَ الرابط)، ثمّ الباقي ستّةً ستّة؛ وما كُتب يُقارن مجموعةً واحدة */
let queue = []
// نسخةُ البناء لها رقمُ واجهتها (بصمةُ manifest) لا ‎1‎ التطوير الذي ترسله المكتبةُ المشتركة؛ وما خالفه 409 كما في Laravel
const VER = process.env.C15_NODE_VERSION, built = (base, o) => (VER && base === N && o.xhr ? { ...o, xhr: false, headers: { ...o.headers, Accept: 'text/html, application/xhtml+xml', 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': VER } } : o)
const pair = async (who, path, o = {}) => void queue.push([who, path, o])
async function flush() {
  const g = queue; queue = []; if (!g.length) return
  const lead = g.findIndex(([w, p]) => w === (p.startsWith('/super-admin') ? 'super' : 'admin_a')); if (lead > 0) g.unshift(...g.splice(lead, 1))
  const jars = await Promise.all(g.map(([w]) => (w === 'guest' ? null : jarOf(w)))), got = [], w = [], st = []
  for (const base of [L, N]) {
    await q('delete from document_links'); await q("delete from cache where key like '%live-stamp:%'")
    const m = await mark(), out = Array(g.length), go = async (i) => (out[i] = await fetchPage(base, jars[i], g[i][1], built(base, g[i][2]))); let k = 1
    // المستندُ العامّ محدودٌ بالعدد، وتقريرُ النشاط يطول بما يكتبه غيرُه: كلاهما متتابع
    await go(0); await Promise.all(Array.from({ length: g.some(([, p]) => /^\/(pi|q|sign)\/|reports\/activity/.test(p)) ? 1 : 6 }, async () => { while (k < g.length) await go(k++) }))
    got.push(out); await new Promise((z) => setTimeout(z, 60)) // الختمُ يُكتب بعد الردّ
    w.push(JSON.stringify(JSON.parse(await wrote(m)).map((t) => t.map((r) => JSON.stringify(r)).sort()))); st.push(JSON.stringify((await q("select replace(key, 'laravel-cache-', '') k from cache where key like '%live-stamp:%' order by 1")).map((x) => x.k.replace(/^.*live-stamp:/, ''))))
    await q('delete from activity_logs where id > $1', [m.a]); await q('delete from platform_attachments where id <> all($1)', [m.p]) // فيبدأ النظامُ الثاني من حيث بدأ الأوّل
  }
  g.forEach((x, i) => compare(x, got[0][i], got[1][i]))
  const d = []; if (w[0] !== w[1]) d.push(`كُتب L ${w[0].slice(0, 500)} ≠ N ${w[1].slice(0, 500)}`); if (st[0] !== st[1]) d.push(`ختم L ${st[0]} ≠ N ${st[1]}`)
  count(g[0][1], `ما كُتب في ${g.length} طلب: ${g[0][1]}`, d)
}
const count = (path, name, d) => {
  const k = path.replace(/^\/(admin|super-admin)\//, '').replace(/\?.*/, '').replace(/\/(\d+|C15-\d+)(?=\/|$)/g, '/{id}'); (per[k] ??= [0, 0])[d.length ? 1 : 0]++
  if (d.length) { fail++; if (fails.length < Number(process.env.C15_SHOW ?? 40)) fails.push(`✗ ${name}: ${d.join(' | ').slice(0, 900)}`) } else pass++
}
function compare([who, path, o], l, n) {
  const name = `${who} ${path}${o.xhr ? ' (xhr)' : ''}${o.tag ?? ''}`, d = []
  if (o.want && l.status !== o.want) d.push(`المنتظَر ${o.want} وخرج ${l.status}`)
  if (l.status !== n.status) d.push(`الحالة ${l.status} ≠ ${n.status} ${n.text.slice(0, 200)}`)
  else if (l.location !== n.location && hostUnify(l.location ?? '') !== hostUnify(n.location ?? '')) d.push(`التحويل ${l.location} ≠ ${n.location}`)
  else if (l.ctype === 'application/pdf' || n.ctype === 'application/pdf') {
    for (const h of ['content-type', 'content-disposition', 'cache-control']) if ((l.headers[h] ?? null) !== (n.headers[h] ?? null)) d.push(`${h}: ${l.headers[h]} ≠ ${n.headers[h]}`)
    const [ls, ns] = [skeleton(l), skeleton(n)]; if (!pages(ls) || !pages(ns)) d.push('ملفٌّ لا تُقرأ صفحاتُه')
    if (pages(ls) !== pages(ns)) { edge++; keep(`${locale_}-${name}`, l.bin, n.bin) } // مقبولٌ بقاعدة المالك وحدها: rule.py --edge يفحص الملفّين
    if (box(ls).split('×')[0] !== box(ns).split('×')[0]) d.push(`مقاس ${box(ls)} ≠ ${box(ns)}`)
  } else if (l.status >= 400 && !l.json && !n.json) { shown++; const [a, b] = [hostUnify(l.text), hostUnify(n.text)]; if (a !== b) { let i = 0; while (a[i] === b[i]) i++; d.push(`صفحةُ ${l.status} (${a.length}/${b.length}) @${i}: ${JSON.stringify(a.slice(Math.max(0, i - 40), i + 80))} ≠ ${JSON.stringify(b.slice(Math.max(0, i - 40), i + 80))}`) } } else if (l.status >= 400) { const msg = n.json?.message ?? n.text.trim(); if (l.json ? l.json.message !== n.json?.message : l.status === 409 || l.status === 422 ? hostUnify(l.text) !== hostUnify(n.text) : !(unesc(l.text).includes(msg) || (l.status === 404 && msg === 'Not Found'))) { if (l.status === 403 && /صلاحية/.test(msg)) debt++; else d.push(`رسالة «${msg.slice(0, 160)}»`) } }
  // عنوانٌ لا مسارَ له يردّه معالجُ الأخطاء العامّ لا مسارٌ من مساراتي (ينقصه cache-control، وجده C9)
  if (l.status === n.status && !(l.status === 404 && !l.all['x-content-type-options'] && !n.all['x-content-type-options'])) for (const h of headerDiff(l.all, n.all)) { if (h.startsWith('x-ratelimit-remaining: ') && !/undefined/.test(h)) continue // عدّادٌ واحد في القاعدة يزيده الخادمان معًا؛ وقيمتُه يقارنها portal.mjs
    const k = h.split(':')[0]; heads[k] = (heads[k] ?? 0) + 1; d.push(h) }
  count(path, name, d)
}
const heads = {}, undo = []
const orig = await q("select email, locale from users where email like '%@poc.test'")
rmSync(`${import.meta.dirname}/../results/c15/edge`, { recursive: true, force: true }); const first = await mark()
try {
  for (const u of [...ACTORS, 'super', 'psales', 'admin_a']) if (u !== 'guest') { dropJar(u); await jarOf(u) }
  for (const locale of ['ar', 'en']) {
    locale_ = locale
    await q("update users set locale = $1 where email like '%@poc.test'", [locale])
    for (const [p, x] of R) {
      const url = (who, extra = {}) => `/admin/${p}?` + new URLSearchParams({ expected_business_id: String(bidOf(who)), ...x, ...extra })
      for (const who of locale === 'ar' ? ACTORS : ['admin_a', 'sales_a', 'admin_b']) await pair(who, url(who))
      if (locale === 'ar') { await pair('admin_a', url('admin_a'), { xhr: true }); await pair('admin_a', `/admin/${p}`, { tag: ' بلا رقم المتجر' }); await pair('admin_a', url('admin_a', { expected_business_id: '2' }), { tag: ' رقمٌ قديم' }); await pair('admin_a', url('admin_a'), { headers: { Accept: 'application/json' }, tag: ' json' }); if (/\/(\d+|C15-\d+)/.test(p)) await pair('admin_a', url('admin_a').replace(/\/(\d+|C15-\d+)(?=\/|\?)/, '/999999'), { tag: ' مفقود' }), await pair('admin_a', url('admin_a').replace(/\/(\d+|C15-\d+)(?=\/|\?)/, '/999999'), { tag: ' مفقود json', headers: { Accept: 'application/json' } }) }
      await flush()
    }
  }
  await q("update users set locale = 'ar' where email like '%@poc.test'")
  // متجرٌ فعّل Paymob: روابطُه المدفوعة تدخل بين الطلبات في الملفّ. البذورُ تطفئها، فلا يراها ما سبق
  const gw = (await q("select id, active from payment_gateways where business_id = 1 and provider = 'paymob'"))[0]
  if (R.length && gw) try {
    await q('update payment_gateways set active = true where id = $1', [gw.id])
    for (const locale of ['ar', 'en']) { locale_ = locale; await q("update users set locale = $1 where email like '%@poc.test'", [locale]); for (const who of ['admin_a', 'manager_a', 'accountant_a', 'sales_a']) for (const p of ['orders/export-pdf', 'reports/orders/export/pdf', 'reports/pdf']) for (const range of ['month', 'year', 'all']) await pair(who, `/admin/${p}?` + new URLSearchParams({ expected_business_id: '1', range }), { tag: ' Paymob' }); await flush() }
  } finally { await q('update payment_gateways set active = $2 where id = $1', [gw.id, gw.active]); await q("update users set locale = 'ar' where email like '%@poc.test'"); locale_ = 'ar' }
  // فوق 3000 صفٍّ لا يُرسم الملفّ: صفحةُ الرفض 422 نفسُها (كانت 500 في Node)
  if (R.some(([p]) => p === 'reports/activity/export/pdf')) try {
    await q("insert into activity_logs (business_id, action, description, created_at, updated_at) select 1, 'x', 'c15-many', now(), now() from generate_series(1, 3100)")
    for (const locale of ['ar', 'en']) { locale_ = locale; await q("update users set locale = $1 where email like '%@poc.test'", [locale]); for (const o of [{}, { headers: { Accept: 'application/json' } }]) await pair('admin_a', '/admin/reports/activity/export/pdf?expected_business_id=1&range=month', { ...o, tag: ' فوق السقف', want: 422 }); await flush() }
  } finally { await q("delete from activity_logs where description = 'c15-many'"); await q("update users set locale = 'ar' where email like '%@poc.test'"); locale_ = 'ar' }
  for (const p of PLAT) { for (const who of ['guest', 'super', 'psales', 'admin_a']) await pair(who, p); await pair('super', p, { headers: { Accept: 'application/json' }, tag: ' json' }); await flush() }
  if (PUB.length) {
    await import('./ts.mjs'); const { encryptLaravelCookie } = await import('../server/app/t4/laravel_cookie.ts'), { appKey } = await import('../server/app/t4/env.ts'), H = (t) => `encode(sha256('${t}'::bytea), 'hex')`
    // ما يُغيَّر من الصفوف الثلاثة يُعاد كما كان، فلا يُورَّث لفحصٍ بعده
    for (const [t, cols] of [['invoices', 'share_token_hash, share_token_enc, share_expires_at, share_revoked_at, status'], ['signup_request_documents', 'token_hash, token_expires_at, token_revoked_at'], ['platform_documents', 'token, token_hash, copy_key_hash']]) for (const r of await q(`select id, ${cols} from ${t} order by id desc limit 1`).then(async (x) => (t === 'signup_request_documents' ? q(`select id, ${cols} from ${t} where id = ${doc1.id}`) : x))) undo.push([`update ${t} set (${cols}) = (select ${cols} from jsonb_populate_record(null::${t}, $1::jsonb)) where id = $2`, [JSON.stringify(r), r.id]])
    await q(`update invoices set share_token_hash = ${H(T48)}, share_token_enc = 'x', share_expires_at = now() + interval '9 days', share_revoked_at = null, status = 'مدفوعة' where id = (select max(id) from invoices)`)
    await q('delete from platform_attachments where ref = (select number from invoices order by id desc limit 1)') // أوّلُ تنزيلٍ يحفظ نسختَها، فيُقارن حفظُها
    await q(`update signup_request_documents set token_hash = ${H(T48)}, token_expires_at = now() + interval '9 days', token_revoked_at = null where id = ${doc1.id}`)
    await q(`update platform_documents set token = '${T32}', token_hash = ${H(T32)}, copy_key_hash = ${H('copy-key')} where id = (select max(id) from platform_documents)`)
    const ck = (v) => ({ Cookie: 'abaad_signed_copy=' + encryptLaravelCookie('abaad_signed_copy', v, appKey) })
    for (const p of PUB) { const want = p.includes('c5c5') && !p.startsWith('/sign') ? 200 : undefined; await pair('guest', p, { want }); await pair('admin_a', p, { want }); if (p.startsWith('/sign')) for (const v of ['copy-key', 'other']) await pair('guest', p, { headers: ck(v), tag: ' كوكي ' + v }); await flush() }
    for (let i = 0; i < 3 && PUB.some((p) => p.startsWith('/sign')); i++) { await q("update cache set value = 'i:30;' where key like '%sign-paper%' and key not like '%:timer'"); await pair('guest', `/sign/${T32}/pdf`, { tag: ' بلغ الحدّ' }); await pair('guest', `/sign/${T32}/pdf`, { headers: { Accept: 'application/json' }, tag: ' بلغ الحدّ json' }); await flush() }
    await q("delete from cache where key like '%sign-paper%' or key like '%signup-quote%' or key like '%platform-invoice%'")
  }
} finally {
  for (const [s, a] of undo) await q(s, a)
  await q('delete from activity_logs where id > $1', [first.a]); await q('delete from platform_attachments where id <> all($1)', [first.p])
  for (const u of orig) await q('update users set locale = $2 where email = $1', [u.email, u.locale]) }
console.log(fails.join('\n')); const bad = Object.entries(per).filter(([, [, f]]) => f); console.log(`مساراتٌ بلا فرق: ${Object.keys(per).length - bad.length}/${Object.keys(per).length}${bad.length ? ' · فيها فرق: ' + bad.map(([k, [p, f]]) => `${k} ${f}/${p + f}`).join('، ') : ''}`)
if (!process.argv.includes('--only') && shown < 100) { fail++; console.log(`✗ صفحاتُ الرفض المقارَنة ${shown} فقط`) }
if (Object.keys(heads).length) console.log('ترويساتٌ اختلفت: ' + JSON.stringify(heads))
console.log(`C15-HTTP pass=${pass} fail=${fail} · صفحاتُ رفضٍ متطابقةٌ كاملةً: ${shown} · اختلف عددُ صفحاتها فتُركت لـrule.py: ${edge} (دَينٌ مشترك: ${debt} رسالة 403 بالعربيّة في الواجهة الإنجليزيّة)`); await db.end(); process.exit(fail ? 1 : 0)
