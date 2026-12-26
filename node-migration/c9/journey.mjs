// C9 — رحلةُ الطلب المدفوع كاملةً في شجرةٍ مدموجة، على Laravel ثمّ على Node من لقطةٍ واحدة:
//   سلّةٌ تُسعَّر ← دفعٌ ببطاقة (Paymob على البديل) ← إشعاران موقَّعان معًا وثالثٌ بعدهما ← طلبٌ واحدٌ وقيداه وحركةُ مخزونه ← لوحةُ التجهيز والطلبات
//   ← صفحةُ «تمّ» وإيصالُ PDF ← دخولُ العميل بوّابتَه فيرى مشتراه وورقتَه.          node c9/journey.mjs [--show]
// يحتاج مسارات C6 (الإشعار) وC8 (التجهيز والبوّابة) وC15 (الورق) مركَّبةً مع C9.
import { createHmac } from 'node:crypto'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { differ, raw } from './front.mjs'
import { actor, calls, fetchPage, id, L, N as SLOT, q, state, stub, world } from './world.mjs'
/** روابطُ الجرس تحمل منفذَ من أجاب، والنسخةُ المبنيّة على منفذٍ ثالث */
const unport = (r) => (r.page ? { ...r, page: JSON.parse(JSON.stringify(r.page).replace(/http:\/\/127\.0\.0\.1:\d+/g, 'H')) } : r)
/** النسخةُ المبنيّة على منفذها (c9/build.mjs) */
const N = process.env.C9_NODE_BASE ?? SLOT
const HOST = 'ribbon.abaadapp.om', SECRET = 'hm_synthetic', PHONE = '91112277', SHOW = process.argv.includes('--show')
const FIELDS = ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success']
let failed = 0, n = 0
const say = (ok, name, x) => { n++; if (!ok) failed++; console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : '  ' + (typeof x === 'string' ? x : JSON.stringify(x))?.slice(0, 900)}`) }
/** متصفّحُ زبون: كعكاتُه بين الطلبات */
const browser = (base) => { const jar = {}; return async (path, { method = 'GET', body, headers = {}, host = HOST } = {}) => {
  const r = await raw(base, { path, host, method, body: body && JSON.stringify(body), headers: { ...(body ? { 'Content-Type': 'application/json', 'Accept': 'application/json' } : {}), ...(jar['XSRF-TOKEN'] && method !== 'GET' ? { 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN']) } : {}), 'Cookie': Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers } })
  for (const x of r.headers['set-cookie'] ?? []) { const [k, v] = x.split(';')[0].split(/=(.*)/s); jar[k] = v }
  return r } }
const notice = async (base, more = {}) => {
  const [i] = await q("select * from store_payment_intents where reference !~ 'seed' order by id desc limit 1")
  const obj = { id: 9001, amount_cents: Math.round(Number(i.amount) * 1000), currency: i.currency, created_at: '2026-12-23T10:00:00.000000', error_occured: false, has_parent_transaction: false, integration_id: 1, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, owner: 5, pending: false, success: true, order: { id: 777, merchant_order_id: i.reference }, source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' }, data: { message: 'Approved' }, ...more }
  const flat = FIELDS.map((f) => f.split('.').reduce((v, k) => v?.[k], obj)).map((v) => (v === undefined || v === null ? '' : String(v))).join('')
  return raw(base, { path: '/webhooks/paymob?hmac=' + createHmac('sha512', SECRET).update(flat).digest('hex'), method: 'POST', body: JSON.stringify({ type: 'TRANSACTION', obj }), headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' } })
}
async function travel(base, name) {
  await state.restoreBaseline()
  for (const s of ['update payment_gateways set active = true where business_id = 5', "delete from settings where business_id = 5 and key in ('store_paid_receipt','vat_enabled','vat_rate','tax_mode')", "insert into settings (business_id, key, value) values (5, 'store_paid_receipt', '1'), (5, 'vat_enabled', '1'), (5, 'vat_rate', '5'), (5, 'tax_mode', 'exclusive')", "update coupons set per_customer_limit = 1 where business_id = 5 and code = 'WEB10'"]) await q(s)
  await stub([1, 2].map(() => ({ url: '/v1/intention/', status: 201, json: { client_secret: 'cs_1', intention_order_id: 777 } })))
  const go = browser(base), out = {}, shelf = async () => Number((await q('select quantity from products where id = $1', [id.s_p1]))[0].quantity), had = await shelf()
  await go('/')
  const cart = { items: [{ id: id.s_p1, qty: 2 }], promo: 'WEB10' }
  out.cart = await go('/cart'); out.quote = await go('/quote', { method: 'POST', body: cart })
  out.buy = await go('/checkout', { method: 'POST', body: { ...cart, name: 'Mona Said', phone: PHONE, fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), pay: 'card' } })
  say(out.buy.status === 200 && !(await q('select 1 from orders where id > $1', [id.s_order])).length, `${name}: قبل المال لا طلبَ ولا خصم`, out.buy.body.toString())
  out.asked = JSON.stringify((await calls()).filter((c) => /intention/.test(c.url)).map(({ body, ...c }) => ({ url: c.url, method: c.method, amount: body?.amount, items: body?.items })))
  const both = await Promise.all([notice(base), notice(base)]), again = await notice(base); out.notices = [...both, again].map((r) => r.status).join()
  const orders = await q("select * from orders where business_id = 5 and customer_id = (select max(id) from customers where business_id = 5 and right(regexp_replace(phone, '\\D', '', 'g'), 8) = $1)", [PHONE]), o = orders[0] ?? {}
  const books = await q("select e.source, json_agg(json_build_array(a.system_key, l.debit, l.credit) order by l.id) lines from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.sourceable_type = 'App\\Models\\Order' and e.sourceable_id = $1 group by e.id order by e.id", [o.id ?? 0])
  const once = { طلبات: orders.length, قيود: books.length, معاملات: Number((await q('select count(*) n from transactions where order_id = $1', [o.id ?? 0]))[0].n), رفّ: had - (await shelf()), كوبون: Number((await q('select count(*) n from coupon_redemptions where order_id = $1', [o.id ?? 0]))[0].n), 'حركاتُ مخزون': Number((await q('select count(*) n from inventory_movements where product_id = $1 and created_at > now() at time zone $2 - interval \'5 minutes\'', [id.s_p1, 'Asia/Muscat']))[0].n) }
  say(JSON.stringify(once) === JSON.stringify({ طلبات: 1, قيود: 2, معاملات: 1, رفّ: 2, كوبون: 1, 'حركاتُ مخزون': 1 }), `${name}: ثلاثةُ إشعاراتٍ ⇒ طلبٌ واحد وقيداه ومعاملتُه، والرفُّ ينقص قطعتيه مرّة`, once)
  out.books = JSON.stringify(books); out.order = JSON.stringify(Object.fromEntries(['status', 'payment_status', 'payment_method', 'channel', 'subtotal', 'discount', 'tax', 'delivery_fee', 'total', 'balance_due', 'number'].map((k) => [k, o[k]])))
  const e = await actor('admin_e'), page = (p) => fetchPage(base, e, p) /* أوّلُ تحميل: لا رقمَ إصدارٍ يُرسَل */
  // دقيقةُ كتابة الطلب نفسِه كما في القاعدة: رحلتان متتاليتان تعبران الدقيقة، فيُستبدل وقتُ كلِّ طلبٍ هو لا كلُّ وقت
  out.minute = (await q("select to_char(created_at, 'YYYY-MM-DD HH24:MI') m from orders where id = $1", [o.id ?? 0]))[0]?.m
  out.board = await page('/admin/preparation'); out.orders = await page('/admin/orders'); out.show = await page(`/admin/orders/${o.number}`)
  for (const [k, w] of [['board', 'لوحة التجهيز'], ['orders', 'قائمة الطلبات']]) say(out[k].status === 200 && JSON.stringify(out[k].page?.props ?? {}).includes(o.number), `${name}: الطلبُ المدفوع في ${w}`, { status: out[k].status, notPorted: out[k].notPorted, text: out[k].text.slice(0, 200) })
  const [i] = await q('select reference from store_payment_intents where order_id = $1', [o.id ?? 0]); out.paying = await go(`/paying/${i?.reference}`)
  // بعد أن ثبت المال تصير صفحةُ الانتظار نفسُها صفحةَ «تمّ» وفيها رابطُ الإيصال
  const receipt = /\/receipt\/\d+\?t=[0-9a-f]+/.exec(out.paying.body.toString().replaceAll('&amp;', '&'))?.[0]; out.receipt = await go(receipt ?? '/receipt/0')
  say(out.paying.body.toString().includes(o.number) && out.receipt.status === 200 && out.receipt.body.subarray(0, 5).toString() === '%PDF-', `${name}: صفحةُ «تمّ» ثمّ إيصالُ PDF`, { receipt, status: out.receipt.status, body: out.receipt.body.toString().slice(0, 200) })
  out.door = await go('/my'); out.enter = await go('/my/session', { method: 'POST', body: { phone: PHONE } }); out.account = await go('/my'); out.data = await go('/my/data?all=1', { headers: { Accept: 'application/json' } }); out.english = await go('/my?lang=en'); out.accountEn = await go('/my')
  const paper = `/my/paper/order/${o.id}`; out.paper = await go(paper); out.sheet = await go(paper + '/sheet'); out.pdf = await go(paper + '/pdf')
  say(out.enter.status === 200 && out.account.body.toString().includes(o.number) && out.paper.status === 200 && out.pdf.body.subarray(0, 5).toString() === '%PDF-', `${name}: البوّابةُ تعرض المشترى وورقتَه وPDF`, { enter: out.enter.status, account: out.account.status, has: out.account.body.toString().includes(o.number), paper: out.paper.status, sheet: out.sheet.status, pdf: out.pdf.status, b: out.account.body.toString().slice(0, 150) })
  out.others = await go('/my/paper/order/' + id.s_order); out.leave = await go('/my/logout', { method: 'POST' }); out.after = await go('/my')
  if (SHOW) for (const [k, r] of Object.entries(out)) console.log('    ', k, typeof r === 'string' ? r.slice(0, 300) : r.status)
  return out
}
/** أوّلُ موضعٍ يختلف فيه نصُّ الورقة (المقارنُ العامّ يقصّه) */
const parts = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return { at: i, laravel: a.slice(Math.max(0, i - 100), i + 200), node: b.slice(Math.max(0, i - 100), i + 200) } }
await world(['admin_e'], async () => {
  const l = await travel(L, 'Laravel'), x = await travel(N, 'Node'), gp = gaps()
  // رابطُ الفاتورة العامّ على ورقة الطلب: رمزٌ عشوائيّ وعنوانُ الخادم الذي رسمها
  for (const o of [l, x]) {
    const own = (v) => typeof v === 'string' ? v.replaceAll(o.minute, '«دقيقةُ الطلب»') : v, { orders: list } = o.orders.page?.props ?? {}, one = o.show.page?.props
    for (const r of Array.isArray(list) ? list : list?.data ?? []) if (Object.values(r).includes(JSON.parse(o.order).number)) r.date = own(r.date)
    if (one?.order) one.order.date = own(one.order.date); if (one?.paper?.html) one.paper.html = own(one.paper.html); delete o.minute
  }
  for (const o of [l, x]) { const p = o.show.page?.props?.paper; if (p?.html) p.html = p.html.replace(/http:\/\/127\.0\.0\.1:\d+\/i\/\w{22}/g, '«رابط»') }
  // كعكاتُ البوّابة مئةَ مرّة: لا تغيب في طلبٍ منها
  { let gone = 0; for (let i = 0; i < 100; i++) if (!((await raw(N, { path: '/my?lang=en', host: HOST })).headers['set-cookie'] ?? []).some((c) => c.startsWith('rb_my_lang='))) gone++; say(!gone, 'Node: كعكةُ لغة البوّابة في 100 طلبٍ من 100', { غابت: gone }) }
  // رمزُ الحارس عشوائيٌّ لكلّ طلب، والساعةُ بين التشغيلين
  const calm = (r) => ({ ...r, headers: Object.fromEntries(Object.entries(r.headers).map(([k, v]) => [k, k === 'cache-control' ? v.split(/, */).sort().join(', ') : typeof v === 'string' ? v.replace(/nonce-\w{24}/g, 'nonce-«n»') : v])), body: /pdf/.test(r.headers['content-type'] ?? '') ? r.body : Buffer.from(r.body.toString().replace(/nonce="\w{24}"/g, 'nonce="«n»"').replace(/\b\d\d:\d\d(:\d\d)?\b/g, '«h»').replace(/(name="_token" value=")\w{40}/g, '$1«t»').replace(/web-5-\w{18,24}/g, 'web-5-«r»')/* رمزا الورقة: ثانيةُ الطلب، ورابطٌ عشوائيّ (المصفوفةُ نفسُها قيست وحدةً وحدة عند C15) */.replace(/data:image\/svg\+xml;base64,[\w+\/=]+/g, '«رمز»')) })
  { const [a, b] = [l, x].map((o) => o.show.page?.props?.paper?.html); if (a && b && a !== b) console.log('    ورقةُ الطلب:', JSON.stringify(parts(a, b))) }
  for (const k of Object.keys(l)) {
    if (typeof l[k] === 'string') say(l[k] === x[k], `مطابقة ${k}`, `L=${l[k]} N=${x[k]}`)
    else if (l[k].bytes !== undefined) { const d = compareResponses({ ...unport(l[k]), text: '' }, { ...unport(x[k]), text: '' }, gp).diffs.filter((d) => !/\.(ago|time|at|now|fetchedAt)$/.test(d.path) && !(/\.minutes_left$/.test(d.path) && Math.abs(Number(d.laravel) - Number(d.node)) <= 1)); const at = (v) => { const s = String(v.laravel), z = String(v.node); let i = 0; while (i < s.length && s[i] === z[i]) i++; return { path: v.path, at: i, laravel: s.slice(Math.max(0, i - 80), i + 160), node: z.slice(Math.max(0, i - 80), i + 160) } }; say(!d.length, `مطابقة ${k}`, d.slice(0, 3).map(at)) }
    else { const d = differ(calm(l[k]), calm(x[k])); say(!d.length, `مطابقة ${k} (${l[k].status})`, d.slice(0, 3).join(' ;; ')) }
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] رحلةُ الطلب المدفوع من السلّة إلى التجهيز والإيصال والبوّابة — ${n} فحصًا، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
