// C9 — حسابُ الزبون في البوّابة (‎/my‎) وإيصالُه، بما في حسابه من طلباتٍ وفواتير ونقاط: يدخل برقمه على النظامين ويُقارَن كلُّ شيء.   node c9/portal.mjs
import { raw, differ } from './front.mjs'
import { L, N, q, state, stub, world } from './world.mjs'
const HOST = 'ribbon.abaadapp.om', J = JSON.stringify
export const PHONE = '91112233', WHO = "(select id from customers where business_id = 5 and right(regexp_replace(phone, '\\D', '', 'g'), 8) = '91112233' order by id limit 1)"
const esc = (v) => (v === null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`), ins = (t, o) => `insert into ${t} (${Object.keys(o).join(', ')}, created_at, updated_at) values (${Object.values(o).map((v) => (v?.sql ? v.sql : esc(v))).join(', ')}, '2026-12-20 09:00:00', '2026-12-20 09:00:00')`
const me = { sql: WHO }, kv = (o) => Object.entries(o).flatMap(([k, v]) => [`delete from settings where business_id = 5 and key = '${k}'`, `insert into settings (business_id, key, value) values (5, '${k}', ${esc(v)})`])
let k = 0
const order = (o = {}) => ins('orders', { id: 995000 + ++k, business_id: 5, number: `INV-95${String(k).padStart(3, '0')}`, customer_id: me, customer_name: 'Sara', status: 'مكتمل', payment_status: 'مدفوع', payment_method: 'نقدي', subtotal: 10, discount: 0, tax: 0, delivery_fee: 0, total: 10, channel: 'website', is_held: false, ordered_at: `2026-12-${String(10 + (k % 15)).padStart(2, '0')} 14:05:00`, ...o })
const inv = (id, o = {}) => ins('customer_invoices', { id, business_id: 5, customer_id: me, number: `CI-${id}`, status: 'issued', issued_at: '2026-12-18 10:00:00', due_at: '2027-01-18', currency: 'OMR', subtotal: 25, discount_total: 0, tax_total: 0, total: 25, customer_name: 'Sara', ...o })
const point = (type, points, note = null, source_key = null) => ins('point_transactions', { business_id: 5, customer_id: me, type, points, balance_after: Math.abs(points), note, source_key })
const LOYAL = { loyalty_enabled: '1', loyalty_earn_rate: '2', loyalty_redeem_enabled: '1', loyalty_redeem_mode: 'fixed', loyalty_redeem_points: '100', loyalty_redeem_value: '1.5' }, moves = [point('earn', 40), point('redeem', -100), point('redeem', 5, 'إلغاء فاتورة 7'), point('redeem', 6, 'عكس نقاط'), point('adjust', 3), point('earn', 2, 'تصحيح فاتورة'), point('earn', 7, null, 'till-return:9'), point('earn', 8, null, 'x:redeem:4'), point('earn', 9, 'ردّ نقاط'), point('earn', 0)]
export const STATES = {
  'كما بُذر': [], 'طلباتٌ بمصادرها وأحوالها': [order(), order({ channel: 'pos' }), order({ channel: null }), order({ channel: 'whatsapp', payment_status: 'غير مدفوع' }), order({ status: 'ملغي' }), order({ payment_status: 'مدفوع جزئيًّا', balance_due: 4 }), order({ total: 0 }), order({ is_held: true })],
  'والمتجرُ مطفأ: قالبُها القائمُ بذاته': [...kv({ store_on: '0' }), order()],
  'طلبٌ ثمّ فاتورةٌ بعده': [order({ ordered_at: '2026-12-10 10:00:00' }), inv(995501)], 'فاتورةٌ ثمّ طلبٌ بعدها': [inv(995501), order({ ordered_at: '2026-12-21 10:00:00' })],
  'صفحاتٌ من الطلبات': Array.from({ length: 34 }, () => order()), 'فواتيرُ وطلبٌ مفوتَر': [inv(995501), inv(995502, { status: 'draft' }), inv(995503, { status: 'cancelled' }), order({ id: 995601, payment_status: 'غير مدفوع' }), inv(995504, { total: 10 }), 'insert into customer_invoice_orders (customer_invoice_id, order_id) values (995504, 995601)', ins('customer_credit_notes', { business_id: 5, customer_invoice_id: 995501, number: 'CN-9', amount: 5, tax_amount: 0, issued_at: '2026-12-19', reason: 'x', source: 'manual' })],
  'نقاطٌ بحركاتها': [...kv(LOYAL), `update customers set points = 71 where id = ${WHO}`, ...moves], 'نقاطٌ كثيرة': [...kv(LOYAL), ...Array.from({ length: 34 }, (_, i) => point('earn', i + 1))], 'نقاطٌ بنسبةٍ وحدود': [...kv({ ...LOYAL, loyalty_redeem_mode: 'percent', loyalty_redeem_percent: '12.5', loyalty_redeem_min: '50', loyalty_redeem_min_invoice: '5', loyalty_redeem_max_pct: '40', loyalty_redeem_max_amount: '3' }), ...moves], 'نقاطٌ بلا استبدال': [...kv({ ...LOYAL, loyalty_redeem_enabled: '0' }), point('earn', 3)], 'نقاطٌ بلا كسب': kv({ ...LOYAL, loyalty_earn_rate: '0' }), 'الولاءُ مطفأ': [...kv({ ...LOYAL, loyalty_enabled: '0' }), point('earn', 3)], 'نقاطٌ بقيمةٍ صفر': kv({ ...LOYAL, loyalty_redeem_value: '0', loyalty_redeem_max_pct: '100' }), 'زبونٌ بلا اسم': [`update customers set name = '', name_en = null where id = ${WHO}`],
}
/** زيارةٌ كاملة: دخولٌ ثمّ الصفحاتُ بلغتيها ثمّ خروج */
export const walk = async (base, sqls, paths = ['/my', '/my?lang=en', '/my', '/my?lang=ar', '/my/paper/order/995601', '/my/paper/invoice/995501', '/my/paper/invoice/995502', '/my/paper/order/abc']) => {
  await state.restoreBaseline(); await stub([]); for (const s of [sqls].flat()) await q(s)
  const jar = {}, go = async (path, o = {}) => { const r = await raw(base, { path, host: HOST, ...o, headers: { ...o.headers, 'Cookie': Object.entries(jar).map(([a, b]) => `${a}=${b}`).join('; '), ...(o.method ? { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') } : {}) } }); for (const c of r.headers['set-cookie'] ?? []) { const [a, b] = c.split(';')[0].split(/=(.*)/s); jar[a] = b } return r }
  const calm = (r) => ({ ...r, headers: { ...r.headers, 'cache-control': String(r.headers['cache-control']).split(/, */).sort().join(', ') }, body: Buffer.from(r.body.toString().replace(/(data-testid="portal-updated">)[\d:]+/, '$1«h»').replace(/(name="_token" value=")\w{40}/g, '$1«t»')) })
  await go('/my'); const enter = await go('/my/session', { method: 'POST', body: J({ phone: PHONE }) }), out = [enter]; for (const p of paths) out.push(await go(p))
  // زيارةٌ ثانيةٌ بعد ساعتين: ختمُ آخرِ ظهور
  await q("update customer_portal_sessions set last_seen_at = now() - interval '2 hours'").catch(() => {}); out.push(await go('/my')); const seen = await q('select last_seen_at > now() at time zone \'Asia/Muscat\' - interval \'5 minutes\' fresh from customer_portal_sessions order by id desc limit 1'); out.push({ status: 200, headers: {}, body: Buffer.from(JSON.stringify(seen)) })
  // جلسةٌ أُبطلت: يُنسى رمزُها
  await q('update customer_portal_sessions set revoked_at = now()'); out.push(await go('/my')); return out.map(calm)
}
if (process.argv[1] === import.meta.filename) {
  let bad = 0, n = 0
  await world([], async () => { for (const [name, sql] of Object.entries(STATES)) { const a = await walk(L, sql), b = await walk(N, sql), d = a.flatMap((x, i) => differ(x, b[i]).map((y) => `${i}: ${y}`)); n += a.length; if (d.length || a[0].status !== 200) bad++; console.log(`${d.length || a[0].status !== 200 ? '  ✗' : '  ✓'} ${name} (${a.map((x) => x.status).join(' ')})${d.length ? '\n     ' + d.slice(0, 3).join('\n     ').slice(0, 1500) : ''}`) } })
  console.log(`${bad ? 'FAIL' : 'PASS'}  [c9] حسابُ الزبون في البوّابة — ${Object.keys(STATES).length} حالة، ${n} ردًّا، ${bad} مختلفة`); process.exit(bad ? 1 : 0)
}
