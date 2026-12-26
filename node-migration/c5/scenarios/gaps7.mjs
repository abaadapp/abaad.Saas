// C5 — ما بقي حيًّا بعد أن صارت المقارنةُ تقرأ الصفوف بترتيبها (قبلها كان فرقٌ وهميّ يُحسب قتلًا)
import { cookies } from '../world.mjs'
const T1 = 'cashier_a@till1', OWNER = 'admin_a'
export default (id) => {
  const out = [], add = (name, as, steps, before, x = {}) => out.push({ name: 'kept/' + name, as, steps: [steps].flat(), ...(before ? { before: [before].flat() } : {}), ...x })
  const get = (path, x) => ({ method: 'GET', path, ...x }), post = (path, body = {}, x = {}) => ({ path, body, json: true, ...x }), J = { json: true }, p = (k, n = 1) => ({ id: id[k], name: k, qty: n })
  const sell = (items, x = {}) => { const b = { items: [items].flat(), payment_method: 'نقدي' }; return [post('/pos/checkout', { expected_total: 0, ...b }), (r) => post('/pos/checkout', { ...b, expected_total: r[0].json?.totals?.total ?? 0 }, x)] }
  const none = (...keys) => keys.map((k) => `delete from settings where key = '${k}' and (business_id = 1 or business_id is null)`), all = (k, v) => `insert into settings (business_id, key, value) values (null, '${k}', '${v}')`
  // البابُ: زائرٌ يقرأ (لا يُسأل عن رمز CSRF)، و«تذكّرني» بلا جلسة يُعاد إلى Laravel ليفتحها، وصيانةٌ يدخلها المدير
  add('guest-reads', null, [get('/pos'), get('/pos/orders', J), get('/pos/me', J), get('/pos/print-jobs', J)])
  add('remembered', null, get('/pos/orders', { headers: { Cookie: cookies.remember } }), undefined, { node: 302, nodeTo: /^\/session\/resume\?to=/ })
  const gone = "update users set deleted_at = '2026-12-01' where email = 'cashier_a@poc.test'"
  const out_ = { session: { login_web_59ba36addc2b2f9401580f014c7f58ea4e30989d: null } } // جلسةٌ حيّةٌ خرج صاحبُها
  add('signed-out', T1, [get('/pos/orders?b=1&a=2')], undefined, out_); add('signed-out-writes', T1, post('/pos/language', { locale: 'en' }, { json: false, from: '/pos/receipts' }), undefined, out_); add('signed-out-json', T1, get('/pos/me', J), undefined, out_); add('user-gone-json', T1, get('/pos/me', J), gone)
  add('super-maintenance', 'super', post('/pos/language', { locale: 'en' }), all('maintenance_mode', '1'))
  add('export-param', T1, [get('/pos/orders?expected_business_id=2'), get('/pos/me?expected_business_id=x', J)])
  add('previous-page', T1, [get('/pos/orders'), get('/pos/me', J), post('/pos/language', { locale: 'en' }, { json: false }), get('/pos/receipts')])
  // الفرعُ والجهاز
  add('branch-gone', OWNER, [get('/pos/orders'), post('/pos/stock-feed', {})], `update branches set deleted_at = '2026-12-02 10:00:00' where id = 2`, { session: { current_branch: 2 } }); add('branch-zero', OWNER, post('/pos/stock-feed', {}), undefined, { session: { current_branch: 0 } })
  add('device-branch-gone', OWNER + '@till2', [get('/pos/orders'), post('/pos/stock-feed', {})], `update branches set deleted_at = '2026-12-02 10:00:00' where id = 2`)
  add('device-word', OWNER + '@word', [get('/pos/me', J), get('/pos/setup')])
  // رقمُ البند في العنوان: ما يقبله PHP معاملًا صحيحًا
  for (const [k, s] of Object.entries({ exp: '1e0', dot: '1.0', half: '1.5', space: '%201', trail: '1%20', plus: '+1', hex: '0x1', none: '1e30', far: '9223372036854775808', edge: '9223372036854775807', beyond: '1e17' })) add('item-' + k, 'c5_fin@till1', { method: 'PUT', from: '/pos/orders', path: `/pos/orders/C5-000001/items/${s}`, body: { quantity: 1, reason: 'سببٌ واضح' } })
  // الضريبةُ حين يغيب إعدادُ المتجر: المنصّة، ثمّ الافتراضيّ، وتاريخُ المتجر
  const rose = sell(p('p_disc', 2))
  add('vat-old-shop', T1, rose, [...none('vat_enabled'), `update businesses set created_at = '2020-01-01' where id = 1`]); add('vat-new-shop', T1, rose, [...none('vat_enabled'), `update businesses set created_at = '2026-12-20' where id = 1`]); add('vat-default', T1, rose, none('vat_rate')); add('vat-platform', T1, rose, [...none('vat_rate'), all('vat_rate', '7')]); add('vat-word', T1, rose, [...none('vat_rate'), `insert into settings (business_id, key, value) values (1, 'vat_rate', 'abc')`]); add('mode-platform', T1, rose, [...none('tax_mode'), all('tax_mode', 'inclusive')])
  for (const as of [T1, 'c5_set@till1']) { const k = as === T1 ? '' : '-english', before = k ? "update users set locale = 'en'" : undefined
    add('fault-occasion' + k, as, post('/pos/occasions', { label: 'مناسبةٌ جديدة' }), before, { fault: 'settings' }); add('fault-movement' + k, 'c5_fin@till1', post('/pos/movements', { kind: 'expense', amount: 3, client_uuid: 'flt' }, { json: false }), before, { fault: 'transactions' }) }
  add('fault-movement-overflow', 'c5_fin@till1', post('/pos/movements', { kind: 'expense', amount: 9999999999, client_uuid: 'big' }, { json: false }))
  add('secrets-not-kept', 'c5_fin@till1', post('/pos/movements', { kind: 'x', amount: '', password: 'x', token: 'y', pin: '1', nested: { api_key: 'z', keep: 1 }, access_token: 'w', keep: 'يبقى' }, { json: false }))
  // ختمُ الكتالوج: توقيعٌ مزوَّر، وبصماتٌ ناقصة، وختمُ فرعٍ آخر — بعد تغييرٍ لا يراه الختم
  const quiet = ['products', 'product_variants', 'product_addons', 'categories', 'recipe_items'].map((t) => `update ${t} set updated_at = '2026-12-01 10:00:00'`), silent = { sql: `update products set description = 'جديد', price = 77 where id = ${id.p_disc}` }
  const feed = (r = null, x = {}, y = {}) => { const k = r?.[0].json ?? {}; return post('/pos/catalog-feed', { scope: '1:1:ar:1', ...(r ? { v: k.v, b: k.b, ih: k.ih, oh: k.oh, t: k.t } : {}), ...x }, y) }
  add('seal-forged', T1, [feed(), silent, (r) => feed(r, { t: r[0].json.t.replace(/.$/, (h) => (h === '0' ? '1' : '0')) })], quiet); add('seal-elsewhere', T1, [feed(), { ...get('/pos/me', J), as: 'admin_a@till2' }, silent, (r) => feed(r, { scope: '1:2:ar:1' }, { as: 'admin_a@till2' })], quiet)
  add('hash-short', T1, [feed(), (r) => feed(r, { ih: r[0].json.ih.slice(0, -1), t: 'x' }), (r) => feed(r, { oh: r[0].json.oh.slice(0, -1) + 'g', t: 'x' }), (r) => feed(r, { b: r[0].json.b + 1, t: 'x' })], quiet)
  const crowd = `insert into products (business_id, name, price, quantity, updated_at) select 1, 'ص ' || g, 1, g, '2026-12-01 10:00:00' from generate_series(1, 90) g`
  add('hash-short-many', T1, [feed(), (r) => feed(r, { ih: r[0].json.ih.slice(0, -16), t: 'x' }), (r) => feed(r, { oh: r[0].json.oh.slice(16), t: 'x' }), (r) => feed(r, { ih: r[0].json.ih + '0'.repeat(16), t: 'x' }), (r) => feed(r, { b: -r[0].json.b, t: 'x' }), (r) => feed(r, { b: 0, ih: '', oh: '', t: 'x' })], [crowd, quiet].flat())
  // متجرٌ أُغلق صندوقُه وكانت له إضافتُه: يقرأ سجلَّه
  const G = "(select business_id from users where email = 'admin_g@poc.test')", had = [`delete from orders where business_id = ${G}`, `insert into business_addons (business_id, subscription_addon_id, source, starts_at, ends_at) select ${G}, id, 'manual', '2026-01-01', '2026-02-01' from subscription_addons where capability = 'pos' limit 1`]
  add('had-pos-addon', 'admin_g', [get('/pos/orders'), get('/pos/receipts'), get('/pos')], had); add('never-had-pos', 'admin_g', [get('/pos/orders'), get('/pos/receipts')], had[0])
  add('addon-own-selected', T1, [feed(), ...sell(p('p_rose'))], [`update addons set scope = 'selected' where product_id is not null and business_id = 1`, `insert into product_addons (business_id, product_id, addon_id, sort_order) select 1, ${id.p_rose}, a.id, 9 from addons a where a.business_id = 1 and a.product_id is not null and not exists (select 1 from product_addons l where l.addon_id = a.id and l.product_id = ${id.p_rose})`])
  // ما يقع بين القراءة والقفل: تكلفةٌ تغيّرت، وورقةٌ حجزها أو أنهاها جهازٌ آخر
  const held = (step, lock, then) => (r) => ({ ...(typeof step === 'function' ? step(r) : step), held: { lock: [lock], then: [then] } })
  const [ask, buy] = sell(p('p_vase')); add('cost-moved', T1, [ask, held(buy, `select id from products where id = ${id.p_vase} for update`, `update products set cost = cost + 1.111 where id = ${id.p_vase}`)])
  add('claim-taken', T1, held(post('/pos/print-jobs/claim'), `select id from print_jobs where status = 'pending' for update`, `update print_jobs set status = 'claimed', claimed_by_device_id = pos_device_id, claimed_at = '2026-12-02 10:00:00', claim_expires_at = '2027-06-01 10:00:00' where status = 'pending'`), `update print_jobs set updated_at = '${new Date(Date.now() + 14400000).toISOString().slice(0, 19)}' where status = 'pending'`) // حديثةٌ كلُّها: وإلّا وقف الطلبُ عند إنهاء القديمة لا عند الحجز
  add('ack-late', T1, held(post(`/pos/print-jobs/${id.j_claimed}/ack`, { ok: true }), 'select id from print_jobs for update', `update print_jobs set status = 'printed' where id = ${id.j_claimed}`))
  return out
}
