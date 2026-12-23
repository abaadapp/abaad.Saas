// C8 — عالمُ الاختبار فوق عالم C4: لقطتُه واستعادتُه وفاعلوه، ثمّ فاعلو القسم وبياناتُه، ثمّ لقطةُ الأساس من جديد.
import { createCipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from '../c4/lib.mjs'
import { actor, id, patch, q, state, world as c4World } from '../c4/world.mjs'
export * from '../c4/world.mjs'
export { POC } from '../c4/lib.mjs'

const KEY = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
/** [المفتاح، الدور، أعمدة] في المتجر 1 */
const PEOPLE = [
  ['c8_cust', 'cashier', { permissions: ['customers', 'dashboard'], permissions_known: '2027-01' }],
  ['c8_custset', 'cashier', { permissions: ['customers', 'settings', 'customerPoints.adjust', 'customer.block_override'], permissions_known: '2027-01' }],
  ['c8_orders', 'cashier', { permissions: ['orders', 'dashboard'], permissions_known: '2027-01' }],
  ['c8_prep', 'cashier', { permissions: ['preparation'], permissions_known: '2027-01' }],
  ['c8_prepb1', 'cashier', { permissions: ['preparation', 'preparation.cancel', 'customerPayment.create', 'customerInvoice.preparation.edit'], permissions_known: '2027-01' }],
  ['c8_prepgone', 'cashier', { permissions: ['preparation'], permissions_known: '2027-01' }],
  ['c8_branch', 'admin', { permissions_known: '2027-01' }], // جلستُه على الفرع الأوّل وحده
  ['c8_mkt', 'cashier', { permissions: ['marketing', 'dashboard'], permissions_known: '2027-01' }],
]
export const put = async (table, row) => {
  const keys = Object.keys(row)
  const value = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)
  return Number((await q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`, keys.map((k) => value(row[k]))))[0].id)
}
const at = '2026-02-03 04:05:06', stamps = { created_at: at, updated_at: at }
async function seed() {
  const [me] = await q("select password from users where email = 'admin_a@poc.test'")
  for (const [key, role, extra] of PEOPLE) id[key] = await put('users', { business_id: 1, name: `موظف ${key}`, email: `${key}@poc.test`, role, status: 'نشط', password: me.password, ...stamps, ...extra })
  const coupon = (key, row) => put('coupons', { business_id: 1, code: key, type: 'نسبة', value: '10.000', min_order: '0', active: true, ...stamps, ...row }).then((n) => (id[`k_${key}`] = n))
  await coupon('SAVE10', {})
  await coupon('OFF', { active: false, type: 'مبلغ', value: '2.500' })
  await coupon('LIMITED', { max_uses: 5, used_count: 3, per_customer_limit: 2, per_customer_since: '2026-03-01 10:00:00' })
  await coupon('WASLIMITED', { per_customer_since: '2026-03-01 10:00:00' })
  await coupon('NEIGHBOUR', { business_id: 2 })
  const customer = (key, row) => put('customers', { business_id: 1, name: `عميل ${key}`, phone: null, language: 'ar', points: 0, ...stamps, ...row }).then((n) => (id[`u_${key}`] = n))
  await customer('كامل', { name_en: 'Full', phone: '91230001', email: 'full@example.test', tax_number: 'T1', address: 'مسقط', branch_id: id.b1, points: 120, birth_day: 5, birth_month: 6, birth_year: 1990, notes: 'ملاحظة' })
  await customer('فارغ', { language: null })
  await customer('محظور', { phone: '+96891230002', alert_type: 'block', alert_reason: 'سبب' })
  await customer('محذَّر', { phone: '0123', alert_type: 'warning', alert_reason: 'انتبه' })
  await customer('محذوف', { phone: '91230009', deleted_at: '2026-12-01 01:02:03' })
  await customer('عناوين', {})
  await customer('جار', { business_id: 2, phone: '91230077', points: 50 })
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
    const payments = await q('select p.id, p.customer_id, p.amount, p.occurred_at::text as at, (select min(customer_invoice_id) from customer_payment_allocations a where a.customer_payment_id = p.id) as invoice from customer_payments p where p.business_id = $1 and p.cancelled_at is null order by p.id limit 12', [bid])
    const owner = bid === 1 ? id.admin_a : id['c2-big']
    for (const [i, p] of payments.entries()) await link(`${bid}-${i}`, { business_id: bid, customer_id: p.customer_id, customer_invoice_id: i % 4 === 3 ? null : p.invoice, customer_payment_id: p.id, amount: p.amount, status: 'paid', paid_at: `2026-1${i % 2}-0${(i % 9) + 1} 1${i % 10}:15:30`, provider_transaction_id: `TX${bid}${i}`, short_url: 'https://pay.example.test/x', created_by: i % 3 ? owner : null, description: i % 2 ? 'وصف' : null, meta: [null, { extra_transactions: ['9'] }, { provider_refund: 'refunded' }, { provider_refunds: { 5: 100 } }, { excess: 0.5 }, {}][i % 6] })
    const [one] = await q('select id from customers where business_id = $1 order by id limit 1', [bid])
    await link(`${bid}-open`, { business_id: bid, customer_id: one.id, expires_at: '2030-01-01 00:00:00', short_url: 'https://pay.example.test/y' })
    await link(`${bid}-late`, { business_id: bid, customer_id: one.id, expires_at: '2026-12-01 00:00:00' })
    await link(`${bid}-cancelled`, { business_id: bid, customer_id: one.id, status: 'cancelled', short_url: 'https://pay.example.test/z', error: 'أُلغي' })
    await link(`${bid}-failed`, { business_id: bid, customer_id: one.id, status: 'failed' })
  }
  // روابطُ الدفع مفتوحةٌ في الكبير وحده: فيه تُدمج التحصيلات بالطلبات. الأسرارُ معمّاة كما يعمّيها Laravel (قيمٌ وهميّة)
  const seal = (text) => { const iv = randomBytes(16), c = createCipheriv('aes-256-cbc', Buffer.from(KEY.replace('base64:', ''), 'base64'), iv), value = Buffer.concat([c.update(text, 'utf8'), c.final()]).toString('base64'), i = iv.toString('base64'); return Buffer.from(JSON.stringify({ iv: i, value, mac: createHmac('sha256', Buffer.from(KEY.replace('base64:', ''), 'base64')).update(i + value).digest('hex'), tag: '' })).toString('base64') }
  await put('payment_gateways', { business_id: 7, provider: 'paymob', active: true, mode: 'test', public_key: 'pk_dummy', card_integration_id: '1', secret_key: seal('sk_dummy'), hmac_secret: seal('hmac_dummy'), api_key: seal('api_dummy'), ...stamps })
  await q('update payment_gateways set secret_key = $1, hmac_secret = $1, api_key = $1 where business_id = 3', [seal('dummy')]) // بذرةُ C2 كتبتها بلا تعمية فيسقط Laravel عند قراءتها
}
export const sha = (s) => createHash('sha256').update(s).digest('hex')
/** بوّابةُ العملاء للمتجر 5 (الذي يسمّيه config/storefront.php): عملاءُ بأحوال الدخول كلّها */
async function portal() {
  const secret = createHmac('sha256', KEY).update('ribbon-customer-portal').digest(), phoneHash = (p) => createHmac('sha256', secret).update('phone|' + p).digest('hex')
  const [me] = await q("select password from users where email = 'admin_a@poc.test'")
  for (const k of ['c8_share', 'c8_manage', 'c8_noportal']) id[k] = await put('users', { business_id: 5, name: k, email: `${k}@poc.test`, role: 'cashier', status: 'نشط', password: me.password, permissions: ['customers'], permissions_known: '2027-01', ...stamps })
  await put('settings', { business_id: 5, key: 'ribbon_portal_staff', value: JSON.stringify({ share: [id.c8_share], manage: [id.c8_manage] }) })
  const customer = (k, phone, row = {}) => put('customers', { business_id: 5, name: `زبون ${k}`, phone, language: 'ar', points: 40, ...stamps, ...row }).then((n) => (id[`r_${k}`] = n))
  const link = (k, who, phone, row = {}) => put('customer_portal_links', { business_id: 5, customer_id: id[`r_${who}`], token_hash: sha('t' + k), nonce: sha('n' + k), phone_hash: phoneHash(phone), ...stamps, ...row }).then((n) => (id[`g_${k}`] = n))
  const device = (k, who, g, row = {}) => put('customer_portal_sessions', { business_id: 5, customer_id: id[`r_${who}`], link_id: id[`g_${g}`], token_hash: sha(sha('device-' + k)), expires_at: '2030-01-01 00:00:00', ...stamps, ...row })
  await customer('جديد', '95550001'); await customer('داخل', '95550002'); await customer('موقوف', '95550003'); await customer('بدّل هاتفه', '95550004'); await customer('بلا هاتف', null, { contact_phone: '٩٥٥٥٠٠٠٥' }); await customer('مرفوع', '95550006')
  await link('in', 'داخل', '96895550002', { last_used_at: '2026-12-20 10:11:12' }); await device('a', 'داخل', 'in'); await device('b', 'داخل', 'in'); await device('old', 'داخل', 'in', { expires_at: '2026-01-01 00:00:00' })
  await link('stop', 'موقوف', '96895550003', { revoked_at: at, revoked_by: id.admin_e, revoked_why: 'staff' })
  await link('moved', 'بدّل هاتفه', '96890000000', { last_used_at: at }); await device('c', 'بدّل هاتفه', 'moved')
  await link('lifted', 'مرفوع', '96895550006', { revoked_at: at, revoked_why: 'staff_lifted' })
}
/** طلباتٌ لأفعال الصفحة التي لا تمسّ مالًا: صفوفُها وبنودُها بلا قيودٍ ولا حركات */
async function orders() {
  const order = (key, row = {}) => put('orders', { business_id: 1, number: `C8-${key}`, customer_id: id['u_كامل'], customer_name: 'عميل كامل', status: 'جديد', branch_id: id.b1, total: '1234.500', subtotal: '1234.500', ordered_at: at, ...stamps, ...row }).then((n) => (id[`d_${key}`] = n))
  const product = async (bid) => (await q('select id from products where business_id = $1 and deleted_at is null order by id limit 1', [bid]))[0].id
  const item = (key, who, row = {}) => put('order_items', { order_id: id[`d_${who}`], name: key, price: 1, quantity: 1, total: 1, ...stamps, ...row }).then((n) => (id[`i_${key}`] = n))
  const review = (row) => put('reviews', { business_id: 1, rating: 5, ...stamps, ...row })
  for (const [k, status] of Object.entries({ new: 'جديد', confirmed: 'مؤكّد', prep: 'قيد التجهيز', ready: 'جاهز', out: 'خرج للتوصيل', delivered: 'تم التسليم', picked: 'تم الاستلام', done: 'مكتمل', cancelled: 'ملغي' })) await order(k, { status })
  await order('b2', { branch_id: id.b2, status: 'جاهز' })
  await order('held', { is_held: true })
  await order('nobranch', { branch_id: null, status: 'تم التسليم' })
  await order('nophone', { customer_id: null, customer_name: 'زائر', status: 'تم التسليم' })
  await order('recipient', { customer_id: null, recipient_phone: '٩٣٣٣ ٤٤٤٤', status: 'جاهز' })
  await order('gift', { customer_id: null, is_gift: true, recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'contact_recipient', recipient_name: 'هند', scheduled_for: '2027-01-05 10:00:00' })
  await order('giftknown', { is_gift: true, recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'provided', delivery_address: 'الخوير' })
  await order('notgift', { recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'contact_recipient' })
  await order('giftnomode', { is_gift: true, recipient_phone: '93334444', fulfillment_type: 'delivery', recipient_location_mode: 'provided' })
  await order('giftnophone', { is_gift: true, recipient_phone: '12', fulfillment_type: 'delivery', recipient_location_mode: 'contact_recipient' })
  await order('gonecustomer', { customer_id: id['u_محذوف'], status: 'جاهز' })
  await order('noticed', { status: 'جاهز', status_notice_event: 'order_ready', status_notice_at: at })
  await order('token', { status: 'تم التسليم', review_token: 'AbCdEfGhIjKlMnOpQrStUv' })
  await order('written', { status: 'مكتمل' }); await review({ order_id: id.d_written, type: 'order' })
  await order('halfwritten', { status: 'مكتمل' }); await order('allwritten', { status: 'مكتمل' }); await order('foreignitem', { status: 'مكتمل' })
  const mine = await product(1), theirs = await product(2)
  await item('h1', 'halfwritten', { product_id: mine }); await item('h2', 'halfwritten', { product_id: mine }); await item('w1', 'allwritten', { product_id: mine }); await item('f1', 'foreignitem', { product_id: theirs })
  for (const k of ['h1', 'w1']) await review({ order_item_id: id[`i_${k}`], type: 'product', product_id: mine })
  await review({ order_id: id.d_foreignitem, type: 'order' }) // صنفُ متجرٍ آخر لا يُعدّ من بنوده، فالحكمُ لرأي الطلب
  await review({ order_item_id: id.i_h2, type: 'order', product_id: mine }) // نوعٌ آخر لا يُحسب
  await order('delivery', { status: 'مؤكّد', fulfillment_type: 'delivery', recipient_name: 'علي', recipient_phone: '91112222', delivery_address: 'مسقط', scheduled_for: '2027-01-02 09:30:00', scheduled_until: '2027-01-02 11:30:00', delivery_slot: '09:30-11:30', occasion_type: 'birthday' })
  await order('neighbour', { business_id: 2, customer_id: id['u_جار'], branch_id: id.bother })
  await q(`insert into branch_google_places (branch_id, place_id, place_name, unlinked_at) values ($1, 'ChIJ-c8-0123456789abcdef', 'مكان', null), ($2, 'ChIJ-c8-unlinked-0123456', 'مكان', $3)`, [id.b1, id.b2, at])
  await put('settings', { business_id: 1, key: 'custom_occasions', value: JSON.stringify(['يوم "المعلم"', ' ', 'عيد']) })
  await put('settings', { business_id: 1, key: 'wa_on_out_for_delivery', value: '0' })
}
/** لوحةُ التجهيز: طلباتٌ بمواعيدَ حول الآن وبنودٍ بأنواعها، ومهامُّ فواتيرَ على فواتير C2 القائمة، وأوراقُها */
async function board() {
  await q('update businesses set customer_invoice_preparation_enabled = true, thermal_delivery_note_enabled = true where id = 1')
  for (const [u, b] of [['c8_prepb1', id.b1], ['c8_prepgone', id.bdead]]) await q('insert into branch_user (user_id, branch_id) values ($1, $2)', [id[u], b])
  const now = Date.now() + 4 * 3600e3, when = (days, hm) => new Date(now + days * 864e5).toISOString().slice(0, 10) + ` ${hm}:00`, soon = (h) => new Date(now + h * 3600e3).toISOString().slice(0, 19).replace('T', ' ')
  const order = (key, row = {}) => put('orders', { business_id: 1, number: `C8P-${key}`, customer_id: id['u_كامل'], customer_name: 'عميل كامل', status: 'مؤكّد', branch_id: id.b1, branch: 'فرع أوّل', channel: 'pos', total: '12.345', subtotal: '12.345', ordered_at: at, fulfillment_type: 'pickup', ...stamps, ...row }).then((n) => (id[`p_${key}`] = n))
  const item = (who, row) => put('order_items', { order_id: id[`p_${who}`], name: 'صنف', price: '1.500', quantity: 2, total: '3.000', ...stamps, ...row })
  const product = (row) => put('products', { business_id: 1, name: 'منتج لوحة', price: 1, cost: 0, quantity: 0, ...stamps, ...row })
  await order('late', { scheduled_for: when(-1, '10:00'), status: 'قيد التجهيز' }); await order('today', { scheduled_for: when(0, '23:45'), status: 'جاهز', fulfillment_type: 'delivery', recipient_name: 'مها', recipient_phone: '99', delivery_address: 'السيب' })
  await order('soon', { scheduled_for: soon(1.5), status: 'جديد', channel: 'website', card_message: 'أهلًا\n\nكلّ عام وأنتم بخير', customer_id: null })
  await order('tomorrow', { scheduled_for: when(1, '08:00'), status: 'خرج للتوصيل', fulfillment_type: 'delivery', branch_id: id.b2, is_gift: true, recipient_location_mode: 'contact_recipient', occasion_type: 'other', occasion_text: 'افتتاح' })
  await order('later', { scheduled_for: when(9, '08:00'), status: 'تعذّر التوصيل', fulfillment_type: 'delivery', branch_id: null, recipient_location_mode: 'contact_recipient', delivery_address: 'صحار', occasion_type: 'مناسبةٌ لي' })
  await order('nodate', { status: 'مؤكّد', recipient_location_mode: 'provided', occasion_type: 'love', card_file: 'gift-cards/none.pdf', card_file_name: 'بطاقة.pdf', hide_sender: true, sender_name: 'س', notes: 'ملاحظة' }); await order('odd', { status: 'حالةٌ قديمة', scheduled_for: when(2, '09:00') })
  await order('noprep', { fulfillment_type: null }); await order('held', { is_held: true }); await order('closed', { status: 'تم الاستلام' }); await order('cancelled', { status: 'ملغي' })
  await order('neighbour', { business_id: 2, branch_id: id.bother, customer_id: null })
  // آجلٌ لم يُدفع: يُعرض قبضُه لمن له، ومبيعةٌ بلا عميل، وعلى فرعٍ آخر
  await order('credit', { payment_status: 'غير مدفوع', payment_method: 'آجل', fulfillment_type: 'delivery', scheduled_for: when(0, '23:50') }); await order('creditwalk', { payment_status: 'غير مدفوع', payment_method: 'آجل', customer_id: null }); await order('creditb2', { payment_status: 'غير مدفوع', payment_method: 'آجل', branch_id: id.b2 }); await order('creditzero', { payment_status: 'غير مدفوع', total: 0 })
  const [flower, card, gone, loose, foreign] = [await product({ image: 'products/x.jpg' }), await product({ is_gift_card: true, image: 'products/c8-shown.jpg' }), await product({ image: 'products/gone.jpg', deleted_at: at, tracks_stock: false }), await product({ tracks_stock: false, image: 'https://img.example.test/a.jpg' }), await product({ business_id: 2, image: 'products/theirs.jpg', is_gift_card: true })]
  // نسخةُ عرضٍ مصنوعة لصورة البطاقة وحدها (ملفّان وهميّان على قرص النسخة المعزولة)
  const shelf = resolve(POC, 'laravel-ref/storage/app/public/products'); mkdirSync(shelf, { recursive: true }); for (const f of ['c8-shown.jpg.w1600.webp', 'c8-shown.jpg']) writeFileSync(resolve(shelf, f), 'x')
  const line = await item('late', { product_id: flower, variant_name: 'كبير', note: 'بلا شوك' }), other = await item('today', { product_id: flower })
  id.x_line = line; id.x_other = other
  const addon = (i, row) => put('order_item_addons', { order_item_id: i, name: 'شمعة', unit_price: 1, quantity: 1, total: 1, ...stamps, ...row })
  id.x_addon = await addon(line, { name_en: 'Candle' }); id.x_otheraddon = await addon(other, {})
  for (const row of [{ product_id: card, note: 'أيّ نصّ' }, { product_id: gone, note: 'أهلًا' }, { product_id: loose, note: 'كلّ عام وأنتم بخير' }, { product_id: flower, note: 'أهلًا' }, { product_id: loose, note: 'غيره' }, { product_id: null, note: 'أهلًا' }, { product_id: foreign, note: '' }]) await item('soon', row)
  const custom = await item('nodate', { name: 'تنسيق', custom_details: { v: 2, template: { name: 'باقة', name_en: 'Bouquet' }, fields: [{ label: 'اللون', label_en: 'Colour', internal: false, values: [{ label: 'أحمر', label_en: 'Red' }, { label: 'أبيض' }] }, { label: 'سرّ', internal: true, values: [] }] } })
  await item('nodate', { name: 'قديم', custom_details: { colors: ['أحمر', ' ', 'أصفر'], packaging_label: 'كرافت', florist_notes: 'رطّبها' } }); await item('nodate', { name: 'بلا قالب', product_id: null })
  for (const row of [{ name: 'ورد', quantity: '3.500' }, { name: 'شريط', quantity: 1 }]) await put('order_item_components', { order_item_id: custom, ...row, ...stamps })
  const checked = (who, key, row = {}) => put('order_prep_checks', { business_id: 1, order_id: id[`p_${who}`], key, user_id: id.admin_a, user_name: 'مدير', ...stamps, ...row })
  await checked('late', 'task:packaging'); await checked('late', `item:${line}`); await checked('today', 'task:packaging')
  for (const [action, text, type, time] of [['status', 'التجهيز: أ', 'order', '10:00'], ['status', 'التجهيز: ب', 'order', '09:00'], ['updated', 'ليس حالة', 'order', '11:00'], ['status', 'نوعٌ آخر', 'customer', '12:00']]) await put('activity_logs', { business_id: 1, user_name: 'مدير', action, subject_type: type, subject_id: id.p_late, description: text, created_at: `2026-03-03 ${time}:00` })
  // مهامُّ الفواتير: فاتورةٌ لكلّ مهمّة
  const invoices = (await q(`select i.id from customer_invoices i where i.business_id = 1 and i.status <> 'مسودة' order by i.id limit 14`)).map((r) => r.id), theirs = await q('select id from customer_invoices where business_id = 2 order by id limit 1')
  const task = (key, row = {}) => put('customer_invoice_preparations', { business_id: 1, customer_invoice_id: invoices.shift(), branch_id: id.b1, fulfillment_type: 'delivery', scheduled_for: when(1, '12:00'), status: 'مؤكّد', activated_at: at, activation_source: 'paymob', ...stamps, ...row }).then((n) => (id[`t_${key}`] = n))
  await task('confirmed', { recipient_name: 'ليلى', card_message: 'مبروك', card_identity_confirmed_at: at }); await task('pickup', { fulfillment_type: 'pickup', status: 'جاهز', scheduled_for: when(0, '23:55'), activation_source: 'manual', occasion_type: 'other', occasion_text: 'لقاء', is_gift: true })
  await task('out', { status: 'خرج للتوصيل', branch_id: id.b2, activation_source: 'payment' }); await task('late', { scheduled_for: when(-2, '09:00'), status: 'قيد التجهيز', branch_id: null, activation_source: null }); await task('delivered', { status: 'تم التسليم' }); await task('waiting', { status: null, activated_at: null })
  for (const k of ['pending', 'pendinglate', 'claimed', 'claimedlate', 'requested', 'printed', 'twice', 'failedgone']) await task(k, { activation_source: 'reconcile', scheduled_for: when(3, '10:00') })
  if (theirs[0]) await task('neighbour', { business_id: 2, customer_invoice_id: theirs[0].id, branch_id: id.bother })
  const device = (row) => put('pos_devices', { business_id: 1, branch_id: id.b1, name: 'صندوق اللوحة', status: 'نشط', token_hash: sha('dev' + Math.random()), ...stamps, ...row }), printer = (d, row = {}) => put('pos_peripherals', { business_id: 1, pos_device_id: d, type: 'طابعة', name: 'طابعة', active: true, auto_print_customer_invoices: true, ...stamps, ...row })
  const [off, plain, idle, first, own, far] = [await device({ status: 'ملغى' }), await device({}), await device({}), await device({ name: 'الأوّل' }), await device({ name: 'صاحبُها' }), await device({ branch_id: id.b2, name: 'فرعٌ آخر' })]
  for (const d of [off, first, own, far]) await printer(d); await printer(plain, { auto_print_customer_invoices: false }); await printer(idle, { active: false })
  const job = (who, n, row) => put('print_jobs', { business_id: 1, branch_id: id.b1, pos_device_id: own, kind: 'customer_invoice_internal', subject_type: 'customer_invoice_preparation', subject_id: id[`t_${who}`], dedupe_key: `c8:${who}:${n}`, created_at: soon(-1), updated_at: soon(-1), ...row })
  await job('pending', 1, { status: 'pending' }); await job('pendinglate', 1, { status: 'pending', updated_at: soon(-30) }); await job('claimed', 1, { status: 'claimed', claimed_at: soon(-0.1), claim_expires_at: soon(2) }); await job('claimedlate', 1, { status: 'claimed', claim_expires_at: soon(-0.5) })
  await job('requested', 1, { status: 'requested', requested_at: soon(-0.5), attempts: 2, last_error: 'x' }); await job('printed', 1, { status: 'printed', printed_at: at }); await job('twice', 1, { status: 'printed', printed_at: at, confirmed_at: at }); await job('twice', 2, { status: 'failed', last_error: 'ورقٌ عالق', pos_device_id: off }); await job('failedgone', 1, { status: 'cancelled', branch_id: null })
  await job('delivered', 1, { status: 'failed' })
}
export const world = (actors, work) => c4World([], async () => {
  await seed()
  for (const a of actors) await actor(a)
  if (actors.includes('c8_branch')) await patch((await actor('c8_branch')).sid, { current_branch: id.b1 })
  await state.createBaseline()
  return work()
})
