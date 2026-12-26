// C6 — سيناريوهات الكتابة (تصريحيّة). `as` الفاعل؛ `before` جملٌ تُهيّئ الحال على الجانبين؛ `parallel` طلباتٌ معًا؛ `probe` ما يُسأل عنه بعدها ممّا لا يظهر في فرق الجداول.
import { createHmac } from 'node:crypto'
import forms from './scenarios_forms.mjs'
import policies from './scenarios_policies.mjs'
import rounding from './scenarios_rounding.mjs'
import once from './scenarios_once.mjs'
import gaps from './scenarios_gaps.mjs'
export const FIELDS = ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success']
/** إشعارُ Paymob موقَّعًا بسرّ المتجر الوهميّ؛ `sign: false` توقيعٌ لا يطابق */
export function notice(link, more = {}, { sign = true, secret = `c6-hmac-${link?.bid}` } = {}) {
  const obj = { id: 7001, amount_cents: link?.cents, currency: 'OMR', created_at: '2026-12-23T10:00:00.000000', error_occured: false, has_parent_transaction: false, integration_id: 1, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false,
    is_live: true, owner: 5, pending: false, success: true, order: { id: Number(link?.order ?? 0), merchant_order_id: link?.reference }, source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' }, data: { message: 'Approved' }, ...more }
  const flat = FIELDS.map((f) => f.split('.').reduce((v, k) => v?.[k], obj)).map((v) => (v === undefined || v === null ? '' : String(v))).join('')
  return { as: null, csrf: false, path: '/webhooks/paymob?hmac=' + (sign ? createHmac('sha512', secret).update(flat).digest('hex') : 'bad'), body: { type: 'TRANSACTION', obj }, headers: { Accept: 'application/json' } }
}
export default function scenarios(id, { lab = false } = {}) {
  // روابطُ البذر تمنع إلغاء فواتيرها («عليها رابط دفع لم يُدفع») فتحجب ما بعدها من حرّاس: تُطوى حيث لا يكون الرابطُ هو المسؤول عنه، وما يضيفه السيناريو بعدها باقٍ
  const folded = "update customer_payment_links set status = 'cancelled', meta = '{}'"
  const S = [], add = (name, as, steps, more = {}) => S.push({ name, as, steps: [steps].flat(), ...more, ...(/^(void|issue|credit|fix)\//.test(name) ? { before: [folded, ...[more.before ?? []].flat()] } : {}) })
  const post = (path, body, more) => ({ path, body, ...more }), put = (path, body, more) => ({ method: 'PUT', path, body, ...more }), del = (path, more) => ({ method: 'DELETE', path, ...more })
  const get = (path) => ({ method: 'GET', path })
  const inclusive = ["delete from settings where key = 'tax_mode'", "insert into settings (business_id, key, value) values (1, 'tax_mode', 'inclusive')"]
  const en = "update users set locale = 'en'"
  const P = '/admin/projects', Q = '/admin/quotations', D = '/admin/delivery-notes', I = '/admin/customer-invoices'
  const { project, quote, customer, product, invoice, note, late, fresh } = id

  // ── القراءة: ما تحتاجه الطفرات (تفصيلُها في auto/get-parity) ──
  add('read/المشاريع', 'admin_a', ['', '?status=معلّق', '?status=لا أعرفه&q=', '?q=١٠٠%', '?q=أعمال_', '?q=أعمال_ص', '?q=ت_ريد', '?q=!', '?q=PRJ مشروع', '?q=zz'].map((x) => get(P + x)))
  add('read/مشروع مفرد', 'admin_a', [...Object.values(project), 999999, '99999999999999999999'].map((x) => get(`${P}/${x}`)))
  add('read/العروض', 'admin_a', ['', '?state=منتهي', '?state=مسودة', '?state=مُرسل', '?state=مقبول', '?state=مُفوتر', '?state=zz', '?per_page=50', '?per_page=7&page=2', '?page=2&q=تكرار&state=', '?page=99', '?page=-1', `?customer_id=${customer.hotel}`, `?project_id=${project.empty}&page=1`, '?customer_id=0', '?q=QT-00000 الواحه', '?q=ساده'].map((x) => get(Q + x)))
  add('read/عرض مفرد', 'admin_a', [...Object.values(quote), 999999].flatMap((x) => [get(`${Q}/${x}`), get(`${Q}/${x}/edit`)]))
  add('read/عرض مفرد بالإنجليزيّة', 'admin_a', Object.values(quote).flatMap((x) => [get(`${Q}/${x}`), get(`${Q}/${x}/edit`)]), { before: en })
  add('read/عرض جديد', 'admin_a', ['', `?customer_id=${customer.hotel}&project_id=${project.big}`, '?customer_id=x&project_id='].map((x) => get(`${Q}/create${x}`)))
  add('read/عرض جديد بسعر شامل ونسبة المنصّة', 'admin_a', get(`${Q}/create`), { before: ["delete from settings where business_id = 1 and key in ('vat_rate', 'tax_mode')", "delete from settings where business_id is null and key in ('vat_rate', 'tax_mode')", "insert into settings (business_id, key, value) values (null, 'vat_rate', '7.5'), (null, 'tax_mode', 'inclusive')"] })
  add('read/المذكّرات', 'admin_a', ['', '?q=DN-000001', '?q=الواحه', '?q=CINV zz', '?page=2'].map((x) => get(D + x)))
  for (const who of ['c6_view', 'c6_none', 'c6_nobiz', 'admin_b']) add(`read/الحارس ${who}`, who, [get(P), get(Q), get(D), get(`${P}/${project.big}`), get(`${Q}/${quote.draft}`), get(`${Q}/create`)])

  // ── المشاريع ──
  const full = { name: ' مشروع جديد ', customer_id: customer.hotel, kind: 'تركيب', status: 'معلّق', location: 'صلالة', starts_at: '2026-01-05', ends_at: '2026-03-01', budget: '١٢٣٫٤٥٦٧', notes: 'سطر' }
  add('project/إضافة كاملة', 'admin_a', post(P, full))
  add('project/إضافة بالاسم وحده', 'c6_view', post(P, { name: 'اسم' }))
  add('project/إضافة بالإنجليزيّة', 'admin_a', post(P, { ...full, budget: 0, customer_id: '' }), { before: en })
  add('project/أوّلُ مشروعٍ في متجر', 'admin_b', post(P, { name: 'أوّل' }), { before: 'delete from projects where business_id = 2' })
  add('project/الرقمُ بعد الأكبر لا بعد الأحدث', 'admin_a', post(P, { name: 'رقم' }), { before: [`update projects set number = 'PRJ-0099' where id = ${project.big}`, `update projects set number = 'PRJ-قديم' where id = ${project.free}`] })
  add('project/ناقصٌ وخاطئ', 'admin_a', post(P, { name: '', customer_id: customer.other, status: 'zz', starts_at: '2026-02-01', ends_at: '2026-01-01', budget: -1, kind: 'x'.repeat(61) }))
  add('project/ناقصٌ وخاطئ بالإنجليزيّة', 'admin_a', post(P, { customer_id: 'x', ends_at: 'x', starts_at: '2026-02-01', budget: 1e12, location: 'x'.repeat(256), notes: 'x'.repeat(5001) }), { before: en })
  add('project/عميلٌ محذوف يمرّ التحقّق ويُردّ', 'admin_a', post(P, { name: 'س', customer_id: customer.gone }))
  add('project/عميل JSON يُرفض 422', 'admin_a', post(P, {}, { headers: { Accept: 'application/json' } }))
  add('project/نموذج HTML', 'admin_a', { path: P, form: { name: 'من نموذج', budget: '5' }, xhr: false, from: P })
  add('project/بلا رمز CSRF', 'admin_a', post(P, { name: 'س' }, { csrf: false }))
  add('project/بلا صلاحيّة', 'c6_none', [post(P, { name: 'س' }), put(`${P}/${project.big}`, { name: 'س' }), del(`${P}/${project.empty}`), post(`${P}/${project.big}/invoices`, { invoice_id: invoice.fresh })])
  add('project/تعديل', 'admin_a', put(`${P}/${project.big}`, { ...full, starts_at: 'tomorrow', ends_at: '' }))
  add('project/تعديل بلا تغيير', 'admin_a', put(`${P}/${project.free}`, { name: 'مشروع بلا عميل', status: 'معلّق', budget: 0 }))
  add('project/حفظُ الميزانية نفسها', 'admin_a', put(`${P}/${project.big}`, { name: 'توريد 100% للفندق', customer_id: customer.hotel, kind: 'توريد', status: 'قيد التنفيذ', budget: 1000, starts_at: id.bigDates?.[0], ends_at: id.bigDates?.[1], location: 'مسقط', notes: 'ملاحظة' }))
  add('project/مشروع الجار', 'admin_a', [put(`${P}/${project.other}`, { name: 'اختراق' }), del(`${P}/${project.other}`), post(`${P}/${project.other}/invoices`, { invoice_id: invoice.fresh })])
  add('project/غائبٌ بالإنجليزيّة', 'admin_a', [put(`${P}/999999`, { name: 'x' }), del(`${P}/999999`)], { before: en })
  add('project/حذفُ الخالي', 'admin_a', del(`${P}/${project.void}`))
  for (const k of ['big', 'empty', 'done']) add(`project/حذفُ ما تحته أوراق ${k}`, 'admin_a', del(`${P}/${project[k]}`))
  add('project/حذفُ ما تحته مذكّرةٌ وحدها', 'admin_a', del(`${P}/${project.void}`), { before: `update delivery_notes set project_id = ${project.void} where id = ${note.one}` })
  add('project/ربطُ فاتورة ثمّ فكُّها', 'admin_a', [post(`${P}/${project.empty}/invoices`, { invoice_id: invoice.fresh }), post(`${P}/${project.empty}/invoices`, { invoice_id: invoice.fresh }), post(`${P}/${project.empty}/invoices`, { invoice_id: invoice.fresh, detach: true })])
  add('project/ربطُ فاتورة عميلٍ آخر', 'admin_a', post(`${P}/${project.empty}/invoices`, { invoice_id: invoice.today }))
  add('project/ربطٌ بمشروعٍ بلا عميل', 'admin_a', post(`${P}/${project.free}/invoices`, { invoice_id: invoice.today }))
  add('project/فكُّ ما ليس فيه', 'admin_a', post(`${P}/${project.free}/invoices`, { invoice_id: invoice.today, detach: '1' }))
  add('project/ربطُ فاتورة الجار والغائبة والفارغة', 'admin_a', [post(`${P}/${project.free}/invoices`, { invoice_id: invoice.other }), post(`${P}/${project.free}/invoices`, { invoice_id: 999999 }), post(`${P}/${project.free}/invoices`, { detach: 'x' })])
  // الرقمُ يُقطع ويُثبَّت قبل الإنشاء: قد يصطدم الاثنان فيُردّ أحدُهما بخطأ القاعدة (LARAVEL-DIFFERENCES ج٦-٣)
  add('project/إنشاءان معًا', 'admin_a', { parallel: [post(P, { name: 'أ' }), post(P, { name: 'ب' }, { as: 'c6_view' })] }, { race: true, probe: 'select count(*) = count(distinct number) as unique_numbers, count(*) > 5 as written from projects where business_id = 1' })

  // ── عروض الأسعار ──
  const line = (description, quantity, unit_price, more = {}) => ({ description, quantity, unit_price, ...more })
  const items = [line('باقة', 3, '12.335', { product_id: product.ROSE, unit: ' حبة ', discount: '1.0055' }), line('عطر', '1.5', 45.75, { product_id: product.TEN }), line('معفى', 7, 0.5, { product_id: product.ZERO, discount: 99 }), line('حرّ', '٢', '١٫١١٥')]
  const base = { customer_id: customer.hotel, items }
  add('quote/إضافة', 'admin_a', post(Q, { ...base, project_id: project.big, issued_at: '2026-11-30', subject: 'عنوان', notes: 'م', terms: 'ش', attention_to: 'فلان' }))
  add('quote/إضافةٌ بأقلّ ما يلزم', 'c6_view', post(Q, { customer_id: customer.plain, items: [line('بند', 1, 0)] }))
  add('quote/إضافةٌ بسعرٍ شامل', 'admin_a', post(Q, { ...base, issued_at: '2027-02-01', valid_until: '2027-03-01 10:00' }), { before: inclusive })
  add('quote/إضافةٌ والضريبة مطفأة', 'admin_a', post(Q, base), { before: "update settings set value = '0' where business_id = 1 and key = 'vat_enabled'" })
  add('quote/الضريبةُ بلا مفتاحٍ في متجرٍ قديم وجديد', 'admin_b', [post(Q, { customer_id: customer.other, items: [line('ب', 1, 10)] })], { before: ["delete from settings where business_id = 2 and key like 'vat%'", "update businesses set created_at = '2026-10-24 23:59:59' where id = 2"] })
  add('quote/الضريبةُ بلا مفتاحٍ في متجرٍ جديد', 'admin_b', [post(Q, { customer_id: customer.other, items: [line('ب', 1, 10)] })], { before: ["delete from settings where business_id = 2 and key like 'vat%'", "update businesses set created_at = '2026-10-25 00:00:00' where id = 2"] })
  add('quote/ضريبةُ صنفٍ خارج الحدّين', 'admin_a', post(Q, base), { before: [`update products set tax = 150 where id = ${product.TEN}`, `update products set tax = -3 where id = ${product.ROSE}`] })
  add('quote/بنودٌ تسقط بالتقريب', 'admin_a', post(Q, { ...base, items: [line('يسقط', 0.0004, 5), line('يبقى', 1, 5, { unit: 'كغ' })] }))
  // مبلغٌ يفيض عن العمود: خطأُ القاعدة تحت الحقل (ج٦-١؛ نصُّه وحده يختلف) ولا شيء كُتب
  add('quote/مبلغٌ يفيض عن العمود', 'admin_a', post(Q, { ...base, items: [line('س', 9999999, 99999999)] }), { expect: 302 })
  add('quote/مبلغٌ يفيض بالإنجليزيّة', 'admin_a', post(Q, { ...base, items: [line('س', 9999999, 99999999)] }), { expect: 302, before: en })
  add('quote/كلُّ البنود تسقط', 'admin_a', post(Q, { ...base, items: [line('يسقط', 0.0004, 5)] }))
  add('quote/صنفُ الجار', 'admin_a', post(Q, { ...base, items: [line('س', 1, 5, { product_id: product.OTHER })] }))
  add('quote/صنفٌ محذوف', 'admin_a', post(Q, { ...base, items: [line('س', 1, 5, { product_id: product.DEAD })] }), { before: en })
  add('quote/مشروعُ الجار', 'admin_a', post(Q, { ...base, project_id: project.other }))
  add('quote/عميلٌ محذوف', 'admin_a', post(Q, { ...base, customer_id: customer.gone }))
  add('quote/خاطئ', 'admin_a', post(Q, { customer_id: customer.other, items: [{ quantity: 0, unit_price: -1, unit: 'x'.repeat(31) }, { description: 'س', quantity: 'x', unit_price: 1, discount: -1 }], issued_at: '2026-02-01', valid_until: '2026-01-01' }))
  add('quote/خاطئ بالإنجليزيّة', 'admin_a', [post(Q, {}), post(Q, { items: [] }), post(Q, { ...base, items: 'x' })], { before: en })
  add('quote/نموذج HTML بأقواس', 'admin_a', { path: Q, form: { 'customer_id': String(customer.hotel), 'items[3][description]': 'بند', 'items[3][quantity]': '2', 'items[3][unit_price]': '1.5' }, xhr: false, from: Q })
  add('quote/تعديل', 'admin_a', put(`${Q}/${quote.draft}`, { ...base, customer_id: customer.plain, issued_at: '2026-12-01' }))
  add('quote/تعديل بلا تغييرٍ في الرأس', 'admin_a', put(`${Q}/${quote.sent}`, { customer_id: customer.plain, items: [line('خدمة', 2, 10)] }))
  add('quote/تعديلُ ما بُتّ فيه', 'admin_a', [put(`${Q}/${quote.accepted}`, base), put(`${Q}/${quote.rejected}`, base), put(`${Q}/${quote.made}`, base)])
  add('quote/تعديلُ عرض الجار', 'admin_a', [put(`${Q}/${quote.other}`, base), put(`${Q}/999999`, {})])
  const mark = (k, status, more) => post(`${Q}/${quote[k]}/status`, { status }, more)
  for (const to of ['مُرسل', 'مقبول', 'مرفوض', 'مسودة']) add(`quote/حالة ← ${to}`, 'admin_a', ['draft', 'sent', 'accepted', 'rejected', 'made'].map((k) => mark(k, to)))
  add('quote/حالةٌ بالإنجليزيّة وخاطئةٌ وللجار', 'admin_a', [mark('accepted', 'مُرسل'), mark('sent', 'مقبول'), mark('draft', 'مُفوتر'), mark('draft', ''), mark('other', 'مُرسل'), mark('other', 'zz')], { before: en })
  add('quote/حذفُ المسودّة', 'admin_a', del(`${Q}/${quote.draft}`))
  add('quote/حذفُ ما أُرسل وعرضِ الجار', 'admin_a', [del(`${Q}/${quote.sent}`), del(`${Q}/${quote.other}`)])
  const convert = (k, more) => post(`${Q}/${quote[k]}/convert`, {}, more)
  add('quote/تحويل المسودّة', 'admin_a', convert('draft'))
  add('quote/تحويل المقبول', 'admin_a', [convert('accepted'), convert('accepted')])
  add('quote/تحويل بلا مشروع بالإنجليزيّة', 'admin_a', [convert('sent'), convert('made'), convert('rejected')], { before: en })
  add('quote/تحويلٌ بسعرٍ شامل', 'admin_a', convert('draft'), { before: inclusive })
  add('quote/تحويلٌ لعميلٍ محذوف', 'admin_a', convert('gone'))
  add('quote/تحويلُ عرضٍ صنفُه حُذف', 'admin_a', convert('draft'), { before: `update products set deleted_at = now() where id = ${product.ROSE}` })
  add('quote/تحويلُ عرض الجار', 'admin_a', convert('other'))
  add('quote/تحويلان معًا يكتبان فاتورةً واحدة', 'admin_a', { parallel: [convert('draft'), convert('draft', { as: 'c6_view' })] })
  add('quote/إنشاءان معًا', 'admin_a', { parallel: [post(Q, base), post(Q, base, { as: 'c6_view' })] })
  add('quote/بلا صلاحيّة', 'c6_none', [post(Q, base), put(`${Q}/${quote.draft}`, base), mark('draft', 'مُرسل'), convert('draft'), del(`${Q}/${quote.draft}`)])
  add('quote/جلسةُ دعم', 'support:admin_a', post(Q, { customer_id: customer.plain, items: [line('بند', 1, 3)] }))

  // ── مذكّرات التسليم ──
  const deliver = (k, quantities, more = {}, step = {}) => post(`${I}/${invoice[k]}/delivery-notes`, { quantities, ...more }, step)
  const near = "update businesses set status = status where id = 1"
  add('note/تسليم', 'admin_a', deliver('late', { [late[0]]: 2, [late[1]]: '', [late[2]]: 0, [late[3]]: 4, [late[5]]: 1.25 }, { recipient: 'فلان', driver: 'سائق', address: 'عنوان', notes: 'م', delivered_at: '2026-12-01' }))
  add('note/تسليمٌ بأقلّ ما يلزم', 'c6_view', deliver('fresh', { [fresh[0]]: '١' }))
  add('note/بعد مذكّرةٍ ملغاة، من فرع الفاتورة', 'admin_a', deliver('late', { [late[1]]: 1 }), { before: `update customer_invoices set branch_id = ${id.b2} where id = ${invoice.late}` })
  add('note/خدمةٌ بكسر', 'admin_a', deliver('fresh', { [fresh[2]]: 1.5 }))
  const shut = "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2099-01-31')"
  add('note/إلغاءٌ واليومُ مقفل', 'admin_a', [post(`${D}/${note.one}/cancel`, {}), post(`${D}/${note.one}/cancel`, {}, { headers: { Accept: 'application/json' } })], { before: shut })
  add('note/إلغاءٌ واليومُ مقفلٌ بالإنجليزيّة', 'admin_a', post(`${D}/${note.one}/cancel`, {}), { before: [en, shut] })
  add('note/إلغاءٌ وصنفُه لم يعد يُعدّ', 'admin_a', post(`${D}/${note.one}/cancel`, {}), { before: `update products set tracks_stock = false where id = ${product.ROSE}` })
  add('note/ما لا يُعدّ في المخزون', 'admin_a', deliver('late', { [late[2]]: 0 , [late[5]]: 2.5 }))
  add('note/فوق الباقي', 'admin_a', [deliver('late', { [late[0]]: 6 }), deliver('late', { [late[0]]: 5.0004 }), deliver('late', { [late[5]]: 2.501 })])
  add('note/كسرٌ لصنفٍ يُعدّ', 'admin_a', deliver('late', { [late[0]]: 1.5 }))
  add('note/فوق المتاح', 'admin_a', [deliver('late', { [late[4]]: 2 }), deliver('late', { [late[4]]: 1 })])
  add('note/بندٌ من غير الفاتورة بالإنجليزيّة', 'admin_a', [deliver('late', { [fresh[0]]: 1 }), deliver('late', { abc: 1 }), deliver('late', {}), deliver('late', { [late[0]]: 0.0002 }), deliver('late', { [late[0]]: 99 })], { before: en })
  add('note/أوّلُ مخالفٍ بترتيب الإرسال', 'admin_a', deliver('late', [[99999, 1]].reduce((o, [k, v]) => ({ ...o, [k]: v }), { [late[0]]: 99 })))
  add('note/خاطئ', 'admin_a', [post(`${I}/${invoice.late}/delivery-notes`, {}), deliver('late', { [late[0]]: -1 }, { delivered_at: 'x', recipient: 'x'.repeat(256) }), post(`${I}/${invoice.late}/delivery-notes`, { quantities: 'x' })])
  add('note/من مسودّةٍ وملغاةٍ وللجار', 'admin_a', [deliver('draft', { [id.draftItem?.[0]]: 1 }), deliver('dead', { 1: 1 }), deliver('other', { 1: 1 })])
  add('note/كلفةٌ صفرٌ بلا قيد', 'admin_a', deliver('late', { [late[0]]: 1 }), { before: `update products set cost = 0 where id = ${product.ROSE}` })
  add('note/صنفٌ محذوف لا يتحرّك', 'admin_a', deliver('late', { [late[0]]: 1, [late[1]]: 1 }), { before: `update products set deleted_at = now() where id = ${product.ROSE}` })
  add('note/فاتورةٌ أخرجت بضاعتها', 'admin_a', deliver('late', { [late[0]]: 1.5 }), { before: `insert into inventory_movements (business_id, product_id, product_name, type, quantity, source_type, source_id, source_event) values (1, ${product.ROSE}, 'x', 'بيع', '-1', 'customer_invoice', ${invoice.late}, 'issue')` })
  add('note/متجرٌ بلا فرع', 'admin_a', deliver('fresh', { [fresh[0]]: 1 }), { before: 'update branches set deleted_at = now() where business_id = 1' })
  add('note/فترةٌ مقفلة', 'admin_a', [deliver('late', { [late[0]]: 1 }, { delivered_at: '2026-01-10' })], { before: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2026-01-31')" })
  add('note/فترةٌ مقفلةٌ بالإقرار بالإنجليزيّة', 'admin_a', [deliver('late', { [late[0]]: 1 }, { delivered_at: '2026-01-10' })], { before: [en, "insert into settings (business_id, key, value) values (1, 'vat_filed_through', '2026-01-31')"] })
  add('note/إلغاء', 'admin_a', post(`${D}/${note.one}/cancel`, {}))
  add('note/إلغاءٌ مرّتين والثانيةُ بالإنجليزيّة', 'admin_a', [post(`${D}/${note.two}/cancel`, {}), post(`${D}/${note.two}/cancel`, {}), post(`${D}/${note.void}/cancel`, {})], { before: en })
  add('note/إلغاءُ مذكّرة الجار', 'admin_a', [post(`${D}/${note.other}/cancel`, {}), post(`${D}/999999/cancel`, {})])
  add('note/إلغاءُ مذكّرةِ شراءٍ أو طلب', 'admin_a', post(`${D}/${note.one}/cancel`, {}), { before: `update delivery_notes set customer_invoice_id = null where id = ${note.one}` })
  add('note/إلغاءٌ سبقته إعادة', 'admin_a', post(`${D}/${note.one}/cancel`, {}), { before: `insert into inventory_movements (business_id, product_id, product_name, type, quantity, source_type, source_id, source_event) values (1, ${product.ROSE}, 'x', 'تسليم فاتورة', '+3', 'delivery_note', ${note.one}, 'cancel')` })
  add('note/إلغاءٌ وقيدُه معكوس', 'admin_a', post(`${D}/${note.one}/cancel`, {}), { before: `update journal_entries set reversed_at = now() where sourceable_type = 'App\\Models\\DeliveryNote' and sourceable_id = ${note.one}` })
  add('note/إلغاءان بلا أصناف', 'admin_a', { parallel: [post(`${D}/${note.one}/cancel`, {}), post(`${D}/${note.one}/cancel`, {}, { as: 'c6_view' })] }, { before: `update delivery_note_items set product_id = null where delivery_note_id = ${note.one}` })
  add('note/إلغاءٌ وصنفُه حُذف', 'admin_a', post(`${D}/${note.one}/cancel`, {}), { before: `update products set deleted_at = now() where id = ${product.ROSE}` })
  add('note/بلا صلاحيّة', 'c6_none', [deliver('late', { [late[0]]: 1 }), post(`${D}/${note.one}/cancel`, {})])
  add('note/تسليمان معًا لا يفوقان الباقي', 'admin_a', { parallel: [deliver('late', { [late[0]]: 4 }), deliver('late', { [late[0]]: 4 }, {}, { as: 'c6_view' })] }, { before: near })
  add('note/إلغاءان معًا يعيدان مرّةً', 'admin_a', { parallel: [post(`${D}/${note.one}/cancel`, {}), post(`${D}/${note.one}/cancel`, {}, { as: 'c6_view' })] })

  // ── التحصيل ──
  let n = 0
  const uuid = () => `c6-key-${++n}`
  const collect = (k, amount, more = {}, step = {}) => post('/admin/customer-payments', { request_key: uuid(), customer_id: customer.hotel, amount, method: 'نقدي', ...(k ? { customer_invoice_id: invoice[k] } : {}), ...more }, step)
  const asJson = { headers: { Accept: 'application/json' } } // المقبولُ 302 والمرفوضُ 422: يفرّقهما المتزامن
  const cash = 'نقدي', wire = 'تحويل', card = 'بطاقة', cheque = 'شيك', noBank = 'delete from bank_accounts where business_id = 1'
  add('pay/نقدٌ على فاتورة', 'admin_a', collect('today', '٥٠٫٥', { notes: 'م', external_reference: 'REF/١' }))
  add('pay/كلُّ الباقي', 'c6_issue', collect('today', 210))
  add('pay/بطاقةٌ على البنك الرئيسيّ', 'admin_a', collect('today', 10, { method: card }))
  add('pay/تحويلٌ إلى حسابٍ مسمّى بتاريخٍ سابق', 'admin_a', collect('late', 10.125, { method: wire, bank_account_id: id.bank, occurred_at: '2026-12-01' }))
  add('pay/بلا حساب بنك', 'admin_a', collect('today', 10, { method: wire }), { before: noBank })
  add('pay/بنكٌ متوقّف وغيرُ رئيسيّ', 'admin_a', [collect('today', 10, { method: wire })], { before: 'update bank_accounts set active = false where business_id = 1' })
  add('pay/شيك', 'admin_a', [collect('today', 10, { method: cheque, cheque_due_at: '2027-01-05' }), collect('today', 11, { method: cheque })])
  add('pay/بالإنجليزيّة', 'admin_a', [collect('today', 9, { external_reference: 'x' }), collect(null, 3)], { before: en })
  add('pay/على حساب العميل: الأقدمُ أوّلًا', 'admin_a', collect(null, 500))
  add('pay/على حساب العميل: يفيض رصيدًا', 'admin_a', collect(null, 5000))
  add('pay/على حساب عميلٍ بلا فواتير', 'admin_a', collect(null, 12.3456, { customer_id: customer.idle }))
  add('pay/فوق الباقي ومدفوعةٌ', 'admin_a', [collect('today', 210.001), collect('today', 210.0004), collect('paid', 1)])
  add('pay/يترك الزائد رصيدًا', 'admin_a', [collect('today', 300, { leave_excess: true }), collect('paid', 1, { leave_excess: '1' })])
  add('pay/مسودّةٌ وملغاةٌ وللجار وغائبة', 'admin_a', ['draft', 'dead', 'other'].map((k) => collect(k, 1)).concat(collect(null, 1, { customer_invoice_id: 999999 })))
  add('pay/فاتورةُ عميلٍ آخر', 'admin_a', collect('fresh', 1))
  add('pay/عميلُ الجار والمحذوف', 'admin_a', [collect(null, 1, { customer_id: customer.other }), collect(null, 1, { customer_id: customer.gone })])
  add('pay/خاطئ', 'admin_a', [collect('today', 0), collect('today', 'x', { method: 'Paymob', bank_account_id: 9999, occurred_at: 'x', cheque_due_at: 'y', external_reference: 'x'.repeat(81) }), post('/admin/customer-payments', {})])
  add('pay/خاطئ بالإنجليزيّة وJSON', 'admin_a', [post('/admin/customer-payments', {}), collect('today', 999, {}, { headers: { Accept: 'application/json' } })], { before: en })
  add('pay/يتقلّص إلى صفر', 'admin_a', collect('today', 0.0004))
  add('pay/المطابقُ يُسأل عنه', 'admin_a', [collect('today', 20), collect('today', 20), collect('today', 20, { confirm_new: true }), collect('today', 20, { method: card }), collect('today', 21), collect('today', 20, {}, { as: 'accountant_a', headers: { Accept: 'application/json' } })])
  add('pay/المطابقُ بعد عشر دقائق', 'admin_a', [collect('today', 20), { sql: "update customer_payments set created_at = created_at - interval '601 seconds'" }, collect('today', 20), { sql: "update customer_payments set created_at = '2026-01-01'" }])
  add('pay/المطابقُ قبل عشر دقائق', 'admin_a', [collect('today', 20), { sql: "update customer_payments set created_at = created_at - interval '590 seconds'" }, collect('today', 20), { sql: "update customer_payments set created_at = '2026-01-01'" }])
  add('pay/المطابقُ أُلغي', 'admin_a', [collect('part', 50)], { before: `update customer_payments set created_at = date_trunc('second', now() at time zone 'Asia/Muscat') where business_id = 1` })
  add('pay/المطابقُ ارتدّ', 'admin_a', [collect('today', 20), { sql: "update customer_payments set cheque_status = 'مرتجع'" }, collect('today', 20)])
  const onBranch = `update customer_invoices set branch_id = ${id.b2} where id = ${invoice.late}` // لا بابَ في الشاشة يكتب فرعًا على فاتورةٍ يدويّة
  const same = uuid()
  add('pay/الإرسالُ نفسُه مرّتين', 'admin_a', [collect('today', 5, { request_key: same }), collect('today', 5, { request_key: same }), collect('today', 6, { request_key: same }), collect('today', 5, { request_key: same }, { as: 'c6_issue' }), collect('today', 5, { request_key: ` ${same} `, notes: 'غيّر' })])
  add('pay/الإرسالُ نفسُه معًا', 'admin_a', { parallel: [collect('today', 5, { request_key: 'twin', confirm_new: 1 }, asJson), collect('today', 5, { request_key: 'twin', confirm_new: 1 }, asJson)] })
  add('pay/تحصيلان معًا لا يفوقان الباقي', 'admin_a', { parallel: [collect('today', 200), collect('today', 200, {}, { as: 'c6_issue' })] })
  add('pay/فترةٌ مقفلة', 'admin_a', collect('late', 1, { occurred_at: '2026-01-10' }), { before: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2026-01-31')" })
  add('pay/قسمٌ بلا فعل', 'c6_finance', [collect('today', 1), post(`/admin/customer-payments/${id.payment?.part}/cancel`, { reason: 'س' })])
  add('unpay/واليومُ مقفل', 'admin_a', post(`/admin/customer-payments/${id.payment?.part}/cancel`, { reason: 'س' }), { before: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2099-01-31')" })
  add('pay/بلا صلاحيّة', 'c6_view', [collect('today', 1), post(`/admin/customer-payments/${id.payment?.part}/cancel`, { reason: 'س' })])
  add('pay/موظّفُ فرعٍ آخر', 'c6_issue', [collect('late', 1), collect('today', 2)], { before: [`insert into branch_user (user_id, branch_id) values (${id.user?.c6_issue}, ${id.b1})`, onBranch] })
  add('pay/موظّفُ الفرع نفسه', 'c6_issue', collect('late', 1), { before: [`insert into branch_user (user_id, branch_id) values (${id.user?.c6_issue}, ${id.b2})`, onBranch] })
  add('pay/موظّفُ فرعٍ حُذف', 'c6_issue', collect('late', 1), { before: [`insert into branch_user (user_id, branch_id) values (${id.user?.c6_issue}, ${id.b2})`, `update branches set deleted_at = now() where id = ${id.b2}`, onBranch] })
  // فاتورةٌ من طلب: مالُها دخل «الحركات» مع الطلب فلا يدخلها التحصيلُ ثانيةً
  add('pay/فاتورةُ طلب', 'admin_a', [collect('today', 10), collect(null, 400)], { before: [`insert into orders (business_id, number, total, subtotal, status, ordered_at) values (1, 'C6-1', 5, 5, 'مكتمل', now())`, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.today}, max(id) from orders`] })
  const prepared = [`update businesses set customer_invoice_preparation_enabled = true where id = 1`, `insert into customer_invoice_preparations (business_id, customer_invoice_id, branch_id, fulfillment_type, scheduled_for, created_at) values (1, ${invoice.today}, ${id.b1}, 'استلام', '2026-12-20', '2026-12-01')`]
  add('pay/يُرسل المدفوعةَ إلى لوحة التجهيز', 'admin_a', [collect('today', 200), collect('today', 10)], { before: prepared })
  add('pay/التجهيزُ والميزةُ مطفأة', 'admin_a', collect('today', 210), { before: [prepared[1]] })
  add('pay/التجهيزُ وورقتُه كُتبت', 'admin_a', collect('today', 210), { before: [...prepared, `insert into print_jobs (business_id, kind, subject_type, subject_id, dedupe_key, status) select 1, 'customer_invoice_internal', 'customer_invoice_preparation', max(id), 'customer-invoice-internal:' || max(id), 'pending' from customer_invoice_preparations`] })
  add('pay/التجهيزُ وفُتحت الميزةُ بعده', 'admin_a', collect('today', 210), { before: [...prepared, "update businesses set customer_invoice_preparation_enabled_at = '2027-06-01' where id = 1"] })
  const undo = (k, reason = 'سُجّل خطأً') => post(`/admin/customer-payments/${id.payment?.[k]}/cancel`, { reason })
  add('unpay/إلغاء', 'admin_a', [undo('part'), undo('part'), undo('void')])
  add('unpay/إلغاءُ نقدٍ بالإنجليزيّة', 'admin_a', undo('paid'), { before: en })
  add('unpay/بلا سببٍ وللجار وغائب', 'admin_a', [undo('part', ''), undo('part', 'x'.repeat(201)), post('/admin/customer-payments/999999/cancel', { reason: 'س' })])
  add('unpay/تحصيلُ الجار', 'admin_b', undo('part'))
  add('unpay/إلغاءان معًا', 'admin_a', { parallel: [undo('part'), undo('part')] })
  const earned = (points, pointsLeft) => [`insert into point_transactions (business_id, customer_id, customer_invoice_id, customer_payment_id, type, points, balance_after, source_key) values (1, ${customer.hotel}, ${invoice.part}, ${id.payment?.part}, 'earn', ${points}, ${points}, 'link:77')`, `update customers set points = ${pointsLeft} where id = ${customer.hotel}`]
  const another = [`insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount) values (${id.payment?.paid}, ${invoice.part}, 30)`, `insert into point_transactions (business_id, customer_id, customer_invoice_id, customer_payment_id, type, points, balance_after, source_key) values (1, ${customer.hotel}, ${invoice.part}, ${id.payment?.paid}, 'earn', 140, 640, 'link:78')`]
  add('unpay/يسحب نقاطَ رابطه', 'admin_a', undo('part'), { before: earned(500, 700) })
  add('unpay/والرصيدُ أقلّ', 'admin_a', undo('part'), { before: earned(500, 3) })
  add('unpay/والولاءُ متوقّف', 'admin_a', undo('part'), { before: [...earned(500, 700), "delete from settings where business_id = 1 and key = 'loyalty_enabled'", "insert into settings (business_id, key, value) values (1, 'loyalty_enabled', '0')", ...another] })
  add('unpay/ونسبةُ الاكتساب صفر', 'admin_a', undo('part'), { before: [...earned(500, 700), "delete from settings where business_id = 1 and key = 'loyalty_earn_rate'", "insert into settings (business_id, key, value) values (1, 'loyalty_earn_rate', '0')", ...another] })
  add('unpay/وعلى الفاتورة تحصيلٌ آخر اكتسب', 'admin_a', undo('part'), { before: [...earned(500, 700), ...another] })
  add('unpay/وسُحبت من قبل', 'admin_a', undo('part'), { before: [...earned(500, 700), `insert into point_transactions (business_id, customer_id, type, points, balance_after, source_key) values (1, ${customer.hotel}, 'redeem', -5, 5, 'link:77:reverse')`] })

  // ── الإصدار ──
  const issue = (k, step) => post(`${I}/${invoice[k]}/issue`, {}, step), set = (key, value, bid = 1) => [`delete from settings where business_id = ${bid} and key = '${key}'`, `insert into settings (business_id, key, value) values (${bid}, '${key}', '${value}')`]
  add('issue/مسودّة', 'admin_a', [issue('draft'), issue('draft')])
  add('issue/بالإنجليزيّة وبصيغة عملةٍ أخرى', 'c6_issue', issue('draft'), { before: [en, ...set('symbol_pos', 'before'), ...set('decimals', '2'), ...set('vat_number', ' OM123 '), ...set('cr_number', '77'), 'update businesses set name_en = \'Shop / A\' where id = 1'] })
  add('issue/بلا عملةٍ مكتوبة', 'admin_a', issue('draft'), { before: ['delete from currencies where business_id = 1', ...set('currency', ' kwd ')] })
  add('issue/أوّلُ رقمٍ وما بعد الأكبر', 'admin_a', issue('draft'), { before: `update customer_invoices set number = 'CINV-000500' where id = ${invoice.paid}` })
  add('issue/ملغاةٌ وللجار وغائبة', 'admin_a', [issue('dead'), issue('other'), post(`${I}/999999/issue`, {})])
  add('issue/بلا مبلغ', 'admin_a', issue('draft'), { before: `update customer_invoices set subtotal = 0, tax_total = 0, total = 0 where id = ${invoice.draft}` })
  add('issue/بلا ضريبة', 'admin_a', issue('draft'), { before: `update customer_invoices set tax_total = 0, total = 20 where id = ${invoice.draft}` })
  add('issue/فترةٌ مقفلة', 'admin_a', issue('draft'), { before: set('books_closed_through', '2099-01-31') })
  add('issue/بلا صلاحيّة', 'c6_view', issue('draft'))
  add('issue/مغطّاةٌ بطلبٍ بلا قيد', 'admin_a', issue('draft'), { before: [`insert into orders (business_id, number, total, subtotal, status, ordered_at) values (1, 'C6-1', 5, 5, 'مكتمل', now())`, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.draft}, max(id) from orders`] })
  add('issue/إصداران معًا', 'admin_a', { parallel: [issue('draft'), issue('draft', { as: 'c6_issue' })] })
  // مسودّةٌ عليها خصمُ نقاط: 100 نقطة = 1 ريال (الافتراضُ)
  const withPoints = (points, discount, balance, more = []) => [...set('loyalty_enabled', '1'), 'update plans set capabilities = \'["loyalty"]\'', `update customer_invoices set loyalty_points = ${points}, loyalty_discount = ${discount}, discount_total = ${discount}, tax_total = ${((20 - discount) * 0.05).toFixed(3)}, total = ${((20 - discount) * 1.05).toFixed(3)} where id = ${invoice.draft}`, `update customer_invoice_items set discount = ${discount}, loyalty_discount = ${discount} where customer_invoice_id = ${invoice.draft}`, `update customers set points = ${balance} where id = ${customer.hotel}`, ...more]
  add('issue/تخصم نقاطها', 'admin_a', [issue('draft'), post(`${I}/${invoice.draft}/cancel`, { reason: 'تعود النقاط' })], { before: withPoints(200, 2, 500) })
  add('issue/رصيدُ النقاط تغيّر', 'admin_a', issue('draft'), { before: withPoints(200, 2, 150) })
  add('issue/ولا رصيدَ بالإنجليزيّة', 'admin_a', issue('draft'), { before: [en, ...withPoints(200, 2, 0)] })
  add('issue/قيمةُ النقطة تغيّرت', 'admin_a', issue('draft'), { before: withPoints(200, 2, 500, set('loyalty_redeem_value', '2')) })
  add('issue/بنودُها لم تعد تحمل الخصم', 'admin_a', issue('draft'), { before: withPoints(200, 2, 500, [`update customer_invoice_items set loyalty_discount = 1 where customer_invoice_id = ${invoice.draft}`]) })
  add('issue/قيدٌ لا يتوازن', 'admin_a', issue('draft'), { before: `update customer_invoices set tax_total = 5 where id = ${invoice.draft}` })
  add('issue/عميلُها حُذف', 'admin_a', issue('draft'), { before: withPoints(200, 2, 500, [`update customers set deleted_at = now() where id = ${customer.hotel}`]) })
  add('issue/سدّدتها النقاطُ كلَّها', 'admin_a', issue('draft'), { before: [...withPoints(1000, 10, 5000), ...set('loyalty_redeem_max_pct', '100'), `update customer_invoice_items set unit_price = 10 where customer_invoice_id = ${invoice.draft}`, `update customer_invoices set subtotal = 10, tax_total = 0, total = 0 where id = ${invoice.draft}`, 'update businesses set customer_invoice_preparation_enabled = true where id = 1', `insert into customer_invoice_preparations (business_id, customer_invoice_id, branch_id, fulfillment_type, scheduled_for, created_at) values (1, ${invoice.draft}, ${id.b1}, 'استلام', '2026-12-20', '2026-12-01')`] })

  // ── الإلغاء ──
  const cancel = (k, reason = 'خطأ', step) => post(`${I}/${invoice[k]}/cancel`, { reason }, step)
  const dual = set('dual_approval_corrections', '1')
  add('void/صادرةٌ بلا مال', 'admin_a', [cancel('today'), cancel('today')])
  add('void/مسودّةٌ بالإنجليزيّة', 'admin_a', cancel('draft'), { before: en })
  add('void/مدفوعةٌ ومسلَّمةٌ وعليها إشعار', 'admin_a', [cancel('paid'), cancel('late'), cancel('part')])
  add('void/عليها مذكّرتا تسليم', 'admin_a', cancel('late'), { before: 'delete from customer_payment_allocations' })
  add('void/عليها إشعارُ دائن', 'admin_a', cancel('part'), { before: 'delete from customer_payment_allocations' })
  add('void/بلا سببٍ وللجار وبلا صلاحيّة', 'admin_a', [cancel('today', ''), cancel('today', 'x'.repeat(201)), cancel('other'), cancel('today', 'س', { as: 'c6_view' })])
  add('void/بعد الإقرار الضريبيّ', 'admin_a', cancel('today'), { before: set('vat_filed_through', '2026-12-20') })
  add('void/بعد الإقرار ولا ضريبةَ عليها', 'admin_a', cancel('today'), { before: [...set('vat_filed_through', '2026-12-20'), ...set('vat_enabled', '0'), `update customer_invoices set tax_total = 0 where id = ${invoice.today}`] })
  add('void/اليومُ مقفل', 'admin_a', cancel('today'), { before: set('books_closed_through', '2099-01-31') })
  const link = (k, status, more = "null, '{}'") => `insert into customer_payment_links (business_id, customer_id, customer_invoice_id, reference, currency, amount, status, is_live, expires_at, meta) values (1, ${customer.hotel}, ${invoice[k]}, 'c6-${status}', 'OMR', 50, '${status}', true, ${more})`
  add('void/عليها رابطٌ لم يُدفع', 'admin_a', cancel('today'), { before: link('today', 'pending') })
  add('void/رابطُها انتهى', 'admin_a', cancel('today'), { before: link('today', 'pending', "'2026-01-01', '{}'") })
  add('void/محاولةٌ لم تُعرف نتيجتها', 'admin_a', cancel('today'), { before: link('today', 'failed', `null, '{"uncertain":true}'`) })
  add('void/محاولةٌ فشلت يقينًا', 'admin_a', cancel('today'), { before: link('today', 'failed') })
  add('void/طلبٌ معلَّقٌ لغيره', 'admin_a', cancel('noted'))
  add('void/يُرسل للاعتماد مرّةً', 'c6_asks', [cancel('today'), cancel('today'), cancel('today', 'س', { as: 'admin_a' })], { before: dual })
  add('void/للاعتماد بالإنجليزيّة وما لا يصحّ', 'c6_asks', [cancel('paid'), cancel('part'), cancel('draft'), cancel('late')], { before: [en, ...dual] })
  add('void/ولا أحدَ يعتمد', 'c6_asks', cancel('today'), { before: [...dual, "update users set status = 'معطل' where permissions::text like '%financialCorrection%' or role in ('admin', 'manager')"] })
  add('void/إلغاءان معًا', 'admin_a', { parallel: [cancel('today'), cancel('today')] })

  // ── إشعارُ الدائن ──
  const credit = (k, amount, tax, more = {}, step) => post(`${I}/${invoice[k]}/credit-note`, { amount, tax_amount: tax, reason: 'سببٌ مكتوب', basis: 'discount', token: uuid(), ...more }, step)
  add('credit/خصم', 'admin_a', credit('today', '21٫000', 1))
  add('credit/كلُّ الباقي', 'accountant_a', credit('today', 210, 10, { basis: 'return' }))
  add('credit/بالإنجليزيّة', 'admin_a', credit('today', 10.5, 0.5, { basis: 'error' }), { before: en })
  add('credit/بلا ضريبة', 'admin_b', credit('other', 5, null))
  add('credit/فوق الباقي ومردودةٌ كلُّها', 'admin_a', [credit('part', 9999, 1), credit('today', 210.0004, 10), credit('today', 210, 10), credit('today', 1, 0.04)])
  add('credit/ضريبةٌ فوق حدّها أو غائبة', 'admin_a', [credit('today', 100, 11), credit('today', 21, 1.002), credit('today', 21, 0), credit('today', 0.005, 0), credit('fresh', 10, 0)])
  add('credit/خاطئ', 'admin_a', [credit('today', 0, 1), credit('today', 5, 6), credit('today', null, 0), credit('today', 5, 0.1, { basis: 'x', reason: '', token: '' }), credit('today', 5, 0.1, { order_id: 1 }), credit('today', 5, 0.1, { lines: [{ key: 'i1', quantity: 1 }] })])
  // صفُّ المتجر وحده لا يشغّل سياسةً لم تُتَح في الكود: تسميةُ الطلب تبقى للإرجاع وحده
  add('credit/سياسةٌ كُتبت ولم تُتَح', 'admin_a', [credit('today', 5, 0.1, { order_id: 1 }), credit('today', 5, 0.1, { order_id: 1, basis: 'discount' }), credit('today', 5, 0.1, { order_id: 1, basis: 'discount', reason: '' })], { before: "insert into settings (business_id, key, value) values (1, 'accounting_policy.boutique_order_scoped_notes', '2026-01-01T00:00:00+04:00')" })
  add('credit/خاطئ بالإنجليزيّة', 'admin_a', [credit('today', 5, 6), credit('today', 5, 0.1, { order_id: 1, lines: [{ quantity: -1 }] })], { before: en })
  add('credit/على مسودّةٍ وملغاةٍ وللجار', 'admin_a', [credit('draft', 5, 0.1), credit('dead', 5, 0.1), credit('other', 5, 0.1)])
  add('credit/بلا صلاحيّة', 'c6_view', credit('today', 5, 0.1))
  add('credit/بالبنود والسياسةُ مطفأة', 'admin_a', [credit('today', null, null, { basis: 'return', lines: [{ key: 'i9', quantity: 1 }] }), credit('today', 5, 0.2, { basis: 'return', lines: [{ key: 'i9', quantity: 0 }] })])
  add('credit/بقطعٍ مسمّاة', 'admin_a', [credit('late', 13.125, 0.625, { basis: 'return', pieces: { [late[0]]: { quantity: 1, sellable: 1 }, [late[1]]: { quantity: 0 } } }), credit('late', 5, 0.1, { basis: 'return', pieces: { [fresh[0]]: { quantity: 1 } } }), credit('late', 5, 0.1, { basis: 'error', pieces: { [fresh[0]]: { quantity: 1 }, 7: { damaged: 2 } } })])
  const twin = uuid()
  add('credit/الإرسالُ نفسُه', 'admin_a', [credit('today', 10, 0.4, { token: twin }), credit('today', '10.000', '0.4', { token: twin }), credit('today', 11, 0.4, { token: twin })])
  add('credit/الإرسالُ نفسُه معًا', 'admin_a', { parallel: [credit('today', 10, 0.4, { token: 'both' }), credit('today', 10, 0.4, { token: 'both' }, { as: 'accountant_a' })] })
  add('credit/إشعاران معًا لا يفوقان الباقي', 'admin_a', { parallel: [credit('today', 150, 7), credit('today', 150, 7, {}, { as: 'accountant_a' })] })
  add('credit/بعد الإقرار', 'admin_a', [credit('today', 10, 0.4, { basis: 'error' }), credit('today', 10, 0.4)], { before: set('vat_filed_through', '2026-12-20') })
  add('credit/وعليها رابطُ دفع', 'admin_a', [credit('today', 170, 8), credit('today', 160, 7)], { before: link('today', 'pending') })
  add('credit/تعيد من النقاط بنسبتها', 'admin_a', [credit('today', 1, 0.04), credit('today', 69, 3), credit('today', 140, 6.6)], { before: [`update customer_invoices set loyalty_points = 100, loyalty_discount = 1 where id = ${invoice.today}`, `insert into point_transactions (business_id, customer_id, customer_invoice_id, type, points, balance_after, source_key) values (1, ${customer.hotel}, ${invoice.today}, 'redeem', -100, 0, 'cinv:${invoice.today}:redeem')`] })
  const ordered = (status = 'مكتمل') => [`insert into orders (business_id, branch_id, number, total, tax, subtotal, status, ordered_at) values (1, ${id.b2}, 'C6-1', 50, 2.5, 50, '${status}', now())`, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.today}, max(id) from orders`]
  add('credit/يسمّي طلبَه', 'admin_a', [credit('today', 30, 1.4, { basis: 'return', order_id: id.nextOrder }), credit('today', 30, 1.4, { basis: 'return', order_id: id.nextOrder }), credit('today', 20, 0.9, { basis: 'return', order_id: 999999 }), credit('today', 15, 0.7, { basis: 'return', order_id: id.nextOrder }, { as: 'accountant_a' })], { before: ordered() })
  add('credit/طلبُه ملغى', 'admin_a', credit('today', 30, 1.4, { basis: 'return', order_id: id.nextOrder }), { before: ordered('ملغي') })
  add('credit/طلبُ فرعٍ آخر', 'accountant_a', credit('today', 30, 1.4, { basis: 'return', order_id: id.nextOrder }), { before: [...ordered(), `insert into branch_user (user_id, branch_id) values (${id.user?.accountant_a}, ${id.b1})`] })
  add('credit/يُرسل للاعتماد مرّةً', 'c6_asks', [credit('today', 10, 0.4, { token: 'ap' }), credit('today', 10, 0.4, { token: 'ap' }), credit('today', 12, 0.4, { token: 'x'.repeat(64) }), credit('paid', 9, 0.4, { token: 'ap' }), credit('paid', 9999, 0.4), credit('paid', 9, 0.4, { token: 'x'.repeat(64) })], { before: dual })

  // ── البتّ في الطلبات ──
  const C = `${I}/corrections`, fixAt = (k) => `${C}/${id.fix?.[k]}`
  for (const who of ['admin_a', 'accountant_a', 'c6_approves', 'c6_history', 'c6_view', 'admin_b']) add(`fix/القائمة ${who}`, who, get(C))
  add('fix/القائمةُ بالإنجليزيّة ومفعّلة', 'admin_a', get(C), { before: [en, ...dual] })
  add('fix/اعتمادُ إلغاء', 'c6_approves', [post(`${fixAt('cancel')}/approve`, { note: 'موافق' }), post(`${fixAt('cancel')}/approve`, {}), post(`${fixAt('cancel')}/reject`, { reason: 'متأخّر' })])
  add('fix/اعتمادُ إشعارٍ بلا ملاحظة، ثمّ القائمة', 'admin_a', [post(`${fixAt('note')}/approve`, {}), get(C)])
  add('fix/لا يعتمد طلبَه ولا يرفضه', 'admin_a', [post(`${fixAt('cancel')}/approve`, {}), post(`${fixAt('cancel')}/reject`, { reason: 'لا أريد' })])
  add('fix/لا يعتمد طلبَه بالإنجليزيّة', 'admin_a', post(`${fixAt('cancel')}/approve`, {}), { before: en })
  add('fix/رفض', 'admin_a', [post(`${fixAt('note')}/reject`, { reason: 'لا' }), post(`${fixAt('note')}/reject`, {}), post(`${fixAt('note')}/reject`, { reason: 'المبلغُ خطأ' })])
  add('fix/سحب', 'admin_a', [post(`${fixAt('note')}/withdraw`, {}), post(`${fixAt('cancel')}/withdraw`, {}), post(`${fixAt('cancel')}/withdraw`, {})])
  add('fix/بلا صلاحيّة وللجار وغائب', 'c6_view', [post(`${fixAt('note')}/approve`, {}), post(`${fixAt('note')}/reject`, { reason: 'سبب' }), post(`${fixAt('note')}/withdraw`, {}), post(`${fixAt('note')}/approve`, {}, { as: 'admin_b' }), post(`${C}/999999/approve`, {}, { as: 'admin_a' })])
  add('fix/الفاتورةُ تبدّلت بعد الطلب', 'c6_approves', [post(`${fixAt('cancel')}/approve`, {}), post(`${fixAt('cancel')}/approve`, {})], { before: `update customer_invoices set notes = 'تبدّلت' where id = ${invoice.asked}` })
  add('fix/مقدّمُه عُطّل', 'c6_approves', post(`${fixAt('note')}/approve`, {}), { before: `update users set status = 'معطل' where id = ${id.user?.accountant_a}` })
  add('fix/مقدّمُه فقد صلاحيّته', 'c6_approves', post(`${fixAt('note')}/approve`, {}), { before: `update users set permissions = '["orders"]', permissions_known = '2027-01' where id = ${id.user?.accountant_a}` })
  add('fix/اعتمادٌ واليومُ مقفل', 'c6_approves', post(`${fixAt('cancel')}/approve`, {}), { before: set('books_closed_through', '2099-01-31') })
  add('fix/اعتمادان معًا', 'c6_approves', { parallel: [post(`${fixAt('note')}/approve`, {}), post(`${fixAt('note')}/approve`, {}, { as: 'admin_a' })] },
    // أيُّ المعتمدَين سبق ليس من السلوك؛ وأنّه أحدُهما وأنّ القرارَ واحدٌ منه
    { ignore: ['decided_by'], probe: `select count(*)::int as n from financial_corrections c join users u on u.id = c.decided_by where c.status = 'approved' and split_part(u.email, '@', 1) in ('c6_approves', 'admin_a') and c.decided_at > now() - interval '1 day'` })
  add('fix/الطلبُ في Laravel والاعتمادُ في Node والعكس', 'c6_asks', [credit('today', 10, 0.4, { token: 'round' }), post(`${C}/${id.nextFix}/approve`, {}, { as: 'c6_approves' })], { before: dual })

  // حالاتٌ تلزم الطفرات
  add('credit/نسبتان وضريبةٌ صفر', 'admin_a', credit('fresh', 10, 0), { before: `update customer_invoice_items set tax_rate = 0 where id = ${fresh[0]}` })
  add('issue/نقاطٌ بلا أثرٍ في الخصم', 'admin_a', issue('draft'), { before: withPoints(201, 0.1, 500, [...set('loyalty_redeem_points', '1000'), ...set('loyalty_redeem_value', '0.5'), ...set('loyalty_redeem_min', '0')]) })
  add('void/للاعتماد وعليها رابط', 'c6_asks', cancel('today'), { before: [...dual, link('today', 'pending')] })
  add('void/بعد الإقرار والضريبةُ مطفأةٌ الآن', 'admin_a', cancel('today'), { before: [...set('vat_filed_through', '2026-12-20'), ...set('vat_enabled', '0')] })
  add('void/بعد الإقرار بيوم', 'admin_a', cancel('today'), { before: [...set('vat_filed_through', '2026-10-01')] })
  add('void/مسودّةٌ عليها رابط', 'admin_a', cancel('draft'), { before: link('draft', 'pending') })
  add('void/ولا يعتمد إلّا هو', 'admin_a', cancel('today'), { before: [...dual, "update users set status = 'معطل' where (permissions::text like '%financialCorrection%' or role in ('admin', 'manager')) and email <> 'admin_a@poc.test'"] })
  add('void/رمزُ الطلب نفسُه من قبل', 'c6_asks', cancel('today'), { before: [...dual, `insert into financial_corrections (business_id, kind, customer_invoice_id, status, expected_revision, fingerprint, payload, summary, reason, edit_token, requested_by) values (1, 'customer_invoice_cancel', ${invoice.fresh}, 'withdrawn', 0, 'x', '{}', '{}', 'س', 'cancel:${invoice.today}:0', 1)`] })
  add('credit/ضريبتُها رُدّت من قبل', 'admin_a', [credit('today', 100, 4.762), credit('today', 105, 5), credit('today', 105, 5.24)], { before: `update customer_invoices set tax_total = 9 where id = ${invoice.today}` })
  // الجوابُ يتبع من سبق (ج٦-٦) فلا يثبت في Laravel نفسه؛ والثابتُ إشعارٌ واحد
  add('credit/الإرسالُ نفسُه بطلبين معًا', 'admin_a', { parallel: [credit('today', 10, 0.4, { token: 'mix' }), credit('today', 11, 0.4, { token: 'mix' }, { as: 'accountant_a' })] }, { race: true, probe: "select count(*) from customer_credit_notes where request_key = 'mix'" })
  add('credit/وضريبةُ طلبه أقلّ', 'admin_a', credit('today', 49, 2.3, { basis: 'return', order_id: id.nextOrder }), { before: [...ordered(), "update orders set tax = 1 where number = 'C6-1'"] })
  add('credit/طلبٌ من فاتورةٍ أخرى', 'admin_a', credit('fresh', 5, 0.2, { basis: 'return', order_id: id.nextOrder }), { before: ordered() })
  add('issue/سدّدتها النقاطُ واليومُ مقفل', 'admin_a', issue('draft'), { before: [...withPoints(1000, 10, 5000), ...set('loyalty_redeem_max_pct', '100'), ...set('books_closed_through', '2099-01-31'), `update customer_invoice_items set unit_price = 10 where customer_invoice_id = ${invoice.draft}`, `update customer_invoices set subtotal = 10, tax_total = 0, total = 0 where id = ${invoice.draft}`] })
  add('issue/تخصم نقاطَها ثمّ يعيد الإشعارُ بعضَها والإلغاءُ بقيّتَها', 'admin_a', [issue('draft'), post(`${I}/${invoice.draft}/cancel`, { reason: 'س' })], { probe: "select status from customer_invoices where id = " + invoice.draft, before: withPoints(200, 2, 500, [`insert into point_transactions (business_id, customer_id, customer_invoice_id, type, points, balance_after, source_key) values (1, ${customer.hotel}, ${invoice.draft}, 'earn', 50, 550, 'cinv:${invoice.draft}:redeem:cn:9')`]) })

  // ── القائمة ──
  add('list/المرشّحات', 'admin_a', ['', '?q=CINV-00000', '?q=الواحة', '?q=0', '?q=zz', '?q=91000001', '?q=%2B968 9100-0002', '?q=٩١٠٠٠٠٠٢', '?q=12', '?q=91', `?customer_id=${customer.hotel}`, '?customer_id=x', '?status=مسودة', '?status=zz', '?overdue=1', '?due_from=2026-12-01&due_to=2027-01-05', '?per_page=50', '?per_page=3&page=2', '?page=9'].map((x) => get(I + x)))
  add('list/رقمٌ دوليّ وهاتفُ جهة الاتّصال', 'admin_a', ['?q=00968 91000001', '?q=95551234', '?q=968'].map((x) => get(I + x)), { before: `update customers set contact_phone = '+968 9555 1234' where id = ${customer.plain}` })
  add('list/يومُ الاستحقاق', 'admin_a', [`?due_from=${id.today}`, `?due_to=${id.today}`, `?due_from=${id.today}&due_to=${id.today}`].map((x) => get(I + x)))
  add('list/الأحوال', 'admin_a', ['مسودة', 'ملغاة', 'مدفوعة', 'متأخرة', 'مدفوعة جزئيًا', 'غير مدفوعة', 'zz'].map((x) => get(`${I}?state=${x}`)))
  add('list/الفترات', 'admin_a', ['range=today', 'range=month', 'range=year', 'period=previous_month', 'period=month&month=2026-12', 'period=month_range&month_from=2026-10&month_to=2026-12', 'period=year&year=2026', 'period=custom&from=2026-12-01&to=2026-12-20', 'from=2026-11-01', 'period=all&status=صادرة'].map((x) => get(`${I}?${x}`)))
  add('list/بالإنجليزيّة وشيكٌ مرتجع', 'admin_a', [get(I), get(`${I}?period=custom&from=2026-12-01&to=2026-12-20&state=متأخرة`)], { before: [en, `update customer_payments set cheque_status = 'مرتجع' where id = ${id.payment?.paid}`] })
  add('list/فترةٌ لا تُقرأ', 'admin_a', [get(`${I}?period=month`), get(`${I}?period=month&month=2026-13`)].map((s) => ({ ...s, headers: { Accept: 'application/json' } })), { statusOnly: true, expect: [422, 422] })
  for (const who of ['admin_b', 'accountant_a', 'c6_approves', 'c6_none']) add(`list/الحارس ${who}`, who, get(I))

  // ── ما يُكتب من شاشة الفاتورة ──
  const person = (body, step) => post(`${I}/customers`, { language: 'ar', ...body }, step), preset = (customer_id, step) => post(`${I}/default-customer`, { customer_id }, step)
  add('screen/عميلٌ جديد', 'c6_view', [person({ name: ' شركةٌ جديدة ', phone: '92345678', email: 'x@y.test', tax_number: 'T', commercial_registration: 'C', address: 'ع', customer_type: 'فرد' }), person({ name: 'بالاسم' })])
  add('screen/عميلٌ خاطئ', 'admin_a', [person({ name: '', phone: '1', email: 'x', customer_type: 'zz', language: '' }), person({ name: 'x', phone: '91000001' })], { before: en })
  add('screen/العميلُ الافتراضيّ', 'admin_a', [preset(customer.hotel), preset(customer.hotel), preset(customer.plain), preset(''), preset(customer.other), preset('x')])
  add('screen/العميلُ الافتراضيّ بالإنجليزيّة وبلا صلاحيّة', 'admin_a', [preset(customer.hotel), preset(null), preset(customer.hotel, { as: 'c6_view' })], { before: en })
  const name = (order_id, reason, step) => post(`${I}/credit-notes/${id.credit}/order`, { order_id, reason }, step)
  const onPart = (status = 'مكتمل', total = 50, tax = 2.5) => [`insert into orders (business_id, branch_id, number, total, tax, subtotal, status, ordered_at) values (1, ${id.b2}, 'C6-1', ${total}, ${tax}, 50, '${status}', now())`, `insert into customer_invoice_orders (customer_invoice_id, order_id) select ${invoice.part}, max(id) from orders`]
  add('name/يسمّي طلبَ إشعارٍ سابق مرّةً', 'admin_a', [name(id.nextOrder, 'نُسي'), name(id.nextOrder, 'ثانيةً')], { before: onPart() })
  add('name/بالإنجليزيّة وما لا يصحّ', 'admin_a', [name(999999, 'س'), name('', ''), name(id.nextOrder, 'س', { as: 'accountant_a' }), name(id.nextOrder, 'س', { as: 'admin_b' })], { before: [en, ...onPart()] })
  add('name/طلبٌ ملغى', 'admin_a', name(id.nextOrder, 'س'), { before: onPart('ملغي') })
  add('name/المبلغُ أكبرُ من الطلب', 'admin_a', name(id.nextOrder, 'س'), { before: onPart('مكتمل', 10) })
  add('name/والضريبةُ أكبر', 'admin_a', name(id.nextOrder, 'س'), { before: onPart('مكتمل', 50, 0.1) })
  add('name/إشعارٌ صدر بإلغاء طلبه', 'admin_a', name(id.nextOrder, 'س'), { before: [...onPart(), `update customer_credit_notes set source = 'إلغاء طلب' where id = ${id.credit}`] })
  add('name/والفاتورةُ أُلغيت', 'admin_a', name(id.nextOrder, 'س'), { before: [...onPart(), `update customer_invoices set status = 'ملغاة' where id = ${invoice.part}`] })
  add('name/تسميتان معًا', 'admin_a', { parallel: [name(id.nextOrder, 'أ', asJson), name(id.nextOrder, 'أ', asJson)] }, { before: onPart() })

  // ── إشعارُ Paymob ──
  const pl = id.link ?? {}, prep = (k) => ['update businesses set customer_invoice_preparation_enabled = true where id = 1', `insert into customer_invoice_preparations (business_id, customer_invoice_id, branch_id, fulfillment_type, scheduled_for, created_at) values (1, ${invoice[k]}, ${id.b1}, 'استلام', '2026-12-20', '2026-12-01')`]
  add('paymob/دفعةٌ على فاتورة ثمّ الإشعارُ نفسُه', null, [notice(pl.part), notice(pl.part), notice(pl.part, { id: 7002 })])
  add('paymob/إشعاران معًا يُسجَّلان مرّةً', null, { parallel: [notice(pl.part), notice(pl.part)] })
  add('paymob/ثلاثةٌ معًا ودفعتان مختلفتان', null, { parallel: [notice(pl.free), notice(pl.free), notice(pl.free, { id: 7002 })] }, { race: true, probe: "select (select count(*) from customer_payments where method = 'Paymob') as payments, (select count(*) from journal_entries where source = 'تحصيل عميل') as entries, (select status from customer_payment_links where reference = 'pay-c6-free') as status" })
  once(id, add, { post, notice })
  add('paymob/يزيد على الباقي', null, notice(pl.over))
  add('paymob/بلا فاتورة', null, notice(pl.free))
  add('paymob/رابطٌ تجريبيّ', null, notice(pl.test, { is_live: false }))
  add('paymob/رابطٌ انتهت مدّته ودُفع', null, notice(pl.late), { before: prep('today') })
  add('paymob/فاتورتُه لم تعد صادرة', null, notice(pl.draft))
  add('paymob/متجرُ الجار', null, notice(pl.other))
  add('paymob/توقيعٌ لا يطابق', null, [notice(pl.part, {}, { sign: false }), notice(pl.part, {}, { secret: 'c6-hmac-2' }), notice(pl.other, {}, { secret: 'c6-hmac-1' }), { ...notice(pl.part), path: '/webhooks/paymob' }])
  add('paymob/توقيعٌ لا يطابق على مدفوع', null, [notice(pl.part), notice(pl.part, { id: 9 }, { sign: false })])
  add('paymob/رُدّت الدفعة', null, [notice(pl.part, { success: false, data: { message: 'x'.repeat(490) } }), notice(pl.part, { success: false, data: null }), notice(pl.part, { is_voided: true }), notice(pl.part, { is_refunded: 'true' }), notice(pl.part, { pending: true }), notice(pl.part, { pending: true, success: false })])
  // ‎Str::limit(…, 500)‎ يضيف «...» فيفيض عن العمود: 500 عند Laravel (ج٦-٧)
  add('paymob/سببُ ردٍّ طويل', null, notice(pl.part, { success: false, data: { message: 'x'.repeat(600) } }), { statusOnly: true, expect: 500 })
  add('paymob/لا تطابق الرابط', null, [notice(pl.part, { amount_cents: 99999 }), notice(pl.part, { currency: 'USD' }), notice(pl.part, { is_live: false }), notice(pl.part, { id: '' }), notice(pl.part, { currency: ' omr ', is_live: undefined, amount_cents: '100000' })])
  add('paymob/دفعةٌ معلَّقة', null, notice(pl.part, { pending: true }))
  for (const [why, more] of [['مبلغٌ لا يطابق', { amount_cents: 99999 }], ['عملةٌ لا تطابق', { currency: 'USD' }], ['بيئةٌ لا تطابق', { is_live: false }], ['بلا رقم عمليّة', { id: '' }]]) add(`paymob/${why}`, null, notice(pl.part, more))
  add('paymob/استُرجعت بعد الدفع', null, [notice(pl.part), notice(pl.part, { id: 7100, has_parent_transaction: true, amount_cents: 40000 }), notice(pl.part, { id: 7100, has_parent_transaction: true, amount_cents: 40000 }), notice(pl.part, { id: 7101, has_parent_transaction: true, amount_cents: 1500 }), notice(pl.part, { id: 7102, has_parent_transaction: true, amount_cents: 5, currency: 'USD' }), notice(pl.part, { id: 7103, has_parent_transaction: true, success: false }), notice(pl.part, { is_refunded: true }), notice(pl.part, { is_voided: true })])
  add('paymob/التقاطُ دفعةٍ محجوزة', null, [notice(pl.part), notice(pl.part, { id: 7200, has_parent_transaction: true, is_capture: true })])
  add('paymob/رقمُ العمليّة على رابطٍ آخر', null, [notice(pl.part), notice(pl.free)])
  add('paymob/بالمرجع بلا رقم طلب', null, notice(pl.part, { order: { merchant_order_id: pl.part?.reference } }))
  add('paymob/ما لا نعرفه', null, [notice(pl.part, { order: { id: 1, merchant_order_id: 'pay-zz' } }), notice(pl.part, { order: { id: 1, merchant_order_id: 'zz' } }), { as: null, csrf: false, path: '/webhooks/paymob', body: {} }, { as: null, csrf: false, path: '/webhooks/paymob', body: { obj: 'x' } }].map((s) => ({ ...s, headers: { Accept: 'application/json' } })))
  add('paymob/يُرسل المدفوعةَ إلى التجهيز ويكسب نقاطًا', null, notice(pl.late), { before: [...prep('today'), "update customer_payment_links set status = 'pending', expires_at = '2027-06-01 10:00:00' where reference = 'pay-c6-late'", ...set('loyalty_enabled', '1'), 'update plans set capabilities = \'["loyalty"]\''] })
  add('paymob/عميلُه حُذف', null, notice(pl.part), { before: `update customers set deleted_at = '2026-12-20' where id = ${customer.hotel}` })
  add('paymob/اليومُ مقفل', null, notice(pl.part), { statusOnly: true, before: set('books_closed_through', '2099-01-31') })

  // ── إنشاءُ روابط الدفع (Paymob وهميّ على 127.0.0.1) ──
  const ask = (k, body = {}, step) => post(`${I}/${invoice[k]}/payment-link`, body, step), askOf = (who, body, step) => post(`/admin/customers/${customer[who]}/payment-link`, body, step), none = 'delete from customer_payment_links'
  add('link/لباقي الفاتورة ثمّ يُعاد القائم', 'admin_a', [ask('today'), ask('today'), ask('today', { amount: 50 })], { before: none })
  add('link/بمبلغٍ ووصفٍ بالإنجليزيّة', 'accountant_a', ask('part', { amount: '10.125', description: ' وصفٌ ' }), { before: [none, en, `update customers set email = 'shop@x.test', phone = '+968 9100 0001' where id = ${customer.hotel}`] })
  add('link/فاتورةُ عميلٍ حُذف: اسمُه باقٍ على رابطها', 'admin_a', ask('gone'), { before: 'update customers set deleted_at = now() where id = ' + customer.gone })
  add('link/لعميلٍ بلا فاتورة', 'admin_a', [askOf('plain', { amount: 5 }), askOf('plain', { amount: 5, description: 'x'.repeat(251) }), askOf('plain', {}), askOf('other', { amount: 5 }), askOf('gone', { amount: 5 })], { before: none })
  add('link/بلا هاتفٍ ولا بريد', 'admin_a', askOf('plain', { amount: 5 }), { before: [none, `update customers set phone = null, email = 'x' where id = ${customer.plain}`] })
  add('link/رقمٌ أجنبيّ وتجربةٌ بلا Apple Pay', 'admin_a', askOf('plain', { amount: 5 }), { before: [none, `update customers set phone = '0097150123456' where id = ${customer.plain}`, "update payment_gateways set mode = 'test', omannet_integration_id = '2', apple_pay_integration_id = '3'"] })
  add('link/بكلّ الوسائل', 'admin_a', askOf('plain', { amount: 5 }), { before: [none, "update payment_gateways set omannet_integration_id = '2', apple_pay_integration_id = '3'"] })
  add('link/ما لا يصحّ', 'admin_a', [ask('draft'), ask('dead'), ask('paid'), ask('today', { amount: 211 }), ask('today', { amount: 0 }), ask('today', { amount: 0.0001 }), ask('other'), post(`${I}/999999/payment-link`, {})], { before: none })
  add('link/بلا صلاحيّة', 'c6_view', [ask('today'), askOf('plain', { amount: 5 })])
  add('link/والبوّابةُ ناقصة', 'admin_a', ask('today'), { before: [none, "update payment_gateways set api_key = null"] })
  add('link/والبوّابةُ متوقّفةٌ أو بلا بيئة', 'admin_a', [ask('today'), { sql: 'update payment_gateways set active = true, mode = null' }, ask('today')], { before: [none, 'update payment_gateways set active = false'] })
  for (const mode of ['bare', 'nourl', 'noid', 'text', 'down', 'missing', 'detail', 'fields', 'silent', 'denied', 'badkey', 'authdown', 'notoken', 'cut']) add(`link/جوابُ Paymob ${mode}`, 'admin_a', [ask('today')], { stub: mode, before: none })
  add('link/محاولةٌ لم تُعرف ثمّ طلبٌ جديد', 'admin_a', [ask('today'), ask('today', { replace_uncertain: '0' }), ask('today', { replace_uncertain: true })], { before: [none, link('today', 'failed', `null, '{"uncertain":true}'`)] })
  add('link/والقائمُ انتهت مدّته', 'admin_a', ask('today'), { before: [none, link('today', 'pending', "'2026-01-01', '{}'")] })
  add('link/طلبان معًا يُنشئان رابطًا واحدًا', 'admin_a', { parallel: [ask('today'), ask('today', {}, { as: 'accountant_a' })] }, { race: true, before: none, probe: "select count(*) from customer_payment_links where status = 'pending'" })

  // ── ربطُ Paymob ──
  const G = '/admin/integrations/paymob', keys = { public_key: ' pk ', card_integration_id: '١٢٣', secret_key: 'sk', hmac_secret: 'hm', api_key: 'ak', mode: 'test', active: true }, bare = 'delete from payment_gateways'
  add('gateway/الشاشة', 'admin_a', get(G))
  add('gateway/بالإنجليزيّة ولمتجرٍ له قالب', 'admin_a', get(G), { before: [en, "update businesses set storefront_theme = 'ribbon' where id = 1", "update payment_gateways set mode = 'zz', apple_pay_integration_id = '3', omannet_integration_id = '2'"] })
  add('gateway/بلا صفٍّ ومتوقّفةٌ وفارغة', 'admin_a', [get(G), { sql: "insert into payment_gateways (business_id, provider, public_key, card_integration_id, active) values (1, 'paymob', '', '', false)" }, get(G), { sql: "update payment_gateways set mode = 'live', public_key = 'x'" }, get(G)], { before: bare })
  add('gateway/أوّلُ حفظ', 'admin_a', [post(G, keys), get(G)], { before: bare })
  add('gateway/يبقى السرُّ المتروك فارغًا', 'admin_a', [post(G, { public_key: 'pk_fake', card_integration_id: '1', active: true }), post(G, { public_key: 'pk2', card_integration_id: '1', omannet_integration_id: '2', apple_pay_integration_id: '3', secret_key: 'sk_fake', api_key: 'جديد', active: true })])
  add('gateway/ناقصةٌ لا تُشغَّل', 'admin_a', post(G, { ...keys, secret_key: '' }), { before: bare })
  add('gateway/ناقصةٌ كانت تعمل', 'admin_a', post(G, { active: 1, public_key: '' }))
  add('gateway/إطفاء', 'admin_a', post(G, { public_key: 'pk_fake', card_integration_id: '1' }))
  add('gateway/خاطئ', 'admin_a', [post(G, { ...keys, card_integration_id: 'x', omannet_integration_id: '0', mode: 'zz' }), post(G, { ...keys, card_integration_id: '5', omannet_integration_id: '5', apple_pay_integration_id: '5', api_key: 'x'.repeat(2001), active: 'x' })])
  add('gateway/خاطئ ومعه رمزُ استعادة', 'admin_a', post(G, { ...keys, card_integration_id: 'x', token: 'r'.repeat(64) }))
  add('gateway/خاطئ بالإنجليزيّة', 'admin_a', post(G, { ...keys, card_integration_id: 'x', omannet_integration_id: '0', apple_pay_integration_id: 'x' }), { before: en })
  add('gateway/ناقصةٌ كانت بلا بطاقة', 'admin_a', post(G, { public_key: 'pk_fake', active: 1 }))
  add('gateway/كاملةٌ ومتوقّفة', 'admin_a', get(G), { before: 'update payment_gateways set active = false' })
  add('gateway/قالبٌ لا نعرفه', 'admin_a', get(G), { before: "update businesses set storefront_theme = 'zz' where id = 1" })
  add('gateway/حفظٌ بلا تغيير', 'admin_a', post(G, { public_key: 'pk_fake', card_integration_id: '1', secret_key: 'sk_fake', hmac_secret: 'c6-hmac-1', api_key: 'ak_fake', mode: 'live', active: true }))
  add('gateway/بلا صلاحيّة', 'c6_view', [get(G), post(G, keys)])
  forms(id, add, { post, put, del, get, en })
  // جلسةٌ فيها موظّفُ صندوقٍ لم يعد موجودًا: ما ينساه Laravel من الجلسة يُنسى
  add('cashier/حُذف وبقي في الجلسة', 'admin_a', [credit('today', 10, 0.4), collect('today', 5), deliver('fresh', { [id.fresh[0]]: 1 }), cancel('draft')], { before: folded, session: { pos_cashier_id: 999999 } })
  rounding(add, { post, get })
  gaps(id, add, { post, put, get, notice, en })
  if (lab) { S.length = 0; policies(id, add, { post, put, get, notice }) } // ما خلف السياسات وحده (policies.mjs)
  return S
}
/** الفاعلون المذكورون في السيناريوهات المختارة — تُسأل قبل البذر بمعرّفاتٍ وهميّة */
const any = () => new Proxy({}, { get: (_, k) => (k === Symbol.iterator ? undefined : 0) })
export const actorsOf = (chosen, lab = false) => {
  const names = ['link', 'project', 'quote', 'customer', 'product', 'invoice', 'note', 'payment']
  const defs = scenarios({ ...Object.fromEntries(names.map((n) => [n, any()])), late: [1, 2, 3, 4, 5, 6], fresh: [1], draftItem: [1], user: any() }, { lab }).filter(chosen)
  return [...new Set(defs.flatMap((d) => [d.as, ...d.steps.flatMap((x) => x.parallel ?? [x]).map((x) => x.as)]).filter(Boolean))]
}
