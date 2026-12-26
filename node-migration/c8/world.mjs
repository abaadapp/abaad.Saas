// C8 — عالمُ الاختبار فوق عالم C4: لقطتُه واستعادتُه وفاعلوه، ثمّ فاعلو القسم وبياناتُه، ثمّ لقطةُ الأساس من جديد.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from '../c4/lib.mjs'
import { actor as staff, id, L, patch, q, state, world as c4World } from '../c4/world.mjs'
export * from '../c4/world.mjs'
import { fetchPage as fetchAny } from '../auto/lib.mjs'
/** auto/lib يقرأ كلَّ JSON لطلب Inertia «صفحةً» ولا يقارن منه إلّا props: فجسمُ JSON الذي ليس صفحةً كان يمرّ بلا مقارنة */
export async function fetchPage(...args) {
  const r = await fetchAny(...args)
  return r.page && !r.page.component ? { ...r, page: null, json: r.page } : r
}
export { POC } from '../c4/lib.mjs'

const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const KEY = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
/** [المفتاح، الدور، أعمدة] في المتجر 1 */
const PEOPLE = [
  ['c8_cust', 'cashier', { permissions: ['customers', 'dashboard'], permissions_known: '2027-01' }],
  ['c8_custset', 'cashier', { permissions: ['customers', 'settings', 'customerPoints.adjust', 'customer.block_override'], permissions_known: '2027-01' }],
  ['c8_orders', 'cashier', { permissions: ['orders', 'dashboard'], permissions_known: '2027-01' }],
  ['c8_prep', 'cashier', { permissions: ['preparation'], permissions_known: '2027-01' }],
  ['c8_prepb1', 'cashier', { permissions: ['preparation', 'preparation.cancel', 'customerPayment.create', 'customerInvoice.preparation.edit'], permissions_known: '2027-01' }],
  ['c8_prepgone', 'cashier', { permissions: ['preparation'], permissions_known: '2027-01' }],
  // على كلّ الفروع ومنها المحذوف: كمن لم يُقيَّد؛ وعلى الحيّة وحدها: مقيَّدٌ ولا يُقال له إنّه يرى بعضَها
  ['c8_prepall', 'cashier', { permissions: ['preparation'], permissions_known: '2027-01' }],
  ['c8_preplive', 'cashier', { permissions: ['preparation'], permissions_known: '2027-01' }],
  ['c8_branch', 'admin', { permissions_known: '2027-01' }], // جلستُه على الفرع الأوّل وحده
  ['c8_mkt', 'cashier', { permissions: ['marketing', 'dashboard'], permissions_known: '2027-01' }],
]
export const put = async (table, row) => {
  const keys = Object.keys(row)
  const value = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)
  return Number((await q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`, keys.map((k) => value(row[k]))))[0].id)
}
/** قيمةٌ معمّاة كما يعمّيها Laravel (‎Crypt‎) */
const seal = (text) => { const iv = randomBytes(16), c = createCipheriv('aes-256-cbc', Buffer.from(KEY.replace('base64:', ''), 'base64'), iv), value = Buffer.concat([c.update(text, 'utf8'), c.final()]).toString('base64'), i = iv.toString('base64'); return Buffer.from(JSON.stringify({ iv: i, value, mac: createHmac('sha256', Buffer.from(KEY.replace('base64:', ''), 'base64')).update(i + value).digest('hex'), tag: '' })).toString('base64') }
/** صفٌّ بمفتاحه: إن كتبته بذرةُ غيرنا أُخذ وكُتبت عليه قيمُنا (في اللقطة التي تُعاد بعد التشغيل)، وإلّا أُدرج. ‎settings‎ بلا مفتاحٍ فريد، فكلُّ صفوف المفتاح بقيمةٍ واحدة */
const upsert = async (table, keys, row) => {
  const k = Object.entries(keys), v = Object.entries(row)
  const found = await q(`update ${table} set ${v.map(([c], i) => `${c} = $${i + 1}`).join(', ')} where ${k.map(([c], i) => `${c} = $${v.length + i + 1}`).join(' and ')} returning id`, [...v, ...k].map(([, x]) => (x !== null && typeof x === 'object' ? JSON.stringify(x) : x)))
  return found.length ? Number(found[0].id) : put(table, { ...keys, ...row })
}
/** أعمدةٌ لا يكتبها إلّا Laravel: مبلغٌ أو نقطةٌ أو حالُ سداد */
const MONEY = /^((total|subtotal|discount|tax|delivery_fee|balance_due|points|price|cost|quantity|is_held|status)$|paid_|points_|redeemed|payment_|coupon)/
async function describe(table, rowId, row) {
  const keys = Object.keys(row).filter((k) => k !== 'business_id'), money = keys.filter((k) => MONEY.test(k))
  if (money.length) throw new Error(`${table}: ${money} من مسارات Laravel وحدها`)
  if (keys.length) await q(`update ${table} set ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} where id = $1`, [rowId, ...keys.map((k) => (row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k]))])
}
/** طلبٌ من c8/seed.php: يوصف ولا يُمسّ مالُه، ويُعرف رقمُه بـ‎id['n_…']‎ */
async function take(uuid, key, row = {}) {
  const [o] = await q('select id, number from orders where client_uuid = $1', [`c8-${uuid}`])
  if (!o) throw new Error(`لا طلب ‎c8-${uuid}‎ — شغّل php c8/seed.php`)
  await describe('orders', o.id, row)
  id[key] = Number(o.id); id[`n_${uuid}`] = row.number ?? o.number
}
const at = '2026-02-03 04:05:06', stamps = { created_at: at, updated_at: at }
async function seed() {
  const [me] = await q("select password from users where email = 'admin_a@poc.test'")
  for (const [key, role, extra] of PEOPLE) id[key] = await put('users', { business_id: 1, name: `موظف ${key}`, email: `${key}@poc.test`, role, status: 'نشط', password: me.password, ...stamps, ...extra })
  const coupon = (key, row) => put('coupons', { business_id: 1, code: key, type: 'نسبة', value: '10.000', min_order: '0', active: true, ...stamps, ...row }).then((n) => (id[`k_${key}`] = n))
  id.bank_a = await put('bank_accounts', { business_id: 1, bank_name: 'بنك C8', iban: 'OM000000000000001234', active: true, is_primary: false, ...stamps }); id.bank_b = await put('bank_accounts', { business_id: 2, bank_name: 'بنك الجار', active: true, is_primary: false, ...stamps })
  await coupon('SAVE10', {})
  await coupon('OFF', { active: false, type: 'مبلغ', value: '2.500' })
  await coupon('LIMITED', { max_uses: 5, used_count: 3, per_customer_limit: 2, per_customer_since: '2026-03-01 10:00:00' })
  await coupon('WASLIMITED', { per_customer_since: '2026-03-01 10:00:00' })
  await coupon('NEIGHBOUR', { business_id: 2 })
  // صاحبُ النقاط والطلبات من c8/seed.php؛ ومن سواه بلا مالٍ فيُدرج
  const customer = async (key, row) => {
    const [made] = await q('select id from customers where business_id = $1 and name = $2', [row.business_id ?? 1, `عميل ${key}`])
    if (made) await describe('customers', made.id, row)
    id[`u_${key}`] = made ? Number(made.id) : await put('customers', { business_id: 1, name: `عميل ${key}`, phone: null, language: 'ar', points: 0, ...stamps, ...row })
  }
  await customer('كامل', { name_en: 'Full', phone: '91230001', email: 'full@example.test', tax_number: 'T1', address: 'مسقط', branch_id: id.b1, birth_day: 5, birth_month: 6, birth_year: 1990, notes: 'ملاحظة' })
  await customer('فارغ', { language: null })
  await customer('محظور', { phone: '+96891230002', alert_type: 'block', alert_reason: 'سبب' })
  await customer('محذَّر', { phone: '0123', alert_type: 'warning', alert_reason: 'انتبه' })
  await customer('محذوف', { phone: '91230009', deleted_at: '2026-12-01 01:02:03' })
  await customer('عناوين', {})
  await customer('جار', { business_id: 2, phone: '91230077' })
  await customer('جارمحذوف', { business_id: 2, deleted_at: '2026-12-01 01:02:03' })
  const address = (key, who, row) => put('customer_addresses', { customer_id: id[`u_${who}`], label: key, city: 'مسقط', ...stamps, ...row }).then((n) => (id[`a_${key}`] = n))
  await address('بيت', 'كامل', { is_default: true, area: 'الخوض', street: 'شارع' })
  await address('عمل', 'كامل', { is_default: false })
  await address('ثالث', 'كامل', { is_default: false })
  await address('وحيد', 'محظور', { is_default: true })
  for (const [k, d] of [['ع١', false], ['ع٢', true], ['ع٣', false]]) await address(k, 'عناوين', { is_default: d })
  await address('الجار', 'جار', { is_default: true })
  const template = (key, row) => put('custom_order_templates', { business_id: 1, name: key, modes: ['value', 'budget'], default_mode: 'value', sort_order: 0, ...stamps, ...row }).then((n) => (id[`m_${key}`] = n))
  await template('باقة', { name_en: 'Bouquet', base_label: 'القيمة', allow_addons: false })
  await template('صندوق', { sort_order: 1, active: false })
  await template('محذوف', { deleted_at: at })
  await template('جار', { business_id: 2 })
  const field = (key, tpl, row) => put('custom_order_fields', { template_id: id[`m_${tpl}`], label: key, type: 'short_text', sort_order: 0, ...stamps, ...row }).then((n) => (id[`f_${key}`] = n))
  await field('اللون', 'باقة', { type: 'select', required: true })
  await field('البطاقة', 'باقة', { sort_order: 1, type: 'long_text', internal: true })
  await field('حقل الجار', 'جار', { type: 'select' })
  const option = (key, f, n) => put('custom_order_field_options', { field_id: id[`f_${f}`], label: key, sort_order: n, ...stamps }).then((x) => (id[`o_${key}`] = x))
  await option('أحمر', 'اللون', 0)
  await option('أبيض', 'اللون', 1)
  await option('خيار الجار', 'حقل الجار', 0)
  await q("update users set password = $1 where email like 'c2-%@poc.test'", [me.password])
  await links()
  await portal()
  await orders()
  await board()
  // قائمةُ الأرقام المحفوظة في ذاكرة Laravel: محوُها أثرٌ يُقارَن
  await q("insert into cache (key, value, expiration) values ('abad-pos-cache-customer-phone-review-ids:1', 'a:0:{}', 4000000000), ('abad-pos-cache-customer-phone-review-ids:2', 'a:0:{}', 4000000000) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration")
}
/** روابطُ دفعٍ على سنداتٍ وفواتيرَ قائمة: صفوفُ الروابط وحدها تُدرج (لا قيدَ ولا سندَ يُصنع هنا) */
async function links() {
  const link = (key, row) => put('customer_payment_links', { business_id: 1, reference: `pay-c8-${key}`, amount: '1.000', currency: 'OMR', status: 'pending', is_live: true, ...stamps, ...row }).then((n) => (id[`l_${key}`] = n))
  for (const bid of [1, 7]) {
    // سنداتُ القسم وحدها (c8/seed.php): السندُ يدفعه رابطٌ واحد (مفتاحٌ فريد)، وروابطُ سندات غيرنا لأصحابها. والمتجر 7 لا سندَ لنا فيه
    const payments = await q("select p.id, p.customer_id, p.amount, p.occurred_at::text as at, (select min(customer_invoice_id) from customer_payment_allocations a where a.customer_payment_id = p.id) as invoice from customer_payments p where p.business_id = $1 and p.request_key like 'c8-link-%' order by p.id", [bid])
    if (bid === 1 && payments.length !== 12) throw new Error(`c8: سنداتُ القسم ${payments.length}، والمطلوب 12 — شغّل php c8/seed.php`)
    const owner = bid === 1 ? id.admin_a : id['c2-big']
    for (const [i, p] of payments.entries()) await link(`${bid}-${i}`, { business_id: bid, customer_id: p.customer_id, customer_invoice_id: i % 4 === 3 ? null : p.invoice, customer_payment_id: p.id, amount: p.amount, status: 'paid', paid_at: `2026-1${i % 2}-0${(i % 9) + 1} 1${i % 10}:15:30`, provider_transaction_id: `C8-TX${bid}${i}`, short_url: 'https://pay.example.test/x', created_by: i % 3 ? owner : null, description: i % 2 ? 'وصف' : null, meta: [null, { extra_transactions: ['9'] }, { provider_refund: 'refunded' }, { provider_refunds: { 5: 100 } }, { excess: 0.5 }, {}][i % 6] })
    // رابطان في اللحظة نفسها، على فاتورتين تغطّيان طلبين (إحداهما فيها إضافةٌ وحدها): ترتيبُ المتعادلين وما وراء الفاتورة
    if (bid === 1) for (const [i, p] of (await q("select p.id, p.customer_id, p.amount, a.customer_invoice_id as invoice from customer_payments p join customer_payment_allocations a on a.customer_payment_id = p.id where p.request_key like 'c8-tie-%' order by p.id")).entries()) await link(`tie-${i}`, { customer_id: p.customer_id, customer_invoice_id: p.invoice, customer_payment_id: p.id, amount: p.amount, status: 'paid', paid_at: '2026-12-11 09:09:09', provider_transaction_id: `C8-TIE${i}`, created_by: owner })
    const [one] = await q('select id from customers where business_id = $1 order by id limit 1', [bid])
    await link(`${bid}-open`, { business_id: bid, customer_id: one.id, expires_at: '2030-01-01 00:00:00', short_url: 'https://pay.example.test/y' })
    await link(`${bid}-late`, { business_id: bid, customer_id: one.id, expires_at: '2026-12-01 00:00:00' })
    await link(`${bid}-cancelled`, { business_id: bid, customer_id: one.id, status: 'cancelled', short_url: 'https://pay.example.test/z', error: 'أُلغي' })
    await link(`${bid}-failed`, { business_id: bid, customer_id: one.id, status: 'failed' })
  }
  // روابطُ الدفع مفتوحةٌ في الكبير وحده: فيه تُدمج التحصيلات بالطلبات. الأسرارُ معمّاة كما يعمّيها Laravel (قيمٌ وهميّة)
  await upsert('payment_gateways', { business_id: 7, provider: 'paymob' }, { active: true, mode: 'test', public_key: 'pk_dummy', card_integration_id: '1', secret_key: seal('sk_dummy'), hmac_secret: seal('hmac_dummy'), api_key: seal('api_dummy'), ...stamps })
  await q('update payment_gateways set secret_key = $1, hmac_secret = $1, api_key = $1 where business_id = 3', [seal('dummy')]) // بذرةُ C2 كتبتها بلا تعمية فيسقط Laravel عند قراءتها
}
export const sha = (s) => createHash('sha256').update(s).digest('hex')
export const phoneHash = (p) => createHmac('sha256', createHmac('sha256', KEY).update('ribbon-customer-portal').digest()).update('phone|' + p).digest('hex')
/** بوّابةُ العملاء للمتجر 5 (الذي يسمّيه config/storefront.php): عملاءُ بأحوال الدخول كلّها */
async function portal() {
  const [me] = await q("select password from users where email = 'admin_a@poc.test'")
  for (const k of ['c8_share', 'c8_manage', 'c8_noportal']) id[k] = await put('users', { business_id: 5, name: k, email: `${k}@poc.test`, role: 'cashier', status: 'نشط', password: me.password, permissions: ['customers'], permissions_known: '2027-01', ...stamps })
  await upsert('settings', { business_id: 5, key: 'ribbon_portal_staff' }, { value: JSON.stringify({ share: [id.c8_share], manage: [id.c8_manage] }) })
  for (const [k, uuid] of [['n_m1', 'c8-m1'], ['m_day', 'c8-m7']]) { const [o] = await q('select number, ordered_at::date::text as day from orders where client_uuid = $1', [uuid]); id[k] = k === 'm_day' ? o.day : o.number }
  const customer = async (k, phone, row = {}) => { const [made] = await q('select id from customers where business_id = 5 and name = $1', [`زبون ${k}`]); id[`r_${k}`] = made ? Number(made.id) : await put('customers', { business_id: 5, name: `زبون ${k}`, phone, language: 'ar', ...stamps, ...row }) }
  const link = (k, who, phone, row = {}) => put('customer_portal_links', { business_id: 5, customer_id: id[`r_${who}`], token_hash: sha('t' + k), nonce: sha('n' + k), phone_hash: phoneHash(phone), ...stamps, ...row }).then((n) => (id[`g_${k}`] = n))
  const device = (k, who, g, row = {}) => put('customer_portal_sessions', { business_id: 5, customer_id: id[`r_${who}`], link_id: id[`g_${g}`], token_hash: sha(sha('device-' + k)), expires_at: '2030-01-01 00:00:00', ...stamps, ...row })
  await customer('جديد', '95550001'); await customer('داخل', '95550002'); await customer('موقوف', '95550003'); await customer('بدّل هاتفه', '95550004'); await customer('بلا هاتف', null, { contact_phone: '٩٥٥٥٠٠٠٥' }); await customer('مرفوع', '95550006')
  await link('in', 'داخل', '96895550002', { last_used_at: '2026-12-20 10:11:12' }); await device('a', 'داخل', 'in'); await device('b', 'داخل', 'in'); await device('old', 'داخل', 'in', { expires_at: '2026-01-01 00:00:00' }); await device('fresh', 'داخل', 'in', { last_seen_at: new Date(Date.now() + 4 * 3600e3 - 60e3).toISOString().slice(0, 19) }); await device('closed', 'داخل', 'in', { revoked_at: at })
  await link('stop', 'موقوف', '96895550003', { revoked_at: at, revoked_by: id.admin_e, revoked_why: 'staff' })
  await link('moved', 'بدّل هاتفه', '96890000000', { last_used_at: at }); await device('c', 'بدّل هاتفه', 'moved')
  await link('lifted', 'مرفوع', '96895550006', { revoked_at: at, revoked_why: 'staff_lifted' })
}
/** طلباتٌ لأفعال الصفحة التي لا تمسّ مالًا: صفوفُها وبنودُها بلا قيودٍ ولا حركات */
async function orders() {
  // ما بيع «توصيلًا» في البذور يعود بلا تنفيذٍ ولا مستلِم إلّا من ذُكر
  const plain = { fulfillment_type: null, scheduled_for: null, recipient_name: null, recipient_phone: null, delivery_address: null }
  const order = (key, row = {}) => take(key, `d_${key}`, { ...plain, ...row })
  const review = (row) => put('reviews', { business_id: 1, rating: 5, ...stamps, ...row }), items = (key) => q('select id, product_id from order_items where order_id = $1 order by id', [id[`d_${key}`]])
  for (const k of ['new', 'confirmed', 'prep', 'ready', 'out', 'delivered', 'picked', 'done', 'cancelled', 'held', 'nophone', 'gonecustomer', 'halfwritten', 'allwritten', 'foreignitem', 'b2', 'b2done']) await order(k)
  // بنودُ ما يُصحَّح، وأصنافُه
  for (const r of await q("select o.client_uuid as u, i.id, (select array_agg(a.id order by a.id) from order_item_addons a where a.order_item_id = i.id) as extra from orders o join order_items i on i.order_id = o.id where o.client_uuid like 'c8-%' order by i.id")) { const k = r.u.slice(3); (id[`i_${k}`] ??= []).push(Number(r.id)); if (r.extra) (id[`x_${k}`] ??= []).push(...r.extra.map(Number)) }
  for (const [k, name] of Object.entries({ box: 'C8 علبة', stem: 'C8 ساق', rich: 'C8 باقةٌ بوصفة', mixed: 'C8 تشكيلة', loose: 'C8 خدمة', flower: 'C8 وردة', card: 'C8 بطاقة هديّة', far: 'C8 علبةُ الفرع', elder: 'C8 باقةٌ أقدمُ من مادّتها', newer: 'C8 مادّةٌ أحدث' })) id[`g_${k}`] = Number((await q('select id from products where business_id = 1 and name = $1', [name]))[0].id)
  id.g_theirs = Number((await q("select id from products where business_id = 2 and name = 'C8 صنف الجار'"))[0].id); id.g_rose = Number((await q("select id from products where business_id = 5 and name = 'C8 وردة البوّابة'"))[0].id); for (const [k, name] of [['pair', 'C8 باقة الفضّتين'], ['duo', 'C8 باقة البوتيكين'], ['trio', 'C8 باقةٌ وشريط']]) id[`g_${k}`] = Number((await q('select id from products where business_id = 5 and name = $1', [name]))[0].id)
  id.g_big = Number((await q('select id from product_variants where product_id = $1 order by id', [id.g_rich]))[0].id); id.g_bear = Number((await q("select id from addons where name = 'C8 دبدوب'"))[0].id); id.g_candle = Number((await q("select id from addons where name = 'C8 شمعة'"))[0].id)
  // طلباتُ الإلغاء كما باعها الصندوق: لا يُبدَّل فيها شيء
  { const [own] = await q("select l.customer_invoice_id as invoice, o.customer_id as customer, o.id from customer_invoice_orders l join orders o on o.id = l.order_id where o.client_uuid = 'c8-p-credit'"); Object.assign(id, { credit_invoice: Number(own.invoice), credit_customer: Number(own.customer), credit_order: Number(own.id) }) }
  { const [inv] = await q("select id from customer_invoices where business_id = 5 and customer_id = (select customer_id from orders where client_uuid = 'c8-m1') order by id limit 1"), [twin] = await q("select id from orders where client_uuid = 'c8-twin1'"), [first] = await q("select id from orders where client_uuid = 'c8-m1'"); Object.assign(id, { my_invoice: Number(inv.id), my_order: Number(first.id), my_twin: Number(twin.id) }) }
  // قطعُ البوتيك: لكلّ طلبٍ رقمُه، ومستحقّاتُ مكوّناته، وما ينتظر جوابًا من صفوف حاله وإشعاراته
  for (const [table, key] of [['boutique_component_dues', 'due'], ['boutique_piece_checks', 'check'], ['boutique_returns', 'back']]) for (const r of await q(`select o.client_uuid as u, x.id from ${table} x join orders o on o.id = x.order_id where o.client_uuid like 'c8-b-%' order by x.id`)) (id[`${key}_${r.u.slice(3)}`] ??= []).push(Number(r.id))
  for (const o of await q("select client_uuid as u, number, id from orders where client_uuid like 'c8-b-%'")) { id[`n_${o.u.slice(3)}`] = o.number; id[`o_${o.u.slice(3)}`] = Number(o.id) }
  for (const o of await q("select client_uuid as u, number, total from orders where client_uuid in ('c8-b-trip', 'c8-v-trip')")) id[`total_${o.u.slice(3)}`] = Number(o.total)
  for (const [k, name] of [['bq_b', 'بوتيك C8 بالبند'], ['bq_v', 'بوتيك C8 رحلة']]) id[k] = Number((await q('select id from boutiques where name = $1', [name]))[0].id)
  for (const o of await q("select client_uuid as u, number, id from orders where client_uuid like 'c8-w-%'")) { id[`n_${o.u.slice(3)}`] = o.number; id[`o_${o.u.slice(3)}`] = Number(o.id) }
  for (const [k, name] of [['lama', 'بوتيك C8 لمى'], ['reem', 'بوتيك C8 ريم'], ['bag', 'بوتيك C8 بضريبة']]) id[`bq_${k}`] = Number((await q('select id from boutiques where name = $1', [name]))[0].id)
  // المختبر: لكلّ طلبٍ مفوتَرٍ فاتورتُه وبنودُها بترتيب بنوده
  if (process.env.C8_POLICIES) {
    for (const [k, name] of [['gem', 'C8 خرزة الرحلة'], ['bag', 'C8 حقيبة ريم']]) id[`g_${k}`] = Number((await q('select id from products where business_id = 1 and name = $1', [name]))[0].id)
    { const [s] = await q("select (select last_value::int + 1 from customer_invoices_id_seq) as inv, (select last_value::int + 1 from customer_invoice_items_id_seq) as item"); id.next_invoice = s.inv; id.next_invoice_item = s.item }
    // جردٌ معتمَدٌ مشغَّلٌ للفرع الأوّل يبدأ غدًا بحساب الفاتورة: فما كُتب اليوم سبقه
    id.count_sql = `insert into stock_counts (business_id, branch_id, status, started_at, approved_at, activated_at, created_at, updated_at) values (1, ${id.b1}, 'approved', now() + interval '1 day', now(), now(), now(), now())`
    for (const o of await q("select o.client_uuid as u, o.id, o.number, o.total, l.customer_invoice_id as inv, (select array_agg(i.id order by i.order_item_id) from customer_invoice_items i where i.customer_invoice_id = l.customer_invoice_id and i.order_item_id is not null and i.parent_item_id is null) as lines from orders o left join customer_invoice_orders l on l.order_id = o.id where o.client_uuid like 'c8-_-inv%' or o.client_uuid like 'c8-v-inc%'")) { const k = o.u.slice(3); Object.assign(id, { [`n_${k}`]: o.number, [`o_${k}`]: Number(o.id), [`total_${k}`]: Number(o.total), [`inv_${k}`]: Number(o.inv), [`l_${k}`]: o.lines?.map(Number) }) }
  }
  { const [s] = await q("select last_value::int + 1 as next from boutique_returns_id_seq"); id.next_back = s.next } // الأساسُ يعيد التسلسل، فالإشعارُ الأوّل رقمُه معلوم
  for (const k of ['v-one', 'v-many', 'v-trip', 'v-tripcut', 'v-tripgone', 'v-tripstay']) { const [r] = await q('select o.number, i.id from orders o join order_items i on i.order_id = o.id where o.client_uuid = $1 order by i.boutique_id is null, i.id', [`c8-${k}`]); id[`n_${k}`] = r.number; id[`i_${k}`] = Number(r.id) }
  for (const k of ['s-box', 's-boxb2', 's-rich', 's-toy', 's-fixed', 's-after', 's-back', 's-gone', 'p-later', 'm7', 'm8', 'm9', 'mcredit', 'q-due', 'q-cheque', 'q-cut', 'q-cutall', 'q-addon', 's-twotoy']) { const [o] = await q('select id, number from orders where client_uuid = $1', [`c8-${k}`]); id[`n_${k}`] = o.number; id[`o_${k}`] = Number(o.id) }
  await order('neighbour', { number: 'C8-NB1' }) // رقمٌ لا يحمله طلبٌ في المتجر الأوّل
  await order('nobranch', { branch_id: null })
  const phoneless = { customer_id: null, recipient_phone: '٩٣٣٣ ٤٤٤٤' }; await order('recipient', phoneless)
  const waiting = { customer_id: null, is_gift: true, recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'contact_recipient', recipient_name: 'هند', scheduled_for: '2027-01-05 10:00:00' }
  await order('gift', waiting); await order('giftready', waiting)
  await order('giftknown', { is_gift: true, recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'provided', delivery_address: 'الخوير' })
  await order('notgift', { recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'contact_recipient' })
  await order('giftnomode', { is_gift: true, recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'provided' })
  await order('giftnophone', { is_gift: true, recipient_phone: '12', fulfillment_type: 'delivery', recipient_location_mode: 'contact_recipient' })
  await order('noticed', { status_notice_event: 'order_ready', status_notice_at: at }); await order('token', { review_token: 'AbCdEfGhIjKlMnOpQrStUv' })
  await order('delivery', { fulfillment_type: 'delivery', recipient_name: 'علي', recipient_phone: '91112222', delivery_address: 'مسقط', scheduled_for: '2027-01-02 09:30:00', scheduled_until: '2027-01-02 11:30:00', delivery_slot: '09:30-11:30', occasion_type: 'birthday' })
  await order('written'); await review({ order_id: id.d_written, type: 'order' }); await review({ order_id: id.d_foreignitem, type: 'order' }) // صنفُ متجرٍ آخر لا يُعدّ من بنوده، فالحكمُ لرأي الطلب
  const [half, other] = await items('halfwritten'), [whole] = await items('allwritten')
  for (const i of [half, whole]) await review({ order_item_id: i.id, type: 'product', product_id: i.product_id })
  await review({ order_item_id: other.id, type: 'order', product_id: other.product_id }) // نوعٌ آخر لا يُحسب
  await q(`insert into branch_google_places (branch_id, place_id, place_name, unlinked_at) values ($1, 'ChIJ-c8-0123456789abcdef', 'مكان', null), ($2, 'ChIJ-c8-unlinked-0123456', 'مكان', $3)`, [id.b1, id.b2, at])
  await upsert('settings', { business_id: 1, key: 'custom_occasions' }, { value: JSON.stringify(['يوم "المعلم"', ' ', 'عيد']) })
  await upsert('settings', { business_id: 1, key: 'wa_on_out_for_delivery' }, { value: '0' })
}
/** لوحةُ التجهيز: طلباتٌ بمواعيدَ حول الآن وبنودٍ بأنواعها، ومهامُّ فواتيرَ على فواتير C2 القائمة، وأوراقُها */
async function board() {
  await q('update businesses set customer_invoice_preparation_enabled = true, thermal_delivery_note_enabled = true where id = 1')
  for (const [u, b] of [['c8_prepb1', id.b1], ['c8_prepgone', id.bdead]]) await q('insert into branch_user (user_id, branch_id) values ($1, $2)', [id[u], b])
  for (const [u, only] of [['c8_prepall', ''], ['c8_preplive', ' and deleted_at is null']]) await q(`insert into branch_user (user_id, branch_id) select $1, id from branches where business_id = 1${only}`, [id[u]])
  const now = Date.now() + 4 * 3600e3, when = (days, hm) => new Date(now + days * 864e5).toISOString().slice(0, 10) + ` ${hm}:00`, soon = (h) => new Date(now + h * 3600e3).toISOString().slice(0, 19).replace('T', ' ')
  const order = (key, row = {}) => take(`p-${key}`, `p_${key}`, { fulfillment_type: 'pickup', scheduled_for: null, recipient_name: null, recipient_phone: null, delivery_address: null, ...row })
  await order('late', { scheduled_for: when(-1, '10:00'), card_message: 'بلا شوك' }); // بيعُ صندوقٍ ملاحظةُ بنده كرسالة بطاقته: بندٌ لا بطاقة
  await order('today', { scheduled_for: when(0, '23:45'), fulfillment_type: 'delivery', recipient_name: 'مها', recipient_phone: '99', delivery_address: 'السيب' })
  await order('soon', { scheduled_for: soon(1.5), channel: 'website', card_message: 'أهلًا\n\nكلّ عام وأنتم بخير' })
  await order('tomorrow', { scheduled_for: when(1, '08:00'), fulfillment_type: 'delivery', is_gift: true, recipient_location_mode: 'contact_recipient', occasion_type: 'other', occasion_text: 'افتتاح' })
  await order('later', { scheduled_for: when(9, '08:00'), fulfillment_type: 'delivery', branch_id: null, recipient_location_mode: 'contact_recipient', delivery_address: 'صحار', occasion_type: 'مناسبةٌ لي' })
  await order('nodate', { recipient_location_mode: 'provided', occasion_type: 'love', card_file: 'gift-cards/none.pdf', card_file_name: 'بطاقة.pdf', hide_sender: true, sender_name: 'س', notes: 'ملاحظة' })
  await order('odd', { scheduled_for: when(2, '09:00') }); await q("update orders set status = 'حالةٌ قديمة' where id = $1", [id.p_odd]) // حالٌ من زمنٍ مضى لا بابَ يكتبها اليوم
  await order('noprep', { fulfillment_type: null }); for (const k of ['held', 'closed', 'cancelled']) await order(k)
  await order('neighbour', { number: 'C8-NB2' })
  // وطلبُ موقعٍ صنفُه على رفٍّ وملاحظتُه رسالةُ بطاقته: صنفٌ لا بطاقة
  await q("update orders set card_message = 'للعلبة' where client_uuid = 'c8-w-pay'"); await q("update order_items set note = 'للعلبة' where id = (select min(i.id) from order_items i join orders o on o.id = i.order_id where o.client_uuid = 'c8-w-pay')")
  const cards = resolve(POC, 'laravel-ref/storage/app/private/gift-cards'); mkdirSync(cards, { recursive: true }); writeFileSync(resolve(cards, 'c8.pdf'), '%PDF-1.4\n%c8\n'); writeFileSync(resolve(cards, 'c8.png'), Buffer.from(PIXEL, 'base64')); for (const [name, body] of [['c8-page.pdf', '<html><script>alert(1)</script></html>'], ['c8-draw.png', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], ['c8-phone.heic', '\0\0\0\x18ftyphevc\0\0\0\0'], ['c8-empty.pdf', ''], ['c8-noext', 'GIF89a......']]) writeFileSync(resolve(cards, name), body)
  await order('pdf', { card_file: 'gift-cards/c8.pdf', card_file_name: 'بطاقة.pdf' }); await order('png', { card_file: 'gift-cards/c8.png' }); await order('missing', { card_file: 'gift-cards/no.pdf' }); await q("update orders set card_file = 'gift-cards/c8.pdf' where id = $1", [id.p_neighbour]); await order('plaincard', { card_file: 'gift-cards/c8.pdf', fulfillment_type: null })
  // آجلٌ لم يُدفع: يُعرض قبضُه لمن له، ومبيعةٌ فُقد عميلُها، وعلى فرعٍ آخر
  await order('credit', { fulfillment_type: 'delivery', scheduled_for: when(0, '23:50') }); await order('creditwalk', { customer_id: null }); await order('creditb2')
  const image = (name, path) => q('update products set image = $2 where name = $1', [name, path])
  await image('C8 وردة', 'products/x.jpg'); await image('C8 بطاقة هديّة', 'products/c8-shown.jpg'); await image('C8 خدمة', 'https://img.example.test/a.jpg')
  // نسخةُ عرضٍ مصنوعة لصورة البطاقة وحدها (ملفّان وهميّان على قرص النسخة المعزولة)
  const shelf = resolve(POC, 'laravel-ref/storage/app/public/products'); mkdirSync(shelf, { recursive: true }); for (const f of ['c8-shown.jpg.w1600.webp', 'c8-shown.jpg']) writeFileSync(resolve(shelf, f), 'x')
  writeFileSync(resolve(shelf, 'c8-logo.png'), Buffer.from(PIXEL, 'base64'))
  const lineOf = async (k) => { const [i] = await q('select i.id, (select a.id from order_item_addons a where a.order_item_id = i.id limit 1) as addon from order_items i where i.order_id = $1 order by i.id limit 1', [id[`p_${k}`]]); return [Number(i.id), Number(i.addon)] }
  const [line, addon] = await lineOf('late'), [other, otherAddon] = await lineOf('today')
  Object.assign(id, { x_line: line, x_addon: addon, x_other: other, x_otheraddon: otherAddon })
  await q("update order_items set variant_name = 'كبير' where id = $1", [line])
  const checked = (who, key, row = {}) => put('order_prep_checks', { business_id: 1, order_id: id[`p_${who}`], key, user_id: id.admin_a, user_name: 'مدير', ...stamps, ...row })
  await checked('late', 'task:packaging'); await checked('late', `item:${line}`); await checked('today', 'task:packaging')
  for (const [action, text, type, time] of [['status', 'التجهيز: أ', 'order', '10:00'], ['status', 'التجهيز: ب', 'order', '09:00'], ['updated', 'ليس حالة', 'order', '11:00'], ['status', 'نوعٌ آخر', 'customer', '12:00']]) await put('activity_logs', { business_id: 1, user_name: 'مدير', action, subject_type: type, subject_id: id.p_late, description: text, created_at: `2026-03-03 ${time}:00` })
  // مهامُّ الفواتير: فاتورةٌ لكلّ مهمّة
  const invoices = (await q(`select i.id from customer_invoices i where i.business_id = 1 and i.status = 'صادرة' and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id) order by i.id desc limit 14`)).map((r) => r.id), theirs = await q('select id from customer_invoices where business_id = 2 order by id limit 1')
  const task = (key, row = {}) => put('customer_invoice_preparations', { business_id: 1, customer_invoice_id: invoices.shift(), branch_id: id.b1, fulfillment_type: 'delivery', scheduled_for: when(1, '12:00'), status: 'مؤكّد', activated_at: at, activation_source: 'paymob', ...stamps, ...row }).then((n) => (id[`t_${key}`] = n))
  await task('confirmed', { recipient_name: 'ليلى', card_message: 'مبروك', card_identity_confirmed_at: at }); await task('pickup', { fulfillment_type: 'pickup', status: 'جاهز', scheduled_for: when(0, '23:55'), activation_source: 'manual', occasion_type: 'other', occasion_text: 'لقاء', is_gift: true })
  await task('out', { status: 'خرج للتوصيل', branch_id: id.b2, activation_source: 'payment' }); await task('late', { scheduled_for: when(-2, '09:00'), status: 'قيد التجهيز', branch_id: null, activation_source: null }); await task('delivered', { status: 'تم التسليم' }); await task('waiting', { activated_at: null })
  for (const k of ['pending', 'pendinglate', 'claimed', 'claimedlate', 'requested', 'printed', 'twice', 'failedgone']) await task(k, { activation_source: 'reconcile', scheduled_for: when(3, '10:00') })
  if (theirs[0]) await task('neighbour', { business_id: 2, customer_invoice_id: theirs[0].id, branch_id: id.bother })
  // واتساب: رقمٌ وقوالبُ وهميّة للمتجرين 1 و5، ومهمّةٌ في متجر RIBBON. لا أثرَ لها ما لم يُضئ السيناريو الخدمة، والرسالةُ مهمّةٌ في الطابور لا تُرسل من هنا
  for (const bid of [1, 5]) {
    await q("update whatsapp_connections set status = 'inactive' where business_id = $1", [bid]) // يختار Laravel من كلّ أرقام المتجر
    id[`w_${bid}`] = await put('whatsapp_connections', { owner_type: 'business', business_id: bid, provider: 'meta_cloud', purpose: 'notifications', status: 'active', waba_id: `c8-waba-${bid}`, phone_number_id: `c8-phone-${bid}`, display_phone_number: '+968 6000 0001', access_token: seal('synthetic'), connected_at: at, billing_exempt: true, ...stamps })
    for (const event of ['order_received', 'order_confirmed', 'order_ready', 'order_out_for_delivery', 'order_delivered']) await upsert('whatsapp_template_mappings', { scope_type: 'business', business_id: bid, event_type: event }, { template_name: `c8_${event}`, language_code: 'ar', enabled: true, meta_status: 'APPROVED', approved_languages: ['ar', 'en'], ...stamps })
  }
  const [ribbon] = await q('select id, branch_id from customer_invoices i where business_id = 5 and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id) order by id limit 1')
  await task('ribbon', { business_id: 5, customer_invoice_id: ribbon.id, branch_id: ribbon.branch_id, status: 'جديد' })
  const device = (row) => put('pos_devices', { business_id: 1, branch_id: id.b1, name: 'صندوق اللوحة', status: 'نشط', token_hash: sha('dev' + Math.random()), ...stamps, ...row }), printer = (d, row = {}) => put('pos_peripherals', { business_id: 1, pos_device_id: d, type: 'طابعة', name: 'طابعة', active: true, auto_print_customer_invoices: true, ...stamps, ...row })
  const far = await device({ branch_id: id.b2, name: 'فرعٌ آخر' }), [off, plain, idle, first, own] = [await device({ status: 'ملغى' }), await device({}), await device({}), await device({ name: 'الأوّل' }), await device({ name: 'صاحبُها' })]
  for (const d of [off, first, own, far]) await printer(d); await printer(plain, { auto_print_customer_invoices: false }); await printer(idle, { active: false })
  const job = (who, n, row) => put('print_jobs', { business_id: 1, branch_id: id.b1, pos_device_id: own, kind: 'customer_invoice_internal', subject_type: 'customer_invoice_preparation', subject_id: id[`t_${who}`], dedupe_key: `c8:${who}:${n}`, created_at: soon(-1), updated_at: soon(-1), ...row })
  await job('pending', 1, { status: 'pending' }); await job('pendinglate', 1, { status: 'pending', updated_at: soon(-30) }); await job('claimed', 1, { status: 'claimed', claimed_at: soon(-0.1), claim_expires_at: soon(2) }); await job('claimedlate', 1, { status: 'claimed', claim_expires_at: soon(-0.5) })
  await job('requested', 1, { status: 'requested', requested_at: soon(-0.5), attempts: 2, last_error: 'x' }); await job('printed', 1, { status: 'printed', printed_at: at }); await job('twice', 1, { status: 'printed', printed_at: at, confirmed_at: at }); await job('twice', 2, { status: 'failed', last_error: 'ورقٌ عالق', pos_device_id: off }); await job('failedgone', 1, { status: 'cancelled', branch_id: null })
  await job('delivered', 1, { status: 'failed' })
  // وورقتان فات موعدُهما عند الجار: فتحُ لوحتنا لا يمسّهما
  if (id.t_neighbour) for (const [n, row] of [[1, { status: 'claimed', claim_expires_at: soon(-0.5) }], [2, { status: 'pending', updated_at: soon(-30) }]]) await job('neighbour', n, { business_id: 2, branch_id: id.bother, pos_device_id: null, ...row })
}
const guests = new Map()
/** ‎g:جهاز[:لغة]‎ — زائرُ بوّابة العملاء: جلسةُ ضيفٍ من Laravel، ومعها كعكةُ جهازه إن ذُكر */
async function guest(key) {
  const [device, lang] = key.split(':'), c = {}
  if (device === 'bare') return { c, ck: () => '', sid: null } // أوّلُ زيارة: بلا جلسة
  const r = await fetch(L + '/login', { redirect: 'manual' })
  for (const l of r.headers.getSetCookie()) { const [p] = l.split(';'), i = p.indexOf('='); c[p.slice(0, i).trim()] = p.slice(i + 1) }
  const name = Object.keys(c).find((k) => k !== 'XSRF-TOKEN')
  if (device && device !== 'none') c.rb_my = cookieOf('rb_my', device === 'bad' ? 'x' : sha('device-' + device))
  if (lang) c.rb_my_lang = cookieOf('rb_my_lang', lang)
  return { c, ck: () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), sid: openCookie(name, c[name]) }
}
export const actor = async (key) => guests.get(key) ?? staff(key)
/** لا إرسالَ من الاختبار: مرجعُ Laravel بطابور ‎sync‎ أو بعنوان Meta الحقيقيّ يحاول الاتّصال من الطلب نفسه (c8/hooks.py يضبطهما، ثمّ يُعاد تشغيلُه) */
const ENV = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8'), last = (k) => [...ENV.matchAll(new RegExp(`^${k}=(.*)$`, 'gm'))].at(-1)?.[1]
if (last('QUEUE_CONNECTION') !== 'database' || !['META_GRAPH_URL', 'INSTAGRAM_UNIFIED_GRAPH_URL'].every((k) => last(k)?.startsWith('http://127.0.0.1:'))) throw new Error('c8: laravel-ref/.env يسمح بالإرسال — شغّل python3 c8/hooks.py ثمّ أعد تشغيل Laravel')
export const world = (actors, work) => c4World([], async () => {
  await seed()
  id.n_b1 = (await q('select name from branches where id = $1', [id.b1]))[0].name; id.admin_a_user = Number((await q("select id from users where email = 'admin_a@poc.test'"))[0].id); id.u_full = Number((await q("select id from customers where business_id = 1 and name = 'عميل كامل'"))[0].id)
  for (const a of actors) if (a.startsWith('g:')) guests.set(a, await guest(a.slice(2))); else await staff(a)
  if (actors.includes('c8_branch')) await patch((await staff('c8_branch')).sid, { current_branch: id.b1 })
  await state.createBaseline()
  return work()
})

/** كعكةٌ معمّاة كما يعمّيها Laravel (EncryptCookies) */
export function cookieOf(name, value) {
  const key = Buffer.from(KEY.replace('base64:', ''), 'base64'), iv = randomBytes(16), c = createCipheriv('aes-256-cbc', key, iv)
  const text = createHmac('sha1', key).update(name + 'v2').digest('hex') + '|' + value, v = Buffer.concat([c.update(text, 'utf8'), c.final()]).toString('base64'), i = iv.toString('base64')
  return encodeURIComponent(Buffer.from(JSON.stringify({ iv: i, value: v, mac: createHmac('sha256', key).update(i + v).digest('hex'), tag: '' })).toString('base64'))
}
export function openCookie(name, raw) {
  const key = Buffer.from(KEY.replace('base64:', ''), 'base64'), p = JSON.parse(Buffer.from(decodeURIComponent(raw), 'base64').toString()), d = createDecipheriv('aes-256-cbc', key, Buffer.from(p.iv, 'base64'))
  return Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()]).toString().replace(/^[0-9a-f]{40}\|/, '')
}
