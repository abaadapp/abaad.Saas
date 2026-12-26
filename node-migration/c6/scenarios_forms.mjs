// C6 — سيناريوهات الأفعال المولَّدة (pages.ts): حفظُ الفاتورة، والمعاينة، والهويّة، والمرفقات، والتجهيز، والتعديل، والتذكير، وواتساب، والصفحات العامّة
const PDF = Buffer.from('%PDF-1.4\n%c6\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'), PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { POC } from './lib.mjs'
import { line, template, wa as whatsappOn } from './whatsapp.mjs'
export default function forms(id, add, { post, put, del, get, en }) {
  const I = '/admin/customer-invoices', { customer, product, invoice } = id, set = (key, value, bid = 1) => [`delete from settings where business_id = ${bid} and key = '${key}'`, `insert into settings (business_id, key, value) values (${bid}, '${key}', '${value}')`]
  const item = (description, quantity, unit_price, more = {}) => ({ description, quantity, unit_price, ...more }), rose = { product_id: product.ROSE }, ten = { product_id: product.TEN }
  const body = (more = {}) => ({ customer_id: customer.hotel, issued_at: id.today, payment_method: 'آجل', items: [item('باقة ورد', 2, 12.5, rose), item('خدمة تنسيق', 1.5, 7.335, { discount: 1.005 })], ...more })
  const save = (more, step) => post(I, body(more), step), open = `${I}/{last}`
  const closed = set('books_closed_through', '2099-01-31'), loyal = [...set('loyalty_enabled', '1'), `update plans set capabilities = '["loyalty"]'`, `insert into point_transactions (business_id, customer_id, type, points, balance_after, created_at, updated_at) values (1, ${customer.hotel}, 'adjust', 5000, 5000, now(), now())`, `update customers set points = 5000 where id = ${customer.hotel}`]
  // ── الحفظ ──
  add('save/مسودّة', 'admin_a', save())
  add('save/مسودّةٌ بكلّ الحقول', 'admin_a', save({ due_at: '2027-02-01', payment_terms_days: 45, po_number: ' PO-1 ', contract_number: 'C-2', external_reference: 'X', department: 'مشتريات', cost_center: 'CC', attention_to: 'سالم', notes: 'ملاحظة\nسطران', internal_notes: 'سرّ', form_token: 'tok-1', items: [item('أ', 1, 0), item('ب', 0.333, 1000.125, { tax_rate: 0 }), item('ج', 3, 1.115, { tax_rate: 12.5, discount: 0.5 }), item('د', '2', '3.5', { tax_rate: '' })] }))
  add('save/وأُصدرت', 'admin_a', save({ issue: true }))
  add('save/وأُصدرت بالإنجليزيّة', 'admin_a', save({ issue: '1', customer_id: customer.plain }), { before: en })
  // قائمةُ صلاحياته كما يقرؤها ‎PermissionList‎: سليمةً، ومرمَّزةً مرّتين (استعادةٌ قديمة)، ولا تُفكّ فلا يُفتح له شيء
  add('save/موظّفٌ بقائمته', 'c6_issue', save({ issue: true }))
  add('save/موظّفٌ وقائمتُه مرمَّزةٌ مرّتين', 'c6_issue', save({ issue: true }), { before: `update users set permissions = to_json(permissions::text) where id = ${id.user?.c6_issue}` })
  add('save/موظّفٌ وقائمتُه لا تُفكّ', 'c6_issue', save({ issue: true }), { before: `update users set permissions = to_json('[orders'::text) where id = ${id.user?.c6_issue}` })
  for (const [m, more] of [['نقدي', {}], ['تحويل', { bank_account_id: id.bank, payment_reference: 'TR-9' }], ['بطاقة', { bank_account_id: id.bank }], ['شيك', { cheque_due_at: '2027-01-15', bank_account_id: id.bank, payment_reference: 'CHQ' }], ['محفظة', {}]]) add(`save/وحُصّلت ${m}`, 'admin_a', save({ issue: true, payment_method: m, ...more }))
  add('save/وحُصّل بعضُها', 'admin_a', save({ issue: true, payment_method: 'نقدي', paid_amount: 10.5, payment_date: id.today }))
  add('save/المدفوعُ أكبر من الإجمالي', 'admin_a', save({ issue: true, payment_method: 'نقدي', paid_amount: 9999 }))
  add('save/بصفرٍ ومحصَّلة', 'admin_a', save({ issue: true, payment_method: 'نقدي', items: [item('هديّة', 1, 0)] }))
  add('save/تحصيلٌ على مسودّة', 'admin_a', save({ payment_method: 'نقدي' }))
  add('save/النموذجُ نفسُه مرّتين', 'admin_a', [save({ form_token: 'same' }), save({ form_token: 'same' }), save({ form_token: 'same', issue: true })])
  add('save/النموذجُ نفسُه بعد الإصدار', 'admin_a', [save({ form_token: 'same', issue: true }), save({ form_token: 'same', issue: true })])
  add('save/النموذجُ نفسُه معًا', 'admin_a', { parallel: [save({ form_token: 'twin', issue: true }), save({ form_token: 'twin', issue: true })] }, { probe: "select count(*) n, count(distinct number) d from customer_invoices where form_token = 'twin'" })
  add('save/إصداران معًا', 'admin_a', { parallel: [save({ issue: true }), save({ issue: true }, { as: 'manager_a' })] }, { probe: 'select number from customer_invoices order by number desc limit 2' })
  add('save/الدفاترُ مقفلة', 'admin_a', [save({ issue: true }), save({ issue: true, issued_at: '2026-01-05' })], { before: closed })
  add('save/الدفاترُ مقفلة والعميلُ JSON', 'admin_a', save({ issue: true }, { headers: { Accept: 'application/json' } }), { before: closed })
  add('save/مسودّةٌ والدفاترُ مقفلة', 'admin_a', save(), { before: closed })
  add('save/صنفٌ بشكله وإضافاته', 'admin_a', [save({ items: [item('باقة', 2, 5, { ...rose, addons: [{ addon_id: 82, included: true }] })] }), save({ issue: true, items: [item('باقة', 2, 15.5, { ...rose, variant_id: 91, note: 'بلا شوك', options: [{ label: 'اللون', value: 'أحمر' }, { label: '', value: '' }], addons: [{ addon_id: 81, quantity: 2 }, { addon_id: 84, included: true }] }), item('إضافةٌ وحدها', 1, 3, { addon_id: 81 }), item('عطر', 1, 45, { ...ten, addons: [{ addon_id: 81 }] })] }), { ...get(`${I}/{invoice}`), last: true }, post(`${I}/preview`, body({ items: [item('باقة', 1, 9, { ...rose, addons: [{ addon_id: 81, quantity: 3 }, { addon_id: 84, included: true }] })] }), { headers: { Accept: 'application/json' } })],
    { before: [`insert into product_variants (id, business_id, product_id, name, name_en, price, active, sort_order) values (91, 1, ${product.ROSE}, 'كبير', 'Large', 15.5, true, 1)`, "insert into addons (id, business_id, name, name_en, price, active, scope) values (81, 1, 'تغليف', 'Wrap', 1.25, true, 'all'), (82, 1, 'بطاقة', null, 0.5, true, 'all'), (83, 2, 'للجار', null, 0.5, true, 'all'), (84, 1, 'شريط', 'Ribbon', 0, true, 'all')"] })
  add('save/أسماءُ البنود بلغتيها', 'admin_a', [save({ items: [item('باقة ورد', 1, 5, { ...rose, variant_id: 91 }), item('باقة ورد — كبير', 1, 5, { ...rose, variant_id: 91 }), item('باقة ورد', 1, 5, rose), item('اسمٌ كتبه التاجر', 1, 5, { ...rose, variant_id: 92 }), item('عطر عود', 1, 5, { ...ten, variant_id: 93 })] }), { ...get(`${I}/{invoice}`), last: true }],
    { before: [`update products set name_en = 'Rose bouquet' where id = ${product.ROSE}`, `insert into product_variants (id, business_id, product_id, name, name_en, price, active, sort_order) values (91, 1, ${product.ROSE}, 'كبير', 'Large', 15.5, true, 1), (92, 1, ${product.ROSE}, 'صغير', null, 5, true, 2), (93, 1, ${product.TEN}, 'وسط', 'Medium', 5, true, 1)`, ...set('customer_invoice_language', 'en')] })
  add('save/إضافةُ الجار وشكلُ صنفٍ آخر', 'admin_a', [save({ items: [item('ا', 1, 1, { addon_id: 83 })] }), save({ items: [item('ا', 1, 1, { ...ten, variant_id: 91 })] }), save({ items: [item('ا', 1, 1, { product_id: product.OTHER })] }), save({ items: [item('ا', 1, 1, { addon_id: 81, product_id: product.ROSE })] }), save({ items: [item('ا', 1, 1, { ...rose, addons: [{ quantity: 1 }, { addon_id: 83 }] })] })],
    { before: [`insert into product_variants (id, business_id, product_id, name, price, active, sort_order) values (91, 1, ${product.ROSE}, 'كبير', 15.5, true, 1)`, "insert into addons (id, business_id, name, price, active, scope) values (81, 1, 'تغليف', 1.25, true, 'all'), (83, 2, 'للجار', 0.5, true, 'all')"] })
  add('save/أكثرُ من الرفّ', 'admin_a', [save({ issue: true, items: [item('ورد', 100000, 1, rose)] }), save({ issue: true, items: [item('ورد', 100000, 1, rose)], stock_decision: { from: id.b1 } })])
  add('save/قرارُ المخزون نصّ', 'admin_a', save({ issue: true, stock_decision: 'anyway' }), { statusOnly: true })
  add('save/بنقاط ولاء', 'admin_a', [save({ issue: true, redeem_points: 100 }), save({ redeem_points: 200, redeem_discount: 2 }), save({ redeem_points: 999999 }), save({ redeem_points: 100, redeem_discount: 77 }), save({ redeem_points: 100, customer_id: customer.plain })], { before: loyal })
  add('save/وحُصّلت فكُسبت نقاط', 'admin_a', [save({ issue: true, payment_method: 'نقدي' }), save({ issue: true, payment_method: 'نقدي', paid_amount: 10, redeem_points: 100 })], { before: loyal })
  add('save/سدّدتها النقاطُ كلَّها وطلب رابطًا', 'admin_a', save({ issue: true, payment_link: true, redeem_points: 1000, items: [item('صغيرة', 1, 9.523)] }), { before: [...loyal, ...set('loyalty_redeem_max_pct', '100')] })
  add('save/ومعها رابط', 'admin_a', save({ issue: true, payment_link: true }))
  add('save/ومعها رابطٌ رُفض', 'admin_a', save({ issue: true, payment_link: true }), { stub: 'detail' })
  add('save/ومعها رابطٌ وعطبٌ في القاعدة: الفاتورةُ باقيةٌ ويُقال', 'admin_a', [{ sql: 'alter table customer_payment_links add constraint c6_broken check (false) not valid' }, save({ issue: true, payment_link: true }), { sql: 'alter table customer_payment_links drop constraint c6_broken' }])
  add('save/رابطٌ لا يصحّ', 'admin_a', [save({ payment_link: true }), save({ issue: true, payment_link: true, payment_method: 'نقدي' }), { sql: 'update payment_gateways set active = false' }, save({ issue: true, payment_link: true })])
  add('save/لعميل الجار ومحذوفٍ وغائب', 'admin_a', [save({ customer_id: customer.other }), save({ customer_id: customer.gone }), save({ customer_id: 999999 }), save({ customer_id: 'x' }), save({ customer_id: null })])
  add('save/عميلٌ موقوف', 'admin_a', save({ issue: true }), { before: `update customers set alert_type = 'block', alert_reason = 'متأخّر' where id = ${customer.hotel}` })
  add('save/الاستحقاقُ قبل التاريخ', 'admin_a', [save({ due_at: '2025-01-01' }), save({ due_at: 'zz', issued_at: 'لا' })])
  add('save/أعدادٌ عشريّةٌ صحيحة', 'admin_a', { path: I, raw: `{"customer_id":${customer.hotel}.0,"payment_method":"آجل","notes":"م","items":[{"description":"أ","quantity":2.0,"unit_price":5.0,"discount":1e0,"tax_rate":5.0},{"description":"ب","quantity":1,"unit_price":5.500}]}` })
  add('save/خاطئ', 'admin_a', [save({ items: [] }), save({ items: 'x' }), save({ items: [{}], payment_method: 'ذهب', paid_amount: 0, bank_account_id: 999, notes: 'x'.repeat(2001), form_token: 'x'.repeat(65), payment_terms_days: 366, redeem_points: -1 }), save({ items: [item('x'.repeat(256), 0, -1, { discount: -1, tax_rate: 101, options: [1], addons: [{}] })] }), save({ items: [item('أ', 'x', '1e3')] }), post(I, {})])
  add('save/خاطئٌ بالإنجليزيّة', 'admin_a', [save({ items: [{}], payment_method: 'ذهب' }), post(I, {}, { headers: { Accept: 'application/json' } })], { before: en })
  add('save/مالٌ يفيض', 'admin_a', save({ items: [item('أ', 999999999, 999999999)] }))
  // عطبُ قاعدةٍ لحظةَ كتابة رابط الدفع: الفاتورةُ صدرت، ويُقال «أعد المحاولة» بلا نصّ SQL (‎Refusal::message‎)
  const broken = ["create or replace function c6_down() returns trigger as $$ begin raise exception 'c6: معطّل عمدًا'; end $$ language plpgsql", 'create trigger c6_down before insert on customer_payment_links for each row execute function c6_down()'], mended = { sql: 'drop trigger c6_down on customer_payment_links; drop function c6_down()' }
  add('save/ومعها رابطٌ والقاعدةُ معطّلة', 'admin_a', [save({ issue: true, payment_link: true }), mended], { before: broken })
  add('save/بلا صلاحيّات', 'c6_view', [save(), save({ issue: true }), get(`${I}/create`)])
  add('save/يُصدر ولا يحصّل، ولا رابط', 'c6_issue', [save({ issue: true }), save({ issue: true, payment_method: 'نقدي' }), save({ issue: true, payment_link: true })])
  add('save/متجرٌ آخر', 'admin_b', post(I, { customer_id: customer.other, payment_method: 'آجل', issue: true, items: [item('x', 1, 5, { product_id: product.OTHER })] }))
  add('save/الدعم', 'support:admin_a', save({ issue: true }))
  add('save/بمرفقين', 'admin_a', { path: I, multipart: { 'customer_id': String(customer.hotel), 'payment_method': 'آجل', 'items[0][description]': 'أ', 'items[0][quantity]': '1', 'items[0][unit_price]': '5', 'attachments[0]': { bytes: PDF, type: 'application/pdf', name: 'عقد "1".pdf' }, 'attachments[1]': { bytes: PNG, type: 'image/png', name: 'a.PNG' } } }, { disk: 'private/customer-invoices/1' })
  add('save/مرفقٌ مرفوضٌ وإصدارٌ يفشل بمرفق', 'admin_a', [{ path: I, multipart: { 'customer_id': String(customer.hotel), 'payment_method': 'آجل', 'items[0][description]': 'أ', 'items[0][quantity]': '1', 'items[0][unit_price]': '5', 'attachments[0]': { bytes: PDF, type: 'application/pdf', name: 'a.exe' } } }, { path: I, multipart: { 'customer_id': String(customer.hotel), 'payment_method': 'آجل', 'issue': '1', 'items[0][description]': 'أ', 'items[0][quantity]': '1', 'items[0][unit_price]': '5', 'attachments[0]': { bytes: PDF, type: 'application/pdf', name: 'a.pdf' } } }], { before: closed, disk: 'private/customer-invoices/1' })
  add('save/العميلُ الجديد يمحو عدّادَ الأرقام', 'admin_a', post(`${I}/customers`, { name: 'جديد', language: 'ar' }), { before: "insert into cache (key, value, expiration) values ('abad-pos-cache-customer-phone-review-ids:1', 'x', 1999999999) on conflict do nothing", probe: "select count(*) as n from cache where key like '%phone-review-ids:1'" })
  // ── ومعها تجهيز ──
  const on = 'update businesses set customer_invoice_preparation_enabled = true, customer_invoice_preparation_enabled_at = now()', quiet = 'update customer_invoices set revision = revision'
  const prep = { enabled: true, fulfillment_type: 'delivery', branch_id: id.b1, scheduled_for: '2027-03-01T17:30', recipient_name: 'ليلى', recipient_phone: '91234567', delivery_address: 'السيب، شارع ٥', delivery_notes: 'الباب الخلفي', internal_notes: 'سرّ', is_gift: true, occasion_type: 'birthday', card_message: 'كلّ عام\nوأنتم بخير', sender_name: 'خالد', hide_sender: false }
  add('prep/مع الحفظ', 'admin_a', [save({ preparation: prep }), save({ preparation: { ...prep, fulfillment_type: 'pickup', delivery_address: null, is_gift: false } }), save({ preparation: { enabled: false } })], { before: [on, quiet] })
  add('prep/مع الحفظ والتحصيل يبدأ', 'admin_a', [save({ issue: true, payment_method: 'نقدي', preparation: prep }), save({ issue: true, payment_method: 'نقدي', paid_amount: 5, preparation: prep }), save({ issue: true, preparation: { ...prep, scheduled_for: '2025-01-01T10:00' } })], { before: on })
  add('prep/مع الحفظ خاطئة', 'admin_a', [save({ preparation: { enabled: true } }), save({ preparation: { ...prep, branch_id: 3, occasion_type: 'زز', recipient_phone: 'x', scheduled_for: 'x', card_message: 'x'.repeat(2000) } }), save({ preparation: { ...prep, hide_sender: true, card_message: 'من خالد' } })], { before: on })
  add('prep/مطفأةٌ فتُهمل', 'admin_a', save({ preparation: prep }))
  const P = (k, step) => post(`${I}/${invoice[k]}/preparation`, { preparation: prep }, step)
  add('prep/إضافةٌ ثمّ تعديل', 'admin_a', [P('part'), post(`${I}/${invoice.part}/preparation`, { preparation: { ...prep, recipient_name: 'مريم', scheduled_for: '2027-04-01 10:00' } }), post(`${I}/${invoice.part}/preparation`, { preparation: { enabled: true } }), del(`${I}/${invoice.part}/preparation`), del(`${I}/${invoice.part}/preparation`)], { before: on })
  add('prep/مدفوعةٌ وملغاةٌ ومسودّة', 'admin_a', [P('paid'), P('dead'), P('draft'), del(`${I}/${invoice.draft}/preparation`)], { before: on })
  add('prep/مطفأ', 'admin_a', [P('part'), post(`${I}/${invoice.part}/preparation/activate`, {}), del(`${I}/${invoice.part}/preparation`)])
  const row = (k, more = 'null, null') => `insert into customer_invoice_preparations (business_id, customer_invoice_id, branch_id, fulfillment_type, scheduled_for, recipient_name, status, activated_at) values (1, ${invoice[k]}, ${id.b1}, 'pickup', '2027-02-02 10:00', 'سالم', ${more})`
  const calm = `update customers set business_id = business_id`
  add('prep/البدءُ بيد', 'admin_a', [post(`${I}/${invoice.part}/preparation/activate`, {}), post(`${I}/${invoice.paid}/preparation/activate`, {}), post(`${I}/${invoice.paid}/preparation/activate`, {}), post(`${I}/${invoice.late}/preparation/activate`, {})], { before: [on, row('part'), row('paid'), calm] })
  // وفاتورةُ طلب واتساب الآليّ: يُختم مدفوعًا ويُجاب زبونُه
  add('prep/البدءُ وطلبُ واتساب ينتظر', 'admin_a', [post(`${I}/${invoice.paid}/preparation/activate`, {}), post(`${I}/${invoice.paid}/preparation/activate`, {})], { before: [on, row('paid'), ...whatsappOn, line, "insert into whatsapp_chats (id, business_id, phone_number_id, source_mode, customer_phone, last_inbound_at) values (77, 1, '800009', 'abaad_shared', '96891000001', date_trunc('hour', now()))", `insert into whatsapp_order_sessions (business_id, chat_id, customer_phone, customer_invoice_id, customer_id, state, open_key) values (1, 77, '96891000001', ${invoice.paid}, ${customer.hotel}, 'awaiting_payment', 77)`] })
  add('prep/تعديلُ ما بدأ', 'admin_a', [P('paid'), del(`${I}/${invoice.paid}/preparation`)], { before: [on, row('paid', "'قيد التجهيز', '2026-12-20 09:00'")] })
  const paper = (status) => `insert into print_jobs (business_id, branch_id, kind, subject_type, subject_id, dedupe_key, status, attempts, created_at, updated_at) select 1, ${id.b1}, 'customer_invoice_internal', 'customer_invoice_preparation', id, 'k' || id, '${status}', 1, '2026-12-20 09:00', '2026-12-20 09:00' from customer_invoice_preparations`
  const moved = post(`${I}/${invoice.paid}/preparation`, { preparation: { ...prep, branch_id: id.b2 } })
  for (const status of ['printed', 'claimed', 'pending', 'failed', 'cancelled']) add(`prep/تعديلُ ما ورقتُه ${status}`, 'admin_a', [moved, moved], { before: [on, row('paid', "'قيد التجهيز', '2026-12-20 09:00'"), paper(status)] })
  add('prep/تعديلُ ما سُلّم', 'admin_a', [P('paid'), del(`${I}/${invoice.paid}/preparation`)], { before: [on, row('paid', "'تم التسليم', '2026-12-20 09:00'")] })
  add('prep/بلا صلاحيّة وللجار', 'c6_view', [P('part'), del(`${I}/${invoice.part}/preparation`), post(`${I}/${invoice.part}/preparation/activate`, {}), P('other')], { before: on })
  add('prep/للجار', 'admin_a', [P('other'), del(`${I}/${invoice.other}/preparation`), post(`${I}/${invoice.other}/preparation/activate`, {})], { before: on })
  // ── المعاينة ──
  const see = (more) => post(`${I}/preview`, body(more), { headers: { Accept: 'application/json' } })
  add('preview/الورقةُ والمجاميع', 'admin_a', [see(), see({ lang: 'en' }), see({ customer_id: null, items: [] }), see({ customer_id: customer.other, bank_account_id: 999, notes: '<b>x</b>' }), see({ items: [item('ا', '', ''), {}] }), see({ items: [item('ب', 2, 3, { tax_rate: null })], bank_account_id: id.bank })])
  add('preview/بالإنجليزيّة وبسعرٍ شامل', 'admin_a', [see(), see({ lang: 'ar' })], { before: [en, ...set('tax_mode', 'inclusive'), ...set('customer_invoice_language', 'ar')] })
  add('preview/والولاء', 'admin_a', [see({ redeem_points: 200 }), see({ redeem_points: 99999 }), see({ customer_id: customer.plain, redeem_points: 5 })], { before: loyal })
  add('preview/خاطئة', 'admin_a', [see({ lang: 'fr', items: 'x' }), see({ items: [item('ا', 'x', -1, { discount: -1, tax_rate: 200 })] }), post(`${I}/preview`, { lang: 'fr' })])
  add('preview/بلا صلاحيّة', 'c6_none', see(), { statusOnly: true })
  // ── الهويّة ──
  const brand = (more) => post(`${I}/branding`, { display_name: 'اسمٌ على الورق', language: 'en', header: 'رأس', footer: 'ذيل', show_logo: true, show_notes: false, font: 'كبير', ...more })
  add('brand/حفظ', 'admin_a', [brand(), get(`${I}/create`), brand({ display_name: '', language: '', header: null })])
  add('brand/خاطئة', 'admin_a', [brand({ language: 'fr', display_name: 'x'.repeat(121), header: 'x'.repeat(121), show_logo: 'نعم', font: 'ضخم جدًّا', remove_logo: 'x' }), { path: `${I}/branding`, multipart: { logo: { bytes: 'text', type: 'image/png', name: 'a.png' } } }])
  add('brand/إزالةُ الشعار', 'admin_a', brand({ remove_logo: true }), { before: "update businesses set logo = 'logos/x.png' where id = 1" })
  add('brand/شعارٌ GIF يُحفظ كما هو', 'admin_a', { path: `${I}/branding`, multipart: { display_name: 'ا', logo: { bytes: GIF, type: 'image/gif', name: 'a.gif' } } })
  add('brand/شعارٌ يُصغَّر', 'admin_a', { path: `${I}/branding`, multipart: { display_name: 'ا', logo: { bytes: PNG, type: 'image/png', name: 'a.png' } } })
  add('brand/شعارٌ يُبدَّل ثمّ يُزال', 'admin_a', [{ path: `${I}/branding`, multipart: { logo: { bytes: PNG, type: 'image/png', name: 'a.png' } } }, { path: `${I}/branding`, multipart: { logo: { bytes: GIF, type: 'image/gif', name: 'b.gif' } } }, brand({ remove_logo: true })], { disk: 'public/logos' })
  add('brand/بلا صلاحيّة', 'c6_issue', brand())
  // ── المرفقات ──
  const file = (k, files, step) => ({ path: `${I}/${invoice[k]}/attachments`, multipart: Object.fromEntries(files.map(([name, bytes, type], i) => [`attachments[${i}]`, { bytes, type, name }])), ...step })
  add('files/رفعٌ وفتحٌ وحذف', 'admin_a', [file('part', [['عقد "1".pdf', PDF, 'application/pdf'], ['b.heic', Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(40)]), 'image/heic'], ['ص.PNG', PNG, 'image/png']]), get(`${I}/${invoice.part}`), { ...get(`${I}/${invoice.part}/attachments/{attachment}`), last: true }, { ...get(`${I}/${invoice.part}/attachments/{attachment}?expected_business_id=1`), last: true, xhr: false }, { ...get(`${I}/${invoice.part}/attachments/{attachment}`), last: true, xhr: false }, { ...get(`${I}/${invoice.part}/attachments/{attachment}?expected_business_id=2`), last: true }, { ...get(`${I}/${invoice.late}/attachments/{attachment}`), last: true }, { ...del(`${I}/${invoice.late}/attachments/{attachment}`), last: true }, { ...del(`${I}/${invoice.part}/attachments/{attachment}`), last: true }], { disk: 'private/customer-invoices/1' })
  add('files/مرفوضة', 'admin_a', [file('part', [['a.exe', PDF, 'application/pdf']]), file('part', Array.from({ length: 7 }, (_, i) => [`${i}.pdf`, PDF, 'application/pdf'])), file('part', [['noext', PDF, 'application/pdf']]), file('other', [['a.pdf', PDF, 'application/pdf']]), file('part', [['big.pdf', Buffer.alloc(3 * 1024 * 1024, 1), 'application/pdf']])])
  // الاسمُ لا يكفي: المحتوى يطابقه، وما خُزّن من قبلُ وليس صورةً ولا PDF يُنزَّل ولا يُعرض
  const HTML = Buffer.from('<!DOCTYPE html><html><script>alert(1)</script></html>'), old = 'customer-invoices/1/c6-old.pdf', on_disk = resolve(POC, 'laravel-ref/storage/app/private', old)
  mkdirSync(dirname(on_disk), { recursive: true }); writeFileSync(on_disk, HTML)
  add('files/محتواه غيرُ اسمه', 'admin_a', [['a.pdf', HTML], ['a.png', HTML], ['a.pdf', PNG], ['a.png', PDF], ['a.heic', GIF], ['a.jpg', PNG], ['a.webp', PNG]].map(([name, bytes]) => file('part', [[name, bytes, 'application/pdf']])))
  add('files/محتواه غيرُ اسمه بالإنجليزيّة', 'admin_a', file('part', [['a.pdf', HTML, 'application/pdf']]), { before: en })
  add('files/قديمٌ ليس صورةً ولا PDF', 'admin_a', [{ ...get(`${I}/${invoice.part}/attachments/{attachment}`), last: true, xhr: false }], { before: `insert into customer_invoice_attachments (business_id, customer_invoice_id, path, name, mime, size) values (1, ${invoice.part}, '${old}', 'عقد قديم.pdf', 'application/pdf', 5)` })
  add('files/بلا ملفّات', 'admin_a', post(`${I}/${invoice.part}/attachments`, {}), { statusOnly: true })
  add('files/ملفٌّ غاب عن القرص', 'admin_a', [{ ...get(`${I}/${invoice.part}/attachments/{attachment}`), last: true }, get(`${I}/${invoice.part}/attachments/999999`), { ...del(`${I}/${invoice.part}/attachments/{attachment}`), last: true }], { before: `insert into customer_invoice_attachments (business_id, customer_invoice_id, path, name, mime, size) values (1, ${invoice.part}, 'customer-invoices/1/gone.pdf', 'a.pdf', 'application/pdf', 5)` })
  add('files/بلا صلاحيّة', 'c6_issue', [file('part', [['a.pdf', PDF, 'application/pdf']]), { ...get(`${I}/${invoice.part}/attachments/{attachment}`), last: true }], { before: `insert into customer_invoice_attachments (business_id, customer_invoice_id, path, name, mime, size) values (1, ${invoice.part}, 'customer-invoices/1/gone.pdf', 'a.pdf', 'application/pdf', 5)` })
  // ── التذكيرُ وواتساب ──
  const enabled = whatsappOn, remind = (k) => post(`${I}/${invoice[k]}/remind`, {}), wa = (k) => post(`${I}/${invoice[k]}/whatsapp-send`, {})
  add('remind/كلُّ حال', 'admin_a', [remind('late'), remind('paid'), remind('draft'), remind('dead'), remind('other'), remind('part')])
  add('remind/بلا هاتف وبالإنجليزيّة', 'admin_a', [remind('late'), { sql: 'update customers set phone = null, contact_phone = null' }, remind('late')], { before: en })
  add('wa/المنصّةُ مطفأة', 'admin_a', [wa('late'), wa('draft'), wa('dead'), wa('other'), { sql: 'update customers set phone = null' }, wa('late')])
  const able = [...enabled, line, template('invoice_send')], said = "select status, error_code, dedupe_key, (select count(*)::int from jobs) as jobs, (select count(*)::int from cache_locks) as locks from whatsapp_messages order by id", sees = get(`${I}/${invoice.late}`)
  const tell = (name, before, steps, more = {}) => add(`wa/${name}`, 'admin_a', steps, { before, probe: said, ...more })
  tell('تُدرَج مرّةً ثمّ «قبل قليل»', able, [wa('late'), wa('late'), sees])
  tell('بعد النافذة تُدرَج ثانيةً', able, [wa('late'), { sql: "update whatsapp_messages set status = 'sent', created_at = '2026-12-20 10:00'" }, wa('late'), sees])
  tell('خرجت الآن فلا تُعاد', able, [wa('late'), { sql: "update whatsapp_messages set status = 'sent'" }, wa('late')])
  tell('فشلت فتُعاد', able, [wa('late'), { sql: "update whatsapp_messages set status = 'failed', error_code = '131026'" }, wa('late')])
  tell('من موظّفين في اللحظة نفسها', able, { parallel: [wa('late'), { ...wa('late'), as: 'c6_view' }] }, { race: true, probe: 'select count(*)::int as n, (select count(*)::int from jobs) as jobs, (select count(*)::int from cache_locks) as locks from whatsapp_messages', sure: [{ n: 1, jobs: 1, locks: 0 }] })
  tell('طلبٌ آخر يمسك القفل', [...able, `insert into cache_locks (key, owner, expiration) select split_part(min(key), 'live-stamp:', 1) || 'wa-inv-send:1:${invoice.late}', 'x', extract(epoch from now())::int + 60 from cache where key like '%live-stamp:%'`], wa('late'))
  tell('قفلٌ انتهى يُؤخذ', [...able, `insert into cache_locks (key, owner, expiration) select split_part(min(key), 'live-stamp:', 1) || 'wa-inv-send:1:${invoice.late}', 'x', extract(epoch from now())::int - 5 from cache where key like '%live-stamp:%'`], wa('late'))
  tell('حالاتُ الفاتورة', able, [wa('draft'), wa('dead'), wa('paid'), wa('other')])
  tell('بلا وصلة', enabled, [wa('late'), sees])
  tell('بلا قالب', [...enabled, line], wa('late'))
  tell('قالبٌ لم يُسأل عنه', [...enabled, line, template('invoice_send', 'null')], wa('late'))
  tell('بلا رقمٍ أو برقمٍ لا يصلح', able, [{ sql: `update customers set phone = null, contact_phone = null` }, wa('late'), { sql: `update customers set phone = '12'` }, wa('late')])
  tell('بالإنجليزيّة', [...able, en, "update customers set language = 'en'"], [wa('late'), wa('late'), wa('draft')])
  tell('فشلت برمزٍ لا نعرفه', able, [wa('late'), { sql: "update whatsapp_messages set status = 'failed', error_code = '999999'" }, sees, { sql: 'update whatsapp_messages set error_code = null' }, sees])
  tell('والباقةُ بلا واتساب', [...able, `update plans set capabilities = '["loyalty"]'`], [wa('late'), sees])
  tell('والباقةُ بلا واتساب ولا وصلة', [...enabled, `update plans set capabilities = '["loyalty"]'`], [wa('late'), sees])
  add('wa/بلا صلاحيّة', 'c6_none', [wa('late'), remind('late')])
  // ── التعديل (سياستُه غيرُ متاحة) ──
  const change = (k, more) => put(`${I}/${invoice[k]}`, { ...body(), reason: 'تصحيح', basis: 'error', edit_token: 'e1', expected_revision: 0, ...more })
  add('edit/الشاشةُ والحفظ', 'admin_a', [...['draft', 'part', 'dead', 'paid', 'other'].map((k) => get(`${I}/${invoice[k]}/edit`)), change('draft'), change('part'), change('other'), put(`${I}/${invoice.draft}`, {})])
  add('edit/المعاينةُ والاستبدال', 'admin_a', [post(`${I}/${invoice.draft}/edit/preview`, { ...body(), basis: 'error' }, { headers: { Accept: 'application/json' } }), post(`${I}/${invoice.part}/edit/preview`, body(), { headers: { Accept: 'application/json' } }), post(`${I}/${invoice.part}/replace`, { customer_id: customer.plain, reason: 'عميلٌ آخر', edit_token: 'r1', expected_revision: 0 }), post(`${I}/${invoice.part}/replace`, {})])
  add('edit/بلا صلاحيّة', 'c6_view', [get(`${I}/${invoice.draft}/edit`), change('draft'), post(`${I}/${invoice.part}/replace`, { customer_id: customer.plain, reason: 'x', edit_token: 'r1', expected_revision: 0 })])
  add('edit/بالإنجليزيّة', 'admin_a', [get(`${I}/${invoice.draft}/edit`), change('part')], { before: en })
  // ── حدودُ المعدّل: العدّادُ يُرفع إلى حدّه في الكاش المشترك
  const full = (max) => ({ sql: `update cache set value = 'i:${max};' where key not like '%:timer' and (key like '%financial-correction%' or key like '%customer-invoice-edit%' or key like '%customer-invoice-whatsapp%')` }), tidy = { sql: "delete from cache where key like '%financial-correction%' or key like '%customer-invoice-%'" }
  for (const [name, step, max] of [['الاعتماد', post(`${I}/corrections/999999/approve`, {}), 30], ['الرفض', post(`${I}/corrections/999999/reject`, {}), 30], ['السحب', post(`${I}/corrections/999999/withdraw`, {}), 30], ['التعديل', put(`${I}/999999`, {}), 30], ['الاستبدال', post(`${I}/999999/replace`, {}), 30], ['واتساب', post(`${I}/999999/whatsapp-send`, {}), 20]])
    add(`limit/${name}`, 'admin_a', [tidy, step, full(max - 1), step, step, tidy], { statusOnly: true })
  // ── قطعُ البوتيك (سياستُها غيرُ متاحة) ──
  add('pieces/كلُّ حال', 'admin_a', [post(`${I}/${invoice.dead}/boutique-pieces`, { reason: 'عادت', pieces: { 1: { returned: 1 } } }), post(`${I}/${invoice.part}/boutique-pieces`, { reason: 'x', pieces: { 1: { returned: 0, lost: null } } }), post(`${I}/${invoice.part}/boutique-pieces`, {}), post(`${I}/${invoice.other}/boutique-pieces`, { reason: 'x', pieces: { 1: { lost: 1 } } })])
  add('pieces/بلا صلاحيّة', 'c6_issue', post(`${I}/${invoice.dead}/boutique-pieces`, { reason: 'عادت', pieces: { 1: { returned: 1 } } }))
  void open
}
