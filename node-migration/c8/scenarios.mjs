// C8 — سيناريوهاتُ الكتابة. كلُّ واحدٍ يُشغَّل على Laravel ثمّ Node من لقطةٍ واحدة (c4/runner.mjs): الردّ والجلسة وكلُّ جدولٍ وختمُ المتجر و`probe`.
import { existsSync, readFileSync } from 'node:fs'
const BOOK_FILE = new URL('./customers.xlsx', import.meta.url), BOOK = existsSync(BOOK_FILE) ? readFileSync(BOOK_FILE) : Buffer.alloc(0) // مولَّد: c8/gen-workbook.php
import { book as sheets, limits } from '../c11/samples_limits.mjs' // C11: مصنّفٌ بخلاياه كما تُكتب
import policies from './scenarios_policies.mjs'
import money, { boutique, journeys, notices, portalPages } from './scenarios_money.mjs'
const post = (path, body) => ({ path, body, method: 'POST' }), putTo = (path, body) => ({ path, body, method: 'PUT' })
const patchTo = (path, body) => ({ path, body, method: 'PATCH' }), del = (path) => ({ path, method: 'DELETE' })
const GONE = 999999, get = (path) => ({ path, method: 'GET', body: undefined })
export const PHONES = "select key from cache where key like '%phone-review%' order by key"
export default function scenarios(id) {
  const out = [], add = (name, as, steps, more = {}) => out.push({ name, as, steps: [steps].flat(), ...more })
  // ───── الكوبونات ─────
  const K = '/admin/coupons', full = { code: ' new5 ', type: 'نسبة', value: '5', min_order: '2.5', max_uses: '100', per_customer_limit: '2', expires_at: '2027-06-30' }
  add('coupon/كامل', 'admin_a', post(K, full))
  add('coupon/أقلّ ما يكفي', 'admin_a', post(K, { code: 'x', type: 'مبلغ', value: 1.2345 }))
  add('coupon/بلا حدٍّ للزبون', 'admin_a', post(K, { ...full, per_customer_limit: '' }))
  add('coupon/أرقام عربيّة', 'admin_a', post(K, { ...full, value: '١٢٫٥', max_uses: '١٠' }))
  add('coupon/تاريخ بساعة', 'admin_a', post(K, { ...full, expires_at: '2027-06-30 17:30' }))
  add('coupon/تاريخ بصيغة أخرى', 'admin_a', post(K, { ...full, expires_at: '30 June 2027' }))
  add('coupon/ينتهي أمس', 'admin_a', post(K, { ...full, expires_at: 'yesterday' }))
  add('coupon/ينتهي اليوم', 'admin_a', post(K, { ...full, expires_at: 'today' }))
  add('coupon/نسبة فوق المئة', 'admin_a', post(K, { ...full, value: 100.001 }))
  add('coupon/مبلغ فوق المئة', 'admin_a', post(K, { ...full, type: 'مبلغ', value: 100.001 }))
  add('coupon/مكرّر بحروف صغيرة', 'admin_a', post(K, { ...full, code: 'save10' }))
  add('coupon/كود الجار مباح', 'admin_a', post(K, { ...full, code: 'neighbour' }))
  add('coupon/كود عربيّ', 'admin_a', post(K, { ...full, code: 'خصم é' }))
  add('coupon/فارغ', 'admin_a', post(K, {}))
  add('coupon/JSON', 'admin_a', { ...post(K, { code: '' }), headers: { Accept: 'application/json' } })
  add('coupon/إنجليزيّة', 'admin_a', post(K, { ...full, expires_at: 'yesterday', value: 101 }), { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" })
  add('coupon/التسويق وحده', 'c8_mkt', post(K, full))
  add('coupon/بلا قسم التسويق', 'c8_cust', post(K, full))
  add('coupon/بلا الميزة', 'admin_a', post(K, full), { before: "update plans set capabilities = '[\"loyalty\"]' where id = (select plan_id from businesses where id = 1)" })
  add('coupon/بلا رمز', 'admin_a', { ...post(K, full), csrf: false })
  add('coupon/حدود جديدة', 'admin_a', patchTo(`${K}/${id.k_SAVE10}/limits`, { max_uses: '7', per_customer_limit: 3 }))
  add('coupon/حدود بلا تبديل', 'admin_a', patchTo(`${K}/${id.k_LIMITED}/limits`, { max_uses: 5, per_customer_limit: '2' }))
  add('coupon/إطفاء الحدّ يُبقي لحظته', 'admin_a', patchTo(`${K}/${id.k_LIMITED}/limits`, {}))
  add('coupon/إشعالٌ بعد إطفاء', 'admin_a', patchTo(`${K}/${id.k_WASLIMITED}/limits`, { per_customer_limit: 4 }))
  add('coupon/حدود بلا زبون', 'admin_a', patchTo(`${K}/${id.k_SAVE10}/limits`, { max_uses: 9 }))
  add('coupon/حدود مرفوضة', 'admin_a', patchTo(`${K}/${id.k_SAVE10}/limits`, { max_uses: 0, per_customer_limit: 1001 }))
  add('coupon/حدود الجار', 'admin_a', patchTo(`${K}/${id.k_NEIGHBOUR}/limits`, { max_uses: 1 }))
  add('coupon/إيقاف ثمّ تفعيل', 'admin_a', [post(`${K}/${id.k_SAVE10}/toggle`), post(`${K}/${id.k_SAVE10}/toggle`)])
  add('coupon/تفعيل', 'admin_a', post(`${K}/${id.k_OFF}/toggle`))
  add('coupon/تبديل الجار', 'admin_a', post(`${K}/${id.k_NEIGHBOUR}/toggle`))
  add('coupon/حذف', 'admin_a', del(`${K}/${id.k_LIMITED}`))
  add('coupon/حذف الجار', 'admin_a', del(`${K}/${id.k_NEIGHBOUR}`))
  add('coupon/حذف غائب', 'admin_a', del(`${K}/${GONE}`)) // بلا JSON: جسمُه في وضع التصحيح يحمل أثر الاستثناء

  // ───── قوالب الطلب المخصَّص ─────
  const T = '/admin/custom-order-templates', tpl = { name: ' قالب ', name_en: 'Tpl', modes: ['budget', 'value'], default_mode: 'value', base_label: 'أساس', base_label_en: 'Base', allow_components: true, allow_addons: '1', components_restockable_default: 0, active: false }
  const color = { id: id['f_اللون'], label: 'اللون', type: 'select', required: true, options: [{ id: id['o_أبيض'], label: 'أبيض ناصع', label_en: 'White' }, { label: 'أزرق', active: false }] }
  add('template/كامل', 'admin_a', post(T, { ...tpl, fields: [{ label: 'أ', type: 'select', options: [{ label: 'س' }, { label: 'ص', label_en: 'Y', active: '0' }] }, { label: 'ب', label_en: 'B', type: 'checkbox', internal: '1', required: 1, active: 0 }] }))
  add('template/أقلّ ما يكفي', 'admin_a', post(T, { name: 'x', modes: ['budget'] }))
  add('template/وضعٌ افتراضيّ خارج القائمة', 'admin_a', post(T, { name: 'x', modes: ['budget'], default_mode: 'value' }))
  add('template/أوضاعٌ بمفاتيح', 'admin_a', post(T, { name: 'x', modes: { a: 'budget', b: 'value' } }))
  add('template/حقلٌ بمعرّف الجار يُنشأ', 'admin_a', post(T, { ...tpl, fields: [{ id: id['f_حقل الجار'], label: 'مسروق', type: 'select', options: [{ id: id['o_خيار الجار'], label: 'خ' }] }] }))
  add('template/مرفوض', 'admin_a', post(T, { name: '', modes: [], fields: [{ type: 'x', options: [{}] }] }))
  add('template/مرفوض إنجليزيّة', 'admin_a', post(T, { modes: ['z'], fields: 'x' }), { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" })
  add('template/حقولٌ فوق الحدّ', 'admin_a', post(T, { ...tpl, fields: Array.from({ length: 31 }, (_, i) => ({ label: `ح${i}`, type: 'number' })) }))
  add('template/تعديل في الموضع', 'admin_a', putTo(`${T}/${id['m_باقة']}`, { ...tpl, fields: [{ label: 'جديد', type: 'number' }, color] }))
  add('template/بلا تبديل', 'admin_a', putTo(`${T}/${id['m_باقة']}`, { name: 'باقة', name_en: 'Bouquet', modes: ['value', 'budget'], default_mode: 'value', base_label: 'القيمة', allow_components: true, allow_addons: false, fields: [{ id: id['f_اللون'], label: 'اللون', type: 'select', required: true, options: [{ id: id['o_أحمر'], label: 'أحمر' }, { id: id['o_أبيض'], label: 'أبيض' }] }, { id: id['f_البطاقة'], label: 'البطاقة', type: 'long_text', internal: true }] }))
  add('template/نوعٌ بلا خيارات يمحوها', 'admin_a', putTo(`${T}/${id['m_باقة']}`, { ...tpl, fields: [{ ...color, type: 'number' }] }))
  add('template/بلا حقول', 'admin_a', putTo(`${T}/${id['m_باقة']}`, tpl))
  add('template/تعديل الجار', 'admin_a', putTo(`${T}/${id['m_جار']}`, tpl))
  add('template/تعديل محذوف', 'admin_a', putTo(`${T}/${id['m_محذوف']}`, tpl))
  add('template/حذف', 'admin_a', del(`${T}/${id['m_باقة']}`))
  add('template/حذف الجار', 'admin_a', del(`${T}/${id['m_جار']}`))
  add('template/ترتيب', 'admin_a', post(`${T}/reorder`, { ids: [id['m_صندوق'], id['m_جار'], String(id['m_باقة']), id['m_محذوف']] }))
  add('template/ترتيبٌ لا شيء فيه', 'admin_a', post(`${T}/reorder`, { ids: [GONE] }))
  add('template/ترتيب مرفوض', 'admin_a', post(`${T}/reorder`, { ids: ['x', null] }))
  add('template/بلا القسم', 'c8_cust', post(T, tpl))

  // ───── العملاء ─────
  const U = '/admin/customers', of = (key, rest = '') => `${U}/${id[`u_${key}`]}${rest}`
  const person = { name: '  سالم  Ali ', phone: '92223333', email: 'a@example.test', language: 'en', tax_number: 'OM1', address: 'صلالة', branch_id: id.b2 }
  const custom = (name, as, steps, more) => add(`customer/${name}`, as, steps, { probe: PHONES, ...more })
  custom('إضافة', 'admin_a', post(U, person))
  custom('إضافة بأقلّ ما يكفي', 'admin_a', post(U, { name: 'س', language: 'ar' }))
  custom('إضافة بلا لغة', 'admin_a', post(U, { ...person, language: '' }))
  custom('فرع الجار يُترك', 'admin_a', post(U, { ...person, branch_id: id.bother }))
  custom('فرعٌ محذوف يُترك', 'admin_a', post(U, { ...person, branch_id: id.bdead }))
  custom('هاتفٌ ناقص', 'admin_a', post(U, { ...person, phone: '9222' }))
  custom('هاتفٌ مكرّر بشكلٍ آخر', 'admin_a', post(U, { ...person, phone: '+968 9123 0001' }))
  custom('هاتفُ محذوف', 'admin_a', post(U, { ...person, phone: '91230009' }))
  custom('هاتفُ الجار مباح', 'admin_a', post(U, { ...person, phone: '91230077' }))
  custom('هاتفٌ بأرقام عربيّة', 'admin_a', post(U, { ...person, phone: '٩٢٢٢٤٤٤٤' }))
  custom('إضافة من قسم العملاء', 'c8_cust', post(U, person))
  custom('إضافة بلا القسم', 'c8_mkt', post(U, person))
  custom('تعديل', 'admin_a', putTo(of('كامل'), person))
  custom('تعديل بلا تبديل', 'admin_a', putTo(of('كامل'), { name: 'عميل كامل', phone: '91230001', email: 'full@example.test', language: 'ar', tax_number: 'T1', address: 'مسقط', branch_id: id.b1 }))
  custom('تعديل يُبقي رقمًا قديمًا معيبًا', 'admin_a', putTo(of('محذَّر'), { name: 'ن', phone: '0123', language: 'ar' }))
  custom('تعديل بمدخلٍ ناقص المفاتيح', 'admin_a', putTo(of('كامل'), { name: 'ن', language: 'ar' }))
  custom('تعديل الجار', 'admin_a', putTo(of('جار'), person))
  custom('تعديل محذوف', 'admin_a', putTo(of('محذوف'), person))
  custom('حذف', 'admin_a', del(of('كامل')))
  custom('حذف الجار', 'admin_a', del(of('جار')))
  custom('لغة', 'admin_a', post(of('فارغ', '/language'), { language: 'en' }))
  custom('لغةٌ مرفوضة', 'admin_a', post(of('فارغ', '/language'), { language: 'fr' }))
  custom('ملاحظة', 'admin_a', post(of('كامل', '/note'), { notes: 'جديدة\nبسطرين' }))
  custom('محو الملاحظة', 'admin_a', post(of('كامل', '/note'), { notes: ' ' }))
  custom('ملاحظةٌ طويلة', 'admin_a', post(of('كامل', '/note'), { notes: 'م'.repeat(2001) }))
  custom('ملاحظة للجار', 'admin_a', post(of('جار', '/note'), { notes: 'x' }))
  const inside = (name, who, body, as = 'admin_a') => custom(`داخليّ ${name}`, as, post(of(who, '/internal'), body))
  inside('ميلاد كامل', 'فارغ', { birth_day: 29, birth_month: 2, birth_year: 2000 })
  inside('كبيسةٌ بلا سنة', 'فارغ', { birth_day: '29', birth_month: '2' })
  inside('يومٌ ليس في شهره', 'فارغ', { birth_day: 31, birth_month: 4 })
  inside('كبيسةٌ في سنةٍ بسيطة', 'فارغ', { birth_day: 29, birth_month: 2, birth_year: 2001 })
  inside('سنةٌ بلا يوم', 'كامل', { birth_year: 1999 })
  inside('يومٌ بلا شهر', 'فارغ', { birth_day: 3 })
  inside('شهرٌ بلا يوم', 'فارغ', { birth_month: 3 })
  inside('سنةٌ قادمة', 'فارغ', { birth_day: 3, birth_month: 3, birth_year: 2027 })
  inside('حظر', 'كامل', { alert_enabled: true, alert_type: 'block', alert_reason: '  لا يدفع ' })
  inside('تحذير', 'كامل', { alert_enabled: '1', alert_type: 'warning' })
  inside('تنبيهٌ بلا نوع', 'كامل', { alert_enabled: '1' })
  inside('إطفاء التحذير يُبقي السبب', 'محذَّر', { alert_enabled: false, alert_type: 'warning', alert_reason: 'انتبه' })
  inside('رفع الحظر للمالك', 'محظور', { alert_enabled: false })
  inside('رفع الحظر بلا صلاحيّته', 'محظور', { alert_enabled: false }, 'c8_cust')
  inside('الحظر إلى تحذيرٍ بلا صلاحيّته', 'محظور', { alert_enabled: true, alert_type: 'warning' }, 'c8_cust')
  inside('رفع الحظر بصلاحيّته', 'محظور', { alert_enabled: false }, 'c8_custset')
  inside('الحظر يبقى', 'محظور', { alert_enabled: true, alert_type: 'block', alert_reason: 'آخر' }, 'c8_cust')
  inside('للجار', 'جار', {})
  inside('غيرُ محظورٍ بلا صلاحيّة التجاوز', 'فارغ', { birth_day: 1, birth_month: 1 }, 'c8_cust')
  inside('بلا تبديل', 'كامل', { birth_day: 5, birth_month: 6, birth_year: 1990 })
  const points = (name, who, body, as = 'admin_a', more = {}) => custom(`نقاط ${name}`, as, post(of(who, '/points-adjust'), body), more)
  points('زيادة', 'كامل', { direction: 'add', points: '30', reason: ' هديّة ' })
  // رصيدُه يُقال هنا: ما تزيده البذورُ لا يجعل «فوق الرصيد» دونه
  const HAS = { before: `update customers set points = 120 where id = ${id['u_كامل']}` }
  points('نقص', 'كامل', { direction: 'deduct', points: 120, reason: 'تصحيح' }, 'admin_a', HAS)
  points('نقصٌ فوق الرصيد', 'كامل', { direction: 'deduct', points: 121, reason: 'تصحيح' }, 'admin_a', HAS)
  points('سببٌ طويل', 'كامل', { direction: 'add', points: 1, reason: 'س'.repeat(200) })
  points('مرفوض', 'كامل', { direction: 'x', points: 0, reason: 'ab' })
  points('بلا صلاحيّته', 'كامل', { direction: 'add', points: 1, reason: 'سبب' }, 'c8_cust')
  points('بصلاحيّته', 'كامل', { direction: 'add', points: 1, reason: 'سبب' }, 'c8_custset')
  points('للجار', 'جار', { direction: 'add', points: 1, reason: 'سبب' })
  points('بلا ميزة الولاء', 'كامل', { direction: 'add', points: 1, reason: 'سبب' }, 'admin_a', { before: "update plans set capabilities = '[\"marketing_tools\"]' where id = (select plan_id from businesses where id = 1)" })
  custom('نقاط نقصان متزامنان', 'admin_a', { parallel: [0, 1].map((n) => ({ ...post(of('كامل', '/points-adjust'), { direction: 'deduct', points: 100, reason: 'تزامن' }), as: ['admin_a', 'c8_custset'][n] })) }, { ...HAS, anyOrder: true, ignore: ['note', 'user_name', 'description'] })
  const place = { label: 'مزرعة', city: 'بركاء', area: 'أ', street: 'ب' }
  custom('عنوانٌ أوّل افتراضيّ', 'admin_a', post(of('فارغ', '/addresses'), place))
  custom('عنوانٌ آخر', 'admin_a', post(of('كامل', '/addresses'), { label: 'x', city: 'y' }))
  custom('تعديل عنوان', 'admin_a', post(of('كامل', '/addresses'), { ...place, address_id: id['a_عمل'] }))
  custom('تعديل عنوان الجار', 'admin_a', post(of('كامل', '/addresses'), { ...place, address_id: id['a_الجار'] }))
  custom('عنوانٌ مرفوض', 'admin_a', post(of('كامل', '/addresses'), { label: 'ع'.repeat(61) }))
  custom('عنوانٌ لعميل الجار', 'admin_a', post(of('جار', '/addresses'), place))
  custom('عنوانٌ يصير الافتراضيّ', 'admin_a', post(of('كامل', `/addresses/${id['a_عمل']}/default`)))
  custom('الافتراضيُّ نفسه', 'admin_a', post(of('كامل', `/addresses/${id['a_بيت']}/default`)))
  custom('افتراضيٌّ لعنوانٍ ليس له', 'admin_a', post(of('كامل', `/addresses/${id['a_وحيد']}/default`)))
  custom('حذف الافتراضيّ يورّث', 'admin_a', del(of('كامل', `/addresses/${id['a_بيت']}`)))
  custom('حذف غير الافتراضيّ', 'admin_a', del(of('كامل', `/addresses/${id['a_عمل']}`)))
  custom('حذف غير الافتراضيّ والأقدمُ ليس افتراضيًّا', 'admin_a', del(of('عناوين', `/addresses/${id['a_ع٣']}`)))
  custom('حذف العنوان الوحيد', 'admin_a', del(of('محظور', `/addresses/${id['a_وحيد']}`)))
  custom('حذف عنوان الجار', 'admin_a', del(of('جار', `/addresses/${id['a_الجار']}`)))
  custom('استعادة', 'admin_a', post(of('محذوف', '/restore')))
  custom('استعادة غير محذوف', 'admin_a', post(of('كامل', '/restore')))
  custom('استعادة محذوف الجار', 'admin_a', post(of('جارمحذوف', '/restore')))
  custom('محو', 'c8_custset', del(of('محذوف', '/purge')))
  custom('محو من له فاتورة', 'admin_a', del(`/admin/customers/${id.u_full}/purge`), { before: "update customers set deleted_at = now() where business_id = 1 and phone = '91230001'" })
  // محذوفٌ لا يمسكه إلّا مستندٌ واحد: كلُّ جدولٍ من الثلاثة يمنع المحوَ وحده. ويبقى صفُّه وصفُّ مستنده
  const binned = `(select id from customers where business_id = 1 and name = 'عميل محذوف' and deleted_at is not null order by id desc limit 1)`, held = "select (select count(*) from customers where name = 'عميل محذوف' and business_id = 1) as customers, (select count(*) from customer_payments) as payments, (select count(*) from customer_payment_links) as links, (select count(*) from customer_invoices) as invoices"
  for (const [name, sql] of Object.entries({
    'سندٌ وحده': `insert into customer_payments (business_id, customer_id, number, amount, method, occurred_at, created_at, updated_at) values (1, ${binned}, 'C8-PURGE', 5, 'نقدي', '2026-12-01', now(), now())`,
    'رابطُ دفعٍ وحده': `insert into customer_payment_links (business_id, customer_id, reference, amount, currency, status, is_live, created_at, updated_at) values (1, ${binned}, 'pay-c8-purge', 5, 'OMR', 'pending', true, now(), now())`,
    'فاتورةٌ وحدها': `update customer_invoices set customer_id = ${binned} where id = (select max(i.id) from customer_invoices i where i.business_id = 1 and not exists (select 1 from customer_payment_allocations a where a.customer_invoice_id = i.id) and not exists (select 1 from customer_payment_links l where l.customer_invoice_id = i.id))`,
  })) custom(`محو من له ${name}`, 'admin_a', del(of('محذوف', '/purge')), { before: sql, expect: 303, probe: held })
  custom('محو بلا الإعدادات', 'c8_cust', del(of('محذوف', '/purge')))
  custom('محو غير محذوف', 'admin_a', del(of('كامل', '/purge')))
  custom('محو محذوف الجار', 'admin_a', del(of('جارمحذوف', '/purge')))
  // قراءةٌ تكتب: روابطُ دفعٍ انقضت تُنهى، ورابطُ بوّابةٍ تبدّل هاتفُ صاحبه يُغلق هو وأجهزتُه
  for (const who of ['admin_a', 'c8_cust']) custom(`قراءة ملفّه تُنهي روابطه المنقضية ${who}`, who, get(of('كامل')))
  for (const k of ['جديد', 'داخل', 'موقوف', 'بدّل هاتفه', 'بلا هاتف', 'مرفوع']) custom(`قراءة بوّابته ${k}`, 'c8_manage', get(`${U}/${id[`r_${k}`]}`))
  custom('قراءة بوّابته لمن يشارك وحده', 'c8_share', get(`${U}/${id['r_بدّل هاتفه']}`))
  custom('قراءة بوّابته لمن ليس له', 'c8_noportal', get(`${U}/${id['r_بدّل هاتفه']}`))
  // ───── بوّابةُ العملاء من جهة المتجر ─────
  const G = (k) => `${U}/${id[`r_${k}`]}/portal`, gate = (name, as, steps, more) => add(`portal/${name}`, as, steps, { probe: "select regexp_replace(key, '.*cache-', '') as k, value from cache where key like '%ribbon-portal-stop%' and key not like '%:timer' order by key", ...more })
  for (const k of ['جديد', 'داخل', 'موقوف', 'بدّل هاتفه', 'بلا هاتف', 'مرفوع']) { gate(`إيقاف ${k}`, 'admin_e', del(G(k))); gate(`سماح ${k}`, 'c8_manage', post(G(k))) }
  gate('إيقافٌ ثمّ سماحٌ ثمّ إيقاف', 'admin_e', [del(G('داخل')), post(G('داخل')), del(G('داخل'))])
  gate('إيقاف لمن يشارك وحده', 'c8_share', del(G('داخل'))); gate('إيقاف لمن ليس له', 'c8_noportal', del(G('داخل'))); gate('إيقاف في متجرٍ بلا بوّابة', 'admin_a', del(`${U}/${id['u_كامل']}/portal`)); gate('إيقاف عميل الجار', 'admin_e', del(`${U}/${id['u_كامل']}/portal`))
  for (const [who, n] of [['لغيره', 2], ['لمن بعده', 7]]) gate(`بوّابةٌ عنوانُها ${who}`, 'admin_e', del(G('داخل')), { before: `update businesses set site_slug = 'ribbon' where id = ${n}` })
  gate('فوق الثلاثين في الدقيقة', 'admin_e', Array.from({ length: 32 }, () => post(G('جديد'))))
  for (const who of ['admin_e', 'c8_share', 'c8_noportal', 'admin_a']) gate(`الملصق ${who}`, who, { ...get(`${U}/portal/poster`), xhr: false })
  gate('الملصق بشعارٍ واسم', 'admin_e', { ...get(`${U}/portal/poster`), xhr: false }, { before: ["update businesses set logo = 'products/c8-logo.png' where id = 5", "insert into settings (business_id, key, value) values (5, 'invoice_display_name', ' ريبون <و> \"أخرى\" ')"] })
  gate('الملصق بشعارٍ خارجيّ', 'admin_e', { ...get(`${U}/portal/poster`), xhr: false }, { before: "update businesses set logo = 'https://x.test/l.png?a=1&b=2' where id = 5" }); gate('الملصق بشعارٍ مفقود', 'admin_e', { ...get(`${U}/portal/poster`), xhr: false }, { before: "update businesses set logo = 'logos/none.png' where id = 5" })
  // ───── أفعالُ صفحة الطلب ─────
  const D = (k, rest) => `/admin/orders/${id[`n_${k}`]}/${rest}`, order = (name, as, steps, more) => add(`order/${name}`, as, steps, more)
  for (const k of ['ready', 'recipient', 'nophone', 'gift', 'giftnophone', 'gonecustomer']) order(`إرسال ${k}`, 'admin_a', post(D(k, 'send')))
  order('إرسال إنجليزيّة', 'admin_a', post(D('ready', 'send')), { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" })
  for (const k of ['held', 'neighbour']) order(`إرسال ${k}`, 'admin_a', post(D(k, 'send')))
  order('إرسال من فرعٍ آخر', 'c8_branch', post(D('b2', 'send'))); order('إرسال من الفرع نفسه', 'c8_branch', post(D('ready', 'send')))
  order('إرسال بقسم الطلبات', 'c8_orders', post(D('ready', 'send'))); order('إرسال بلا القسم', 'c8_cust', post(D('ready', 'send')))
  for (const k of ['gift', 'giftknown', 'giftnophone', 'ready', 'notgift', 'giftnomode']) order(`مستلِم الهديّة ${k}`, 'admin_a', post(D(k, 'contact-recipient')))
  for (const k of ['new', 'delivered', 'picked', 'done', 'nobranch', 'nophone']) order(`تقييم Google ${k}`, 'admin_a', post(D(k, 'review-request')))
  order('تقييم Google لفرعٍ فُكّ ربطه', 'admin_a', post(D('b2done', 'review-request')))
  order('تقييم Google برابطٍ محفوظ', 'admin_a', post(D('done', 'review-request')), { before: "update branch_google_places set place_id = 'https://x.test/?placeid=ChIJ-c8-0123456789abcdef&b=1' where place_id like 'ChIJ-c8%'" })
  for (const k of ['ready', 'delivered', 'token', 'written', 'halfwritten', 'allwritten', 'foreignitem', 'nophone']) order(`رأي الزبون ${k}`, 'admin_a', post(D(k, 'review-invite')))
  order('رأي الزبون مرّتين بالرمز نفسه', 'admin_a', [post(D('delivered', 'review-invite')), post(D('delivered', 'review-invite'))])
  for (const k of ['new', 'confirmed', 'ready', 'out', 'delivered', 'cancelled', 'recipient', 'noticed']) order(`إبلاغ الحالة ${k}`, 'admin_a', post(D(k, 'status-notice')))
  order('إبلاغ التسليم مفتوحًا', 'admin_a', post(D('delivered', 'status-notice')), { before: "insert into settings (business_id, key, value) values (1, 'wa_on_delivered', '1')" })
  order('إبلاغ بلا هاتف', 'admin_a', post(D('giftready', 'status-notice')))
  const details = (name, k, body, more) => order(`تفاصيل ${name}`, 'admin_a', putTo(D(k, 'details'), body), more)
  const whole = { fulfillment_type: 'delivery', recipient_name: 'سعاد', recipient_phone: '+968 9999-8888', scheduled_for: '2027-02-01T14:30', occasion_type: 'love', card_message: 'كلّ عام', sender_name: 'أحمد', hide_sender: true, delivery_address: 'العذيبة', delivery_notes: 'اتّصل', internal_notes: 'داخليّ' }
  details('كاملة', 'new', whole); details('كاملة إنجليزيّة', 'new', whole, { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" })
  details('الموعدُ نفسه يُبقي الوقت المختار', 'delivery', { scheduled_for: '2027-01-02 09:30:00', internal_notes: 'x' })
  details('الموعدُ نفسه بصيغةٍ أخرى', 'delivery', { scheduled_for: '2027-01-02T09:30' })
  details('موعدٌ آخر', 'delivery', { scheduled_for: '2027-01-03' })
  details('محو الموعد', 'delivery', { scheduled_for: null }); details('محو العنوان', 'delivery', { delivery_address: ' ' }); details('محو المستلِم', 'delivery', { recipient_name: '', recipient_phone: '' })
  details('إلى الاستلام', 'delivery', { fulfillment_type: 'pickup' }); details('توصيلٌ بلا بيانات', 'new', { fulfillment_type: 'delivery' })
  details('هديّةٌ بلا عنوان', 'gift', { card_message: 'مبارك' }); details('هديّةٌ معلومة العنوان يُمحى', 'giftknown', { delivery_address: '', scheduled_for: '2027-01-01', recipient_name: 'س' })
  details('مناسبةٌ مضافة', 'new', { occasion_type: 'يوم "المعلم"' }); details('مناسبةٌ مجهولة', 'new', { occasion_type: 'zzz' })
  details('هاتفٌ مرفوض', 'new', { recipient_phone: 'abc', scheduled_for: 'لا موعد' }); details('إخفاء المرسل', 'delivery', { hide_sender: '0', sender_name: ' ' })
  details('بلا شيء', 'delivery', {}); details('بلا تبديل', 'delivery', { recipient_name: 'علي', occasion_type: 'birthday' })
  details('للجار', 'neighbour', whole); details('معلَّق', 'held', whole)
  // ───── لوحةُ التجهيز ─────
  const Q = (k, rest) => `/admin/preparation/${id[`n_p-${k}`]}/${rest}`, V = (k, rest) => `/admin/preparation/customer-invoices/${id[`t_${k}`] ?? GONE}/${rest}`, prep = (name, as, steps, more) => add(`prep/${name}`, as, steps, more)
  const tick = (key, checked = true) => ({ key, checked })
  prep('فحص التغليف', 'admin_a', post(Q('today', 'check'), tick('task:instructions'))); prep('فحص التعليمات', 'c8_prep', post(Q('late', 'check'), tick('task:instructions', '1'))); prep('فحص التغليف من جديد', 'admin_a', post(Q('soon', 'check'), tick('task:packaging')))
  prep('فحص ما فُحص', 'admin_a', post(Q('late', 'check'), tick('task:packaging'))); prep('رفع الفحص', 'admin_a', post(Q('late', 'check'), tick('task:packaging', false))); prep('رفع ما لم يُفحص', 'admin_a', post(Q('soon', 'check'), tick('task:packaging', 0)))
  prep('فحص بند', 'admin_a', post(Q('today', 'check'), tick(`item:${id.x_other}`))); prep('فحص بند غيره', 'admin_a', post(Q('late', 'check'), tick(`item:${id.x_other}`))); prep('فحص إضافة', 'admin_a', post(Q('late', 'check'), tick(`addon:${id.x_addon}`))); prep('فحص إضافة غيره', 'admin_a', post(Q('late', 'check'), tick(`addon:${id.x_otheraddon}`)))
  prep('فحص مفتاحٍ مجهول', 'admin_a', post(Q('late', 'check'), tick('x'))); prep('فحص مرفوض', 'admin_a', post(Q('late', 'check'), { key: '' }))
  for (const k of ['neighbour', 'held', 'noprep', 'closed']) { prep(`فحص ${k}`, 'admin_a', post(Q(k, 'check'), tick('task:packaging'))); prep(`خطّ ${k}`, 'admin_a', get(Q(k, 'timeline'))) }
  prep('فحص من فرعٍ آخر', 'c8_prepb1', post(Q('tomorrow', 'check'), tick('task:packaging'))); prep('فحص من فرعه', 'c8_prepb1', post(Q('today', 'check'), tick('task:instructions'))); prep('فحص لمن زال فرعه', 'c8_prepgone', post(Q('today', 'check'), tick('task:instructions'))); prep('فحص بلا القسم', 'c8_cust', post(Q('today', 'check'), tick('task:instructions')))
  prep('فحص بنقرتين معًا', 'admin_a', { parallel: ['admin_a', 'c8_prep'].map((as) => ({ ...post(Q('soon', 'check'), tick('task:instructions')), as })) }, { anyOrder: true, ignore: ['user_name'] })
  prep('خطّ الطلب', 'c8_prep', get(Q('late', 'timeline'))); prep('خطّ المهمّة', 'c8_prep', get(V('confirmed', 'timeline'))); prep('خطّ مهمّة الجار', 'admin_a', get(V('neighbour', 'timeline')))
  for (const k of ['confirmed', 'pickup', 'out', 'late']) for (const to of ['قيد التجهيز', 'جاهز', 'خرج للتوصيل', 'تم التسليم', 'تم الاستلام', 'ملغي', 'مكتمل', 'جديد']) prep(`نقل المهمّة ${k} إلى ${to}`, 'admin_a', post(V(k, 'move'), { status: to }))
  for (const k of ['delivered', 'waiting', 'neighbour', 'missing']) prep(`نقل المهمّة ${k === 'neighbour' ? 'للجار' : k}`, 'admin_a', post(V(k, 'move'), { status: 'جاهز' }))
  prep('نقل المهمّة إنجليزيّة', 'admin_a', post(V('confirmed', 'move'), { status: 'جاهز' }), { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" }); prep('نقل المهمّة بحالٍ مجهولة', 'admin_a', post(V('confirmed', 'move'), { status: 'x' }))
  prep('نقل المهمّة من فرعٍ آخر', 'c8_prepb1', post(V('out', 'move'), { status: 'تم التسليم' })); prep('نقل المهمّة من فرعه', 'c8_prepb1', post(V('confirmed', 'move'), { status: 'جاهز' }))
  prep('نقل المهمّة والميزةُ مطفأة', 'admin_a', post(V('confirmed', 'move'), { status: 'جاهز' }), { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' }); prep('المهمّة والميزةُ مطفأة', 'admin_a', post(V('requested', 'requeue')), { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' })
  prep('نقل المهمّة مرّتين معًا', 'admin_a', { parallel: ['admin_a', 'c8_prep'].map((as) => ({ ...post(V('confirmed', 'move'), { status: 'قيد التجهيز' }), as })) }, { anyOrder: true, ignore: ['user_name'] })
  // مهمّةٌ لم تُفعَّل بعد: لا بابَ لها
  prep('المنتظرة ورقتُها', 'admin_a', [post(V('waiting', 'requeue')), post(V('waiting', 'print-confirm')), { path: V('waiting', 'timeline'), method: 'GET' }])
  for (const k of ['pending', 'pendinglate', 'claimed', 'claimedlate', 'requested', 'printed', 'twice', 'failedgone', 'confirmed', 'delivered', 'neighbour']) { prep(`إعادة ورقة ${k === 'neighbour' ? 'الجار' : k}`, 'admin_a', post(V(k, 'requeue'))); prep(`تأكيد ورقة ${k === 'neighbour' ? 'الجار' : k}`, 'c8_prep', post(V(k, 'print-confirm'))) }
  prep('إعادة ورقةٍ زال صندوقُها', 'admin_a', post(V('requested', 'requeue')), { before: "update pos_devices set status = 'ملغى' where name = 'صاحبُها'" }); prep('إعادة ورقةٍ بلا صندوق', 'admin_a', post(V('requested', 'requeue')), { before: "update pos_devices set status = 'ملغى' where business_id = 1" })
  // ───── بياناتُ تسليم المهمّة ─────
  const slip = { fulfillment_type: 'delivery', branch_id: id.b1, scheduled_for: '2027-01-09T16:00', recipient_name: 'منى', recipient_phone: '+968 91112222', delivery_address: 'المعبيلة', delivery_notes: 'الباب الخلفيّ', internal_notes: 'ثلج', is_gift: true, occasion_type: 'love', card_message: 'مبارك', sender_name: 'سعود الحارثي', hide_sender: false }
  const edit = (name, k, over = {}, as = 'admin_a', more = {}) => add(`slip/${name}`, as, post(V(k, 'details'), { preparation: { ...slip, ...over } }), more)
  edit('كاملة', 'confirmed'); edit('إنجليزيّة', 'confirmed', {}, 'admin_a', { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" })
  add('slip/مرّتين لا يتغيّر شيء', 'admin_a', [1, 2].map(() => post(V('confirmed', 'details'), { preparation: slip })))
  edit('إلى الاستلام يمحو العنوان', 'confirmed', { fulfillment_type: 'pickup' }); edit('نوعٌ لا يصلح لحالها', 'out', { fulfillment_type: 'pickup', branch_id: id.b2 }); edit('مناسبةٌ أخرى بنصّها', 'confirmed', { occasion_type: 'other', occasion_text: 'لقاء' }); edit('نصٌّ لمناسبةٍ معروفة يُترك', 'confirmed', { occasion_text: 'لقاء' }); edit('مناسبةٌ مضافة', 'confirmed', { occasion_type: 'عيد' })
  edit('البطاقة تكشف المرسل', 'confirmed', { hide_sender: true, card_message: 'من سعود مع الحبّ' }); edit('البطاقة تكشفه وأُكّدت', 'confirmed', { hide_sender: true, card_message: 'من سعود مع الحبّ', card_identity_confirmed: true }); edit('البطاقة لا تكشفه', 'confirmed', { hide_sender: true }); edit('اسمُ المستلِم يشبهه', 'confirmed', { hide_sender: true, card_message: 'إلى سعود', recipient_name: 'سعود' })
  edit('مرفوضة', 'confirmed', { recipient_phone: 'x', scheduled_for: 'لا', occasion_type: 'zz', fulfillment_type: 'z' }); add('slip/فارغة', 'admin_a', post(V('confirmed', 'details'), {})); add('slip/نصٌّ مكان القائمة', 'admin_a', post(V('confirmed', 'details'), { preparation: 'x' })); edit('توصيلٌ بلا عنوان', 'confirmed', { delivery_address: '' })
  edit('فرعُ الجار', 'confirmed', { branch_id: id.bother }); edit('فرعٌ محذوف', 'confirmed', { branch_id: id.bdead }); edit('بلا فرعٍ قبلُ', 'late'); edit('مُسلَّمة', 'delivered'); edit('لم تظهر', 'waiting'); edit('للجار', 'neighbour')
  for (const k of ['pending', 'pendinglate', 'claimed', 'claimedlate', 'requested', 'printed', 'twice', 'failedgone']) { edit(`وورقتُها ${k}`, k); edit(`إلى فرعٍ آخر وورقتُها ${k}`, k, { branch_id: id.b2 }) }
  edit('إلى فرعٍ بلا صندوق', 'pending', { branch_id: id.b3 }); edit('بصلاحيّتها في فرعه', 'confirmed', {}, 'c8_prepb1'); edit('إلى فرعٍ ليس له', 'confirmed', { branch_id: id.b2 }, 'c8_prepb1'); edit('من فرعٍ ليس له', 'out', {}, 'c8_prepb1'); edit('بلا صلاحيّتها', 'confirmed', {}, 'c8_prep')
  edit('والميزةُ مطفأة', 'confirmed', {}, 'admin_a', { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' }); edit('والفاتورةُ ملغاة', 'confirmed', {}, 'admin_a', { before: `update customer_invoices set status = 'ملغاة' where id = (select customer_invoice_id from customer_invoice_preparations where id = ${id.t_confirmed ?? 0})` }); edit('والفاتورةُ تغطّي طلبًا', 'confirmed', {}, 'admin_a', { before: `insert into customer_invoice_orders (customer_invoice_id, order_id) select customer_invoice_id, ${id.d_new ?? 0} from customer_invoice_preparations where id = ${id.t_confirmed ?? 0}` })
  const SAME = "update customer_invoice_preparations set fulfillment_type = 'delivery', branch_id = BR, scheduled_for = '2027-01-09 16:00:30', recipient_name = 'منى', recipient_phone = '+968 91112222', delivery_address = 'المعبيلة', delivery_notes = 'الباب الخلفيّ', internal_notes = 'ثلج', is_gift = true, occasion_type = 'love', occasion_text = null, card_message = 'مبارك', sender_name = 'سعود الحارثي', hide_sender = false where id = ID".replace('BR', id.b1).replace('ID', id.t_confirmed ?? 0)
  edit('كما هي إلّا الثواني', 'confirmed', {}, 'admin_a', { before: SAME }); edit('المرسلُ ظاهرٌ والبطاقةُ تسمّيه', 'confirmed', { card_message: 'من سعود مع الحبّ' }); edit('وفرعُها حُذف', 'confirmed', { branch_id: id.b2 }, 'admin_a', { before: `update branches set deleted_at = now() where id = ${id.b1 ?? 0}` })
  // ───── ملفُّ البطاقة ─────
  const card = (name, as, path, more) => add(`file/${name}`, as, { ...get(path), file: true }, more)
  for (const k of ['pdf', 'png', 'missing', 'nodate', 'closed', 'neighbour']) { card(`الطلب ${k}`, 'admin_a', `/admin/orders/${id[`p_${k}`]}/gift-card`); card(`اللوحة ${k}`, 'c8_prep', `/admin/preparation/${id[`p_${k}`]}/gift-card`) }
  add('file/الطلب بطلب Inertia', 'admin_a', { ...get(`/admin/orders/${id.p_pdf}/gift-card`), from: '/admin/orders' }); card('اللوحة من فرعٍ آخر', 'c8_prepb1', `/admin/preparation/${id.p_png}/gift-card`); card('الطلب بلا القسم', 'c8_prep', `/admin/orders/${id.p_pdf}/gift-card`); card('اللوحة بلا القسم', 'c8_orders', `/admin/preparation/${id.p_pdf}/gift-card`); card('اللوحة لطلبٍ لا يُجهَّز', 'admin_a', `/admin/preparation/${id.p_plaincard}/gift-card`); card('الطلب الذي لا يُجهَّز', 'admin_a', `/admin/orders/${id.p_plaincard}/gift-card`)
  for (const f of ['c8-page.pdf', 'c8-draw.png', 'c8-phone.heic', 'c8-empty.pdf', 'c8-noext']) card(`محتوى ${f}`, 'admin_a', `/admin/orders/${id.p_png}/gift-card`, { before: `update orders set card_file = 'gift-cards/${f}', card_file_name = null where id = ${id.p_png ?? 0}` })
  for (const [k, v] of Object.entries({ 'بمسافةٍ واقتباس': 'my "card" 50%.pdf', 'صفر': '0', 'بشرطة': 'a/b.pdf' })) card(`اسمُه ${k}`, 'admin_a', `/admin/orders/${id.p_png}/gift-card`, { before: `update orders set card_file_name = '${v}' where id = ${id.p_png ?? 0}` })
  // ───── نقلُ الطلب بين أحواله وإلغاؤه ─────
  const STATES = ['جديد', 'مؤكّد', 'قيد التجهيز', 'جاهز', 'خرج للتوصيل', 'تم التسليم', 'تم الاستلام', 'تعذّر التوصيل', 'مكتمل', 'ملغي'], EN = { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" }
  const num = (k) => id[`n_${k}`] ?? id[`n_p-${k}`], to = (k, status, more) => ({ ...post(`/admin/orders/${num(k)}/status`, { status, ...more }), from: '/admin/orders' }), gone = (k, body) => ({ path: `/admin/orders/${num(k)}`, method: 'DELETE', body, from: '/admin/orders' })
  // صفٌّ واحد لكلّ مفتاح: القراءةُ ‎limit 1‎ بلا ترتيب، فصفّان بالمفتاح نفسه لا جوابَ معلومًا لهما
  const set = (key, value, bid = 1) => `with old as (delete from settings where business_id is not distinct from ${bid} and key = '${key}') insert into settings (business_id, key, value) values (${bid}, '${key}', '${value}')`
  for (const k of ['new', 'confirmed', 'prep', 'ready', 'out', 'delivered', 'picked', 'done', 'cancelled', 'p-later']) for (const s of STATES) add(`status/${k} إلى ${s}`, 'admin_a', to(k, s))
  const st = (name, as, steps, more) => add(`status/${name}`, as, steps, more)
  st('إنجليزيّة', 'admin_a', to('new', 'مؤكّد'), EN); st('إنجليزيّةٌ مرفوضة', 'admin_a', to('new', 'مكتمل'), EN); st('حالٌ مجهولة', 'admin_a', to('new', 'x')); st('بلا حال', 'admin_a', to('new')); st('للجار', 'admin_a', to('neighbour', 'مؤكّد')); st('معلَّق', 'admin_a', to('held', 'مؤكّد')); st('من فرعٍ مختار', 'c8_branch', to('b2', 'مكتمل')); st('إجاباتٌ فاسدة', 'admin_a', to('new', 'ملغي', { pieces: 'x', lines: [{ sellable: -1 }] })); st('إجاباتٌ لا قطعَ لها', 'admin_a', to('new', 'ملغي', { pieces: { 7: { returned: 1 } }, lines: { 8: { sellable: '1' } } }))
  st('إلغاءٌ بلا صلاحيّته', 'cashier_a', to('new', 'ملغي')); st('نقلٌ بلا صلاحيّة الإلغاء', 'cashier_a', to('new', 'مؤكّد')); st('مرّتين', 'admin_a', [to('new', 'مؤكّد'), to('new', 'مؤكّد'), to('new', 'جاهز'), to('new', 'خرج للتوصيل')]); st('مؤكَّدٌ من قبل', 'admin_a', to('new', 'قيد التجهيز'), { before: "update orders set confirmed_at = '2026-01-01 00:00:00', confirmed_by_name = 'سابق', left_shop_at = '2026-01-02 00:00:00' where client_uuid = 'c8-new'" }); st('خرج من قبل', 'admin_a', to('ready', 'تم الاستلام'), { before: "update orders set left_shop_at = '2026-01-02 00:00:00' where client_uuid = 'c8-ready'" })
  st('طلبُ الموقع يُطبع', 'admin_a', to('new', 'مؤكّد'), { before: "update orders set channel = 'website' where client_uuid = 'c8-new'" }); st('طلبُ الموقع إلى التجهيز', 'admin_a', to('new', 'قيد التجهيز'), { before: "update orders set channel = 'website' where client_uuid = 'c8-new'" })
  const WA = [set('whatsapp_enabled', '1', null), 'update businesses set whatsapp_enabled = true']
  st('واتسابُه مفعَّل', 'admin_a', to('new', 'مؤكّد'), { before: WA }); st('واتسابُه مفعَّل وإشعارُه مطفأ', 'admin_a', to('new', 'مؤكّد'), { before: [...WA, set('wa_on_order', '0')] }); st('واتسابُه مفعَّل ولا إشعارَ للحال', 'admin_a', to('new', 'قيد التجهيز'), { before: WA }); st('واتسابُه مفعَّل والتسليمُ مطفأ', 'admin_a', to('out', 'تم التسليم'), { before: WA }); st('واتسابُ المتجر وحده', 'admin_a', to('new', 'مؤكّد'), { before: WA[1] }); st('واتسابُه مفعَّل ويُلغى', 'admin_a', to('new', 'ملغي'), { before: WA })
  st('واتسابُ المنصّة وحدها', 'admin_a', to('new', 'مؤكّد'), { before: [WA[0], 'update businesses set whatsapp_enabled = false'] }); st('طلبُ الموقع من التجهيز', 'admin_a', to('prep', 'مؤكّد'), { before: "update orders set channel = 'website' where client_uuid = 'c8-prep'" })
  // RIBBON: «قيد التجهيز» بعد «جديد» إشعارُ تأكيد، و«تم التسليم» بلا إشعارٍ ولو أُضيء
  const RIBBON = ['update businesses set whatsapp_enabled = true', WA[0], set('wa_on_delivered', '1', 5)]
  st('متجرُ RIBBON إلى التجهيز', 'admin_e', to('m7', 'قيد التجهيز'), { before: [...RIBBON, "update orders set status = 'جديد' where client_uuid = 'c8-m7'"] }); st('متجرُ RIBBON إلى التسليم', 'admin_e', to('m7', 'تم التسليم'), { before: [...RIBBON, "update orders set status = 'خرج للتوصيل' where client_uuid = 'c8-m7'"] })
  st('من التجهيز إلى التأكيد ولم يُؤكَّد', 'admin_a', to('prep', 'مؤكّد'), { before: "update orders set confirmed_at = null where client_uuid = 'c8-prep'" }); st('إلغاءٌ ممّن يدخل الطلبات بلا صلاحيّته', 'c8_orders', [to('new', 'ملغي'), to('new', 'مؤكّد')])
  const rid = (name, as, steps, more) => add(`cancel/${name}`, as, steps, more)
  for (const k of ['s-box', 's-rich', 's-twotoy', 's-toy', 's-fixed', 's-after', 's-back', 's-gone', 'credit', 'creditwalk', 'creditb2', 'late', 'nodate', 'soon', 'gonecustomer', 'nophone', 'done', 'cancelled']) { rid(`حذفُ ${k}`, 'admin_a', gone(k)); if (!['s-box', 's-toy', 's-twotoy', 's-after', 's-back', 's-gone', 'done'].includes(k)) rid(`إلغاءُ ${k}`, 'admin_a', to(k, 'ملغي')) }
  rid('حذفٌ من فرعٍ آخر', 'admin_a', gone('s-boxb2')); rid('حذفٌ بالإنجليزيّة', 'admin_a', gone('s-rich'), EN); rid('إلغاءٌ بالإنجليزيّة', 'admin_a', to('credit', 'ملغي'), EN); rid('حذفٌ ممّن لا يملك', 'manager_a', gone('s-box')); rid('حذفُ الجار', 'admin_a', gone('neighbour')); rid('حذفُ المعلَّق', 'admin_a', gone('held')); rid('حذفٌ بإجابةٍ فاسدة', 'admin_a', gone('s-box', { pieces: 'x' })); rid('حذفٌ بإجاباتٍ لا قطعَ لها', 'admin_a', gone('s-box', { pieces: { 7: { returned: 1 } }, lines: { 8: { sellable: '1' } } })); rid('حذفٌ مرّتين', 'admin_a', [gone('s-box'), gone('s-box')]); rid('حذفان معًا', 'admin_a', { parallel: [gone('s-rich'), gone('s-rich')] }, { anyOrder: true })
  rid('بنقاطٍ مكتسبة', 'admin_e', gone('m7')); rid('بنقاطٍ مستبدَلة', 'admin_e', gone('m9')); rid('بنقاطٍ أكثر من رصيده', 'admin_e', gone('m9'), { before: "update customers set points = 3 where id = (select customer_id from orders where client_uuid = 'c8-m9')" }); rid('بفاتورةٍ تحمله', 'admin_e', gone('mcredit')); rid('والعميلُ محذوف', 'admin_e', gone('m9'), { before: "update customers set deleted_at = now() where id = (select customer_id from orders where client_uuid = 'c8-m9')" })
  rid('والصنفُ محذوف', 'admin_a', gone('s-rich'), { before: "update products set deleted_at = now() where business_id = 1 and name in ('C8 علبة', 'C8 باقةٌ بوصفة')" }); rid('والصنفُ لم يعد يُعدّ', 'admin_a', gone('s-rich'), { before: "update products set tracks_stock = false where business_id = 1 and name = 'C8 ساق'" }); rid('والإضافةُ تبدّل مخزونُها', 'admin_a', [gone('s-toy'), gone('s-rich')], { before: ["update addons set inventory_quantity = null where name = 'C8 دبدوب'", "update order_item_addons set inventory_product_id = null, inventory_quantity = null where order_item_id in (select id from order_items where order_id = (select id from orders where client_uuid = 'c8-s-rich'))"] }); rid('والوصفةُ زالت', 'admin_a', gone('s-rich'), { before: "delete from recipe_items where product_id = (select id from products where business_id = 1 and name = 'C8 باقةٌ بوصفة')" }); rid('بلا رفوف', 'admin_a', gone('s-box'), { before: 'delete from branch_stocks where business_id = 1' }); rid('بلا فرع', 'admin_a', gone('s-box'), { before: ["update orders set branch_id = null where client_uuid = 'c8-s-box'", 'delete from branch_stocks where business_id = 1'] })
  rid('والكوبونُ حُذف', 'admin_a', gone('s-box'), { before: "delete from coupons where code = 'C8CUT'" }); rid('والكوبونُ صفر', 'admin_a', gone('s-box'), { before: "update coupons set used_count = 0 where code = 'C8CUT'" })
  for (const [name, key] of [['والدفاترُ مقفلة', 'books_closed_through'], ['والإقرارُ مقدَّم', 'vat_filed_through']]) { rid(`${name} حتّى اليوم`, 'admin_a', [gone('s-box'), to('s-rich', 'ملغي')], { before: set(key, '2099-01-01') }); rid(`${name} حتّى أمسِ بعيد`, 'admin_a', gone('s-box'), { before: set(key, '2020-01-01') }) }
  rid('ملغى والإقرارُ مقدَّم', 'admin_a', [gone('cancelled'), to('cancelled', 'ملغي')], { before: set('vat_filed_through', '2099-01-01') }); rid('قيدُه عُكس من قبل', 'admin_a', gone('s-box'), { before: "update journal_entries set reversed_at = now() where sourceable_type = 'App\\Models\\Order' and sourceable_id = (select id from orders where client_uuid = 'c8-s-box')" })
  add('cancel/بكاشيرٍ زال', 'admin_a', gone('s-box'), { session: { pos_cashier_id: 999999 } }); rid('حذفٌ من فرعٍ مختار', 'c8_branch', gone('s-boxb2')); rid('بفاتورةٍ لا تتّسع', 'admin_a', [gone('credit'), to('credit', 'ملغي')], { before: "update customer_invoices set total = 0.1, tax_total = 0 where id in (select customer_invoice_id from customer_invoice_orders where order_id = (select id from orders where client_uuid = 'c8-p-credit'))" })
  rid('والهالكُ نصفُ المكوّن', 'admin_a', gone('s-rich'), { before: "update recipe_items set wastage_percent = 50 where product_id in (select id from products where business_id = 1 and name like 'C8 %')" }); rid('وحركةٌ محذوفة', 'admin_a', gone('s-after'), { before: "update transactions set deleted_at = '2026-01-01 00:00:00' where kind = 'order_balance' and order_id = (select id from orders where client_uuid = 'c8-s-after')" }); rid('والإضافةُ تبدّل كمّيّتُها', 'admin_a', gone('s-rich'), { before: "update order_item_addons set inventory_product_id = null, inventory_quantity = 7 where order_item_id in (select id from order_items where order_id = (select id from orders where client_uuid = 'c8-s-rich'))" })
  rid('وفيه قطعةُ بوتيك', 'admin_a', gone('s-box'), { before: "update order_items set boutique_policy = '{}' where order_id = (select id from orders where client_uuid = 'c8-s-box')" })
  for (const k of ['new', 'out', 'delivered', 'cancelled', 's-rich', 'credit', 'neighbour', 'held']) add(`question/${k}`, 'admin_a', get(`/admin/orders/${num(k)}/cancel-question`)); for (const k of ['late', 'tomorrow', 'closed', 'cancelled', 'neighbour', 'held']) add(`question/اللوحة ${k}`, 'admin_a', get(Q(k, 'cancel-question')))
  add('question/خرج ثمّ أُلغي', 'admin_a', get(`/admin/orders/${num('cancelled')}/cancel-question`), { before: "update orders set left_shop_at = now() where client_uuid = 'c8-cancelled'" }); add('question/خرج ثمّ عاد', 'admin_a', get(`/admin/orders/${num('new')}/cancel-question`), { before: "update orders set left_shop_at = now() where client_uuid = 'c8-new'" }); add('question/بلا صلاحيّته', 'c8_orders', get(`/admin/orders/${num('new')}/cancel-question`)); add('question/اللوحة بلا صلاحيّته', 'c8_prep', get(Q('late', 'cancel-question'))); add('question/من فرعٍ مختار', 'c8_branch', get(`/admin/orders/${num('b2')}/cancel-question`)); add('question/ما لا يُجهَّز', 'admin_a', get(`/admin/preparation/${num('s-box')}/cancel-question`))
  money(id, add, { set, EN }); boutique(id, add, { set, EN }); notices(id, add, { set, V }); journeys(id, add, { set, V }); if (process.env.C8_POLICIES) policies(id, add, { set })
  // ───── تصحيحُ الفاتورة من صفحة الطلب ─────
  // التصحيحُ في يوم البيع وحده: يومُ البيع يُجعل يومَ التشغيل، فلا يرفض النظامان معًا بعد منتصف الليل
  const WHY = 'سببٌ واضح', TODAY = "update orders set ordered_at = date_trunc('day', now() at time zone 'Asia/Muscat') + interval '5 seconds' where client_uuid like 'c8-%'", ed = (name, steps, { before = [], as = 'admin_a', ...more } = {}) => add(`edit/${name}`, as, steps, { before: [TODAY, before].flat(), ...more })
  const lineOf = (k, n) => (id[`i_${k}`] ?? id[`i_p-${k}`])?.[n], O = (k, rest, method, body) => ({ path: `/admin/orders/${num(k)}/${rest}`, method, body: { reason: WHY, ...body }, from: '/admin/orders' })
  const qty = (k, n, quantity, b) => O(k, `items/${lineOf(k, n)}`, 'PUT', { quantity, ...b }), xtra = (k, i, n, quantity, b) => O(k, `items/${lineOf(k, i)}/addons/${id[`x_${k}`]?.[n]}`, 'PUT', { quantity, ...b })
  const line = (k, g, n, b) => O(k, 'items', 'POST', { product_id: id[`g_${g}`], qty: n, ...b }), swap = (k, i, g, n, b) => O(k, `items/${lineOf(k, i)}/replace`, 'POST', { product_id: id[`g_${g}`], qty: n, ...b }), note = (k, i, text, b) => O(k, `items/${lineOf(k, i)}/note`, 'PUT', { note: text, ...b }), pay = (k, m, b) => O(k, 'payment', 'PUT', { payment_method: m, ...b }), rest = (k, m, b) => O(k, 'balance', 'POST', { payment_method: m, ...b })
  const DUE = { settle: 'due' }, GOT = { settle: 'collected', payment_method: 'نقدي' }, BACK = { settle: 'refunded', payment_method: 'نقدي' }, OFF = 'update businesses set order_notes_and_edits_enabled = false where id = 1'
  ed('كمّيّةٌ تزيد وتبقى عليه', qty('s-gone', 0, 3, DUE)); ed('كمّيّةٌ تزيد وتُحصَّل', qty('s-gone', 0, 3, GOT)); ed('كمّيّةٌ تزيد بلا تسوية', qty('s-gone', 0, 3)); ed('كمّيّةٌ تنقص وتُردّ', qty('s-box', 0, 1, BACK)); ed('كمّيّةٌ تنقص بلا ردّ', qty('s-box', 0, 1)); ed('بندٌ يُحذف', qty('s-gone', 0, 0, BACK)); ed('آخرُ بندٍ لا يُحذف', qty('s-box', 0, 0, BACK)); ed('الكمّيّةُ نفسُها', qty('s-box', 0, 3)); ed('أكثرُ من المخزون', qty('s-box', 0, 5000, DUE)); ed('أكثرُ من المخزون ويُسمح بالسالب', qty('s-box', 0, 5000, DUE), { before: set('allow_negative_stock', '1') })
  ed('كمّيّةُ وصفةٍ تزيد', qty('s-rich', 0, 5, DUE)); ed('كمّيّةُ مقاسٍ تنقص', qty('s-rich', 1, 1, BACK)); ed('بندٌ بإضافاته يُحذف', qty('s-rich', 0, 0, BACK)); ed('إضافةٌ وحدها', qty('s-toy', 0, 5, DUE)); ed('تنسيقٌ يزيد', qty('s-fixed', 0, 3, DUE)); ed('تنسيقٌ يُحذف', qty('s-fixed', 0, 0, BACK)); ed('بطاقةٌ بالتحويل', qty('s-gone', 0, 3, { settle: 'collected', payment_method: 'تحويل' })); ed('وسيلةٌ لا تُقبل', qty('s-gone', 0, 3, { settle: 'collected', payment_method: 'ذهب' })); ed('بلا وسيلة', qty('s-gone', 0, 3, { settle: 'collected' }))
  ed('والميزةُ مطفأة تنقص', qty('s-box', 0, 1), { before: OFF }); ed('والميزةُ مطفأة تزيد', qty('s-box', 0, 4), { before: OFF }); ed('بعد تحصيلٍ لاحق', qty('s-after', 0, 1, BACK)); ed('بعد ردٍّ سابق', qty('s-back', 0, 1, BACK)); ed('وعليه باقٍ ينقص', qty('q-due', 0, 3, BACK)); ed('وعليه باقٍ ينقص كثيرًا', qty('q-due', 0, 1, BACK)); ed('بنقاطٍ مكتسبة', [qty('m7', 0, 3, BACK), qty('m7', 0, 9, DUE)], { as: 'admin_e' }); ed('بنقاطٍ مستبدَلة', qty('m9', 0, 1, BACK), { as: 'admin_e' })
  // بيعةٌ دُفع فيها بنقاطٍ قبل أن تُحفظ لقطتُها: تُستخرج من البيعة وتُحفظ، أو يُرفض تعديلُ بنودها إن عُدّلت من قبل؛ وبيعةٌ زال عميلُها لا يعود إليه شيء
  const m9 = "client_uuid = 'c8-m9'", OLD = `update orders set loyalty_basis = null where ${m9}`
  ed('نقاطٌ بلا لقطة', [qty('m9', 0, 1, BACK), O('m9', 'items', 'POST', { product_id: id.g_box, qty: 1, ...DUE })], { as: 'admin_e', before: OLD }); ed('نقاطٌ بلا لقطة وعُدّلت بنودُها', [qty('m9', 0, 1, BACK), { ...pay('m9', 'بطاقة') }], { as: 'admin_e', before: [OLD, `insert into order_edits (business_id, order_id, order_item_id, kind, subject, qty_before, qty_after, order_total_before, order_total_after, reason, created_at, updated_at) select o.business_id, o.id, i.id, 'بند', i.name, i.quantity + 1, i.quantity, o.total, o.total, 'قديم', now(), now() from orders o join order_items i on i.order_id = o.id where o.${m9} order by i.id limit 1`] }); ed('نقاطٌ وقد زال عميلُها', qty('m9', 0, 1, BACK), { as: 'admin_e', before: `update orders set customer_id = null where ${m9}` })
  ed('له فاتورةُ عميل', [qty('credit', 0, 1), swap('credit', 0, 'box', 1), pay('credit', 'بطاقة')], { before: [] }); ed('يومٌ مضى', [qty('s-box', 0, 1, BACK), line('s-box', 'box', 1, DUE), pay('s-box', 'بطاقة'), note('s-box', 0, 'x')], { before: "update orders set ordered_at = '2026-01-05 10:00:00' where client_uuid = 'c8-s-box'" }); ed('ملغاة', [qty('cancelled', 0, 2), line('cancelled', 'box', 1), swap('cancelled', 0, 'box', 1), note('cancelled', 0, 'x'), rest('cancelled', 'نقدي')]); ed('والإقرارُ مقدَّم', [line('s-box', 'box', 1, DUE), qty('s-box', 0, 1, BACK)], { before: set('vat_filed_through', '2099-01-01') }); ed('والدفاترُ مقفلة', [qty('s-box', 0, 1, BACK), pay('s-box', 'بطاقة')], { before: set('books_closed_through', '2099-01-01') }); ed('وتغيّرت الضريبة', qty('s-box', 0, 1, BACK), { before: set('vat_rate', '17') })
  // حدُّ الرفّ في كلّ بابٍ يخصم: مكوّنُ وصفةٍ، وزهرةُ تنسيق، وإضافةٌ على بند، وإضافةٌ وحدها، وصنفٌ يُضاف بإضافته؛ ممنوعًا ومسموحًا
  const NEG = set('allow_negative_stock', '1')
  for (const [name, step] of Object.entries({ 'مكوّنُ وصفة': qty('s-rich', 0, 9000, DUE), 'زهرةُ تنسيق': qty('s-fixed', 0, 9000, DUE), 'إضافةٌ على بند': xtra('s-rich', 0, 0, 9000, DUE), 'إضافةٌ وحدها': qty('s-toy', 0, 9000, DUE), 'صنفٌ يُضاف بإضافته': line('s-box', 'flower', 1, { ...DUE, addons: [{ addon_id: id.g_candle, qty: 99 }, { addon_id: id.g_bear, qty: 99 }] }), 'استبدالٌ بوصفة': swap('s-box', 0, 'rich', 9000, { ...DUE, variant_id: id.g_big }) })) { ed(`فوق الرفّ: ${name}`, step); ed(`فوق الرفّ مسموحًا: ${name}`, step, { before: NEG }) }
  // ── بيعةُ موقعٍ دُفعت عبر Paymob: التصحيحُ والردُّ والإلغاءُ على حساب التسوية؛ ورُحّلت إلى البنك من قبل؛ ودُفعت عند الباب ── الطلب: 0 علبة×3 · 1 خدمة
  const CARD = { settle: 'refunded', payment_method: 'بطاقة' }
  for (const [k, what] of [['w-pay', 'تحت التسوية'], ['w-bank', 'في البنك'], ['w-door', 'عند الباب']]) {
    ed(`Paymob ${what} تنقص وتُردّ بالبطاقة`, qty(k, 0, 1, CARD)); ed(`Paymob ${what} تنقص وتُردّ نقدًا`, qty(k, 0, 1, BACK)); ed(`Paymob ${what} تزيد وتُحصَّل بالبطاقة`, qty(k, 0, 5, { settle: 'collected', payment_method: 'بطاقة' })); ed(`Paymob ${what} تزيد وتبقى عليه`, [qty(k, 0, 5, DUE), rest(k, 'نقدي')])
    ed(`Paymob ${what} وسيلتُها`, [pay(k, 'نقدي'), pay(k, 'بطاقة'), pay(k, 'تحويل')]); ed(`Paymob ${what} صنفٌ يُضاف ويُستبدل`, [line(k, 'box', 1, DUE), swap(k, 1, 'flower', 1, CARD)]); ed(`Paymob ${what} بندٌ يُحذف`, qty(k, 1, 0, CARD)); ed(`Paymob ${what} تُصحَّح مرّتين ثمّ تُلغى`, [qty(k, 0, 2, CARD), qty(k, 0, 1, BACK), gone(k)]); ed(`Paymob ${what} تُلغى`, gone(k)); ed(`Paymob ${what} تصحيحان معًا`, { parallel: [qty(k, 0, 1, CARD), qty(k, 0, 1, CARD)] }, { anyOrder: true })
  }
  ed('Paymob بوصفةٍ وإضافات', [qty('w-rich', 0, 1, CARD), xtra('w-rich', 0, 0, 1, CARD), gone('w-rich')])
  // ── قطعُ البوتيك داخل باقةٍ أو إضافةٍ تتغيّر كمّيّتُها: يُعكس مستحقُّها ويُكتب بسعره يومَ بيع ──
  const bq = (name, steps, more) => ed(`باقةُ بوتيك ${name}`, steps, { as: 'admin_e', ...more }), sheetOf = (b) => ({ path: `/admin/products/boutiques/${id[`bq_${b}`]}/settle`, method: 'POST', body: { period: new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 7) }, from: '/admin/products/boutiques' }), ROSE = (b) => ({ product_id: id.g_rose, qty: 1, ...b })
  bq('تنقص', [qty('b-pair', 0, 1, BACK), sheetOf('lama')]); bq('تزيد', [qty('b-pair', 0, 3, DUE), sheetOf('lama')]); bq('تنقص ثمّ تزيد ثمّ تُلغى', [qty('b-pair', 0, 1, BACK), qty('b-pair', 0, 4, DUE), gone('b-pair')]); bq('الكمّيّةُ نفسُها', qty('b-pair', 0, 2)); bq('تُحذف', [qty('b-new', 0, 0, BACK), sheetOf('reem')]); bq('تُستبدل', O('b-new', `items/${lineOf('b-new', 0)}/replace`, 'POST', ROSE(BACK))); bq('ببوتيكين', [qty('b-duo', 0, 2, DUE), qty('b-duo', 0, 1, BACK)])
  bq('تُضاف إلى طلب', [line('b-new', 'pair', 2, DUE), sheetOf('lama')]); bq('يُستبدل بها', swap('b-charm', 0, 'duo', 1, DUE)); bq('تُضاف وفيها مادّةٌ للمحلّ', line('b-new', 'trio', 1, DUE))
  bq('إضافةٌ تنقص', [xtra('b-charm', 0, 0, 1, BACK), sheetOf('lama')]); bq('إضافةٌ تزيد', xtra('b-charm', 0, 0, 3, DUE)); bq('إضافةٌ تُحذف', xtra('b-charm', 0, 0, 0, BACK)); bq('بندٌ بإضافته يُحذف', [qty('b-charm', 0, 0, BACK), sheetOf('lama')]); bq('بندٌ بإضافته يُستبدل', O('b-charm', `items/${lineOf('b-charm', 0)}/replace`, 'POST', ROSE(BACK))); bq('بندُ الإضافة تتغيّر كمّيّتُه', qty('b-charm', 0, 3, DUE)); bq('بإضافةٍ تُلغى', [xtra('b-charm', 0, 0, 1, BACK), gone('b-charm')])
  bq('وميزةُ القطع مطفأة', [qty('b-pair', 0, 1, BACK), qty('b-pair', 0, 3, DUE)], { before: 'update businesses set boutique_components_enabled = false where id = 5' }); bq('تصحيحان معًا', { parallel: [qty('b-pair', 0, 1, BACK), qty('b-pair', 0, 1, BACK)] }, { anyOrder: true })
  ed('إضافةٌ تزيد', xtra('s-rich', 0, 0, 5, DUE)); ed('إضافةٌ تنقص', xtra('s-rich', 0, 0, 1, BACK)); ed('إضافةٌ تُحذف', xtra('s-rich', 0, 0, 0, BACK)); ed('إضافةُ بندٍ آخر', xtra('s-rich', 1, 0, 1, BACK)); ed('إضافةٌ لم تتغيّر', xtra('s-rich', 0, 0, 3)); ed('إضافةٌ وكمّيّةٌ ناقصة', xtra('s-rich', 0, 0, ''))
  for (const m of ['بطاقة', 'تحويل', 'نقدي', 'ذهب', '']) ed(`وسيلةُ الدفع ${m || 'فارغة'}`, pay('s-box', m)); ed('وسيلةُ الدفع بلا سبب', pay('s-box', 'بطاقة', { reason: '' })); ed('وسيلةُ الدفع والميزةُ مطفأة', pay('s-box', 'بطاقة'), { before: OFF }); ed('وسيلةُ الدفع بعد تسوية', pay('s-after', 'بطاقة'))
  const CANDLE = { ...DUE, addons: [{ addon_id: id.g_candle, qty: 1 }] }; ed('صنفٌ بإضافةٍ أُوقفت', line('s-box', 'flower', 1, CANDLE), { before: `update addons set active = false where id = ${id.g_candle}` }); ed('صنفٌ بإضافةٍ لكلّ الأصناف', line('s-box', 'box', 1, CANDLE))
  ed('صنفٌ يُضاف', line('s-box', 'box', 2, DUE)); ed('صنفٌ يُضاف ويُحصَّل', line('s-box', 'flower', 2, { ...GOT, note: '  بلا شوك\r\nسطر ', addons: [{ addon_id: id.g_candle, qty: 2 }, { addon_id: id.g_bear, qty: 0 }] })); ed('صنفٌ بوصفة ومقاس', line('s-box', 'rich', 1, { ...DUE, variant_id: id.g_big })); ed('صنفٌ بلا مقاسه', line('s-box', 'rich', 1, DUE)); ed('صنفُ الجار', line('s-box', 'theirs', 1, DUE)); ed('كرتُ هديّةٍ يُضاف', line('s-box', 'card', 1, DUE)); ed('صنفٌ ليس في الفرع', line('s-box', 'far', 1, DUE)); ed('صنفٌ بلا تسوية', line('s-box', 'box', 1)); ed('صنفٌ وكمّيّتُه صفر', line('s-box', 'box', 0)); ed('صنفٌ بنقاط', line('m7', 'rose', 2, DUE), { as: 'admin_e' })
  ed('استبدالٌ بأغلى', swap('s-box', 0, 'mixed', 3, DUE)); ed('استبدالٌ بأرخص', swap('s-box', 0, 'flower', 1, BACK)); ed('استبدالُ وصفةٍ بإضافاتها', swap('s-rich', 0, 'box', 1, BACK)); ed('استبدالُ تنسيق', swap('s-fixed', 0, 'stem', 2, BACK)); ed('استبدالٌ بلا مخزون', swap('s-box', 0, 'box', 9999, DUE)); ed('استبدالُ كرتِ هديّة', [swap('p-soon', 0, 'box', 1, DUE), note('p-soon', 0, 'x')]); ed('استبدالُ بندٍ لطلبٍ آخر', { ...swap('s-box', 0, 'box', 1), path: `/admin/orders/${num('s-box')}/items/${id['i_s-gone']?.[0]}/replace` })
  ed('ملاحظة', [note('s-box', 0, ' لفٌّ أحمر\r\nوشريط '), note('s-box', 0, 'لفٌّ أحمر\nوشريط'), note('s-box', 0, '')]); ed('ملاحظةٌ طويلة', note('s-box', 0, 'ط'.repeat(600))); ed('ملاحظةٌ والميزةُ مطفأة', [note('s-box', 0, 'x'), line('s-box', 'box', 1), swap('s-box', 0, 'box', 1), rest('s-box', 'نقدي')], { before: OFF })
  ed('تحصيلُ الباقي', [rest('q-due', 'نقدي'), rest('q-due', 'نقدي')]); ed('تحصيلُ الباقي بالبطاقة', rest('q-due', 'بطاقة')); ed('تحصيلٌ ولا باقي', rest('s-box', 'نقدي')); ed('تحصيلٌ بوسيلةٍ لا تُقبل', rest('q-due', 'ذهب')); ed('تحصيلٌ والدفاترُ مقفلة', rest('q-due', 'نقدي'), { before: set('books_closed_through', '2099-01-01') })
  for (const who of ['c8_orders', 'cashier_a', 'manager_a', 'c8_prep', 'support:admin_a']) ed(`يصحّح ${who}`, [qty('s-box', 0, 1, BACK), pay('s-box', 'بطاقة'), rest('q-due', 'نقدي'), note('s-box', 0, 'x')], { as: who }); ed('من فرعٍ مختارٍ غيره', [qty('s-boxb2', 0, 1, BACK), pay('s-boxb2', 'بطاقة'), line('s-boxb2', 'box', 1, DUE)], { as: 'c8_branch' }); ed('طلبُ فرعٍ آخر بلا اختيار', [qty('s-boxb2', 0, 1, BACK), line('s-boxb2', 'far', 2, DUE)]); ed('طلبُ الجار', [{ ...qty('s-box', 0, 1), path: `/admin/orders/${num('neighbour')}/items/${id.i_neighbour?.[0]}` }, pay('neighbour', 'بطاقة')]); ed('معلَّق', pay('held', 'بطاقة'))
  ed('إنجليزيّة', [qty('s-gone', 0, 3, DUE), rest('s-gone', 'نقدي'), pay('s-gone', 'بطاقة'), line('s-gone', 'box', 1), swap('s-gone', 1, 'box', 1, BACK), note('s-gone', 0, 'x'), qty('s-gone', 0, 0, BACK)], { before: EN.before }); ed('بكاشيرٍ مختار', [qty('s-box', 0, 1, BACK), pay('s-box', 'بطاقة')], { session: { pos_cashier_id: id.cashier_a } }); ed('سببٌ قصير', [qty('s-box', 0, 1, { reason: ' ab ' }), line('s-box', 'box', 1, { reason: '' })])
  ed('بكاشيرٍ زال', qty('s-box', 0, 1, BACK), { session: { pos_cashier_id: 999999 } }); ed('تصحيحان معًا', { parallel: [qty('s-box', 0, 1, BACK), qty('s-box', 0, 1, BACK)] }, { anyOrder: true }); ed('تحصيلان معًا', { parallel: [rest('q-due', 'نقدي'), rest('q-due', 'نقدي')] }, { anyOrder: true }); ed('إلغاءٌ بعد تصحيح', [qty('s-gone', 0, 3, DUE), rest('s-gone', 'نقدي'), line('s-gone', 'mixed', 2, GOT), swap('s-gone', 1, 'flower', 1, BACK), gone('s-gone')])
  // اللوحة
  for (const k of ['late', 'today', 'soon', 'tomorrow', 'nodate', 'closed', 'cancelled', 'credit']) for (const s of STATES) prep(`نقلُ الطلب ${k} إلى ${s}`, 'admin_a', post(Q(k, 'move'), { status: s }))
  prep('إلغاءُ الطلب بلا صلاحيّته', 'c8_prep', post(Q('soon', 'move'), { status: 'ملغي' })); prep('نقلُ الطلب بمن يجهّز', 'c8_prep', post(Q('soon', 'move'), { status: 'مؤكّد' })); prep('نقلُ الطلب من فرعٍ آخر', 'c8_prepb1', post(Q('tomorrow', 'move'), { status: 'تم التسليم' })); prep('نقلُ الطلب للجار', 'admin_a', post(Q('neighbour', 'move'), { status: 'مؤكّد' })); prep('نقلُ الطلب المعلَّق', 'admin_a', post(Q('held', 'move'), { status: 'مؤكّد' })); prep('نقلُ الطلب بحالٍ مجهولة', 'admin_a', post(Q('soon', 'move'), { status: '' })); prep('نقلُ الطلب إنجليزيّة', 'admin_a', [post(Q('soon', 'move'), { status: 'مؤكّد' }), post(Q('late', 'move'), { status: 'تم الاستلام' })], EN); prep('نقلُ ما لا يُجهَّز', 'admin_a', post(`/admin/preparation/${id['n_s-box']}/move`, { status: 'مؤكّد' }))

  // ───── استيرادُ العملاء من ملفّ وتصديرُهم ─────
  const U0 = '/admin/customers', sheet = (text, name = 'عملاء.csv', more = {}) => ({ method: 'POST', path: `${U0}/import`, xhr: false, from: U0, multipart: { file: { bytes: typeof text === 'string' ? Buffer.from(text) : text, type: 'text/csv', name }, ...more } })
  const imp = (name, as, steps, more) => add(`import/${name}`, as, steps, more), preview = get(`${U0}/import/preview`), confirm = { ...post(`${U0}/import/confirm`), from: `${U0}/import/preview` }, cancel = post(`${U0}/import/cancel`)
  const HEAD = 'الاسم,الهاتف,البريد,العنوان,الفرع,النقاط,اللغة,تاريخ الميلاد', all = (...rows) => [HEAD, ...rows].join('\n')
  const FULL = all('جديدٌ أوّل,95001001,a@b.om,مسقط,,12,العربية,12/03/1990', 'جديدٌ ثانٍ,+971501234567,,,,-3,English,٥/٦', 'عميل كامل,91230001,,صحار,,15,en,', 'عميل كامل,,,,,,,', 'مكرّر,95001001,,,,,ar,', 'بلا بريد صحيح,95001002,ليس بريدًا,,,,ar,', ',95001003,,,,,ar,', 'محذوف,91230009,,,,,ar,', 'لغةٌ غريبة,95001004,,,,,فرنسي,', 'بلا لغة,95001005,,,,,,', 'ميلادٌ غريب,95001006,,,,,ar,31/02', 'هاتفٌ قصير,123,,,,,ar,', 'هاتفٌ بحروف,abc12345678,,,,,ar,', `${'ط'.repeat(256)},95001007,,,,,ar,`, 'بلا هاتف,,,,,7.9,عربي,1990-02-29', 'صفر,95001008,0,0,,0,E,29/2', 'بلا هاتفٍ يصحّ,,,,,7.9,عربي,1992-02-29', 'صفرُ العنوان,00971501234567,,0,,0,E,29/2')
  imp('كاملٌ ثمّ معاينةٌ وتطبيق', 'admin_a', [sheet(FULL), preview, confirm]); imp('كاملٌ بالإنجليزيّة', 'admin_a', [sheet(FULL), preview, confirm], { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" })
  imp('إلى فرع', 'admin_a', [sheet(FULL, 'x.csv', { branch_id: String(id.b2) }), preview, confirm]); imp('إلى فرع الجار', 'admin_a', [sheet(FULL, 'x.csv', { branch_id: String(id.bother) }), preview]); imp('فرعٌ بحروف', 'admin_a', sheet(FULL, 'x.csv', { branch_id: 'x' }))
  imp('عمودُ الفرع باسمه', 'admin_a', [sheet(all('في الأوّل,95002001,,,%B1%,,ar,', 'في غيره,95002002,,,لا فرع بهذا الاسم,,ar,').replace('%B1%', id.n_b1 ?? ''), 'x.csv', { branch_id: String(id.b2) }), preview, confirm])
  imp('بلا ترويسة ثمانية', 'admin_a', [sheet('سالم الأوّل,95003001,s@x.om,نزوى,,9,ar,1/1\nسالم الثاني,95003002,,,,,en,'), preview, confirm]); imp('بلا ترويسة خمسة', 'admin_a', [sheet('سالم الأوّل,95003001,s@x.om,نزوى,9\nسالم الثاني,95003002,,,%B1%'.replace('%B1%', id.n_b1 ?? '')), preview]); imp('بلا ترويسة سبعة', 'admin_a', [sheet('سالم الأوّل,95003001,s@x.om,نزوى,,9,ar'), preview]); imp('عمودان', 'admin_a', [sheet('سالم,95003001'), preview]); imp('عمودٌ واحد', 'admin_a', [sheet('سالم\nعلي'), preview])
  imp('ترويسةٌ بأعمدةٍ مقلوبة', 'admin_a', [sheet('points,Lang,Mobile,Customer name,DOB\n5,arabic,95004001,Zed,03-04-1980\n6,ENG,95004002,عميل كامل,'), preview, confirm]); imp('ترويسةٌ بلا اسم', 'admin_a', [sheet('هاتف,لغة\n95004001,ar'), preview])
  imp('باسمه بلا هاتف', 'admin_a', [sheet('الاسم,النقاط,الميلاد\nعميل كامل,200,7/8'), preview, confirm]); imp('تحديثٌ بلا جديد', 'admin_a', [sheet('الاسم,الهاتف\nعميل كامل,91230001'), preview, confirm]); imp('تحديثُ من لا لغةَ له', 'admin_a', [sheet('الاسم,اللغة\nعميل كامل,\nعميل كامل,ar'), preview, confirm], { before: "update customers set language = null where business_id = 1 and name = 'عميل كامل'" })
  imp('نقاطٌ تنقص', 'admin_a', [sheet('الاسم,النقاط\nعميل كامل,20'), confirm]); imp('حُذف بين الخطوتين', 'admin_a', [sheet('الاسم,النقاط\nعميل كامل,20'), { ...post(`${U0}/${id.u_full ?? 0}`), method: 'DELETE' }, confirm]); imp('تطبيقٌ مرّتين', 'admin_a', [sheet('الاسم,اللغة\nجديدٌ يُطبَّق,ar'), confirm, confirm])
  imp('فارغ', 'admin_a', sheet(' , \n,')); imp('امتدادٌ مرفوض', 'admin_a', sheet(FULL, 'x.txt')); imp('ليس جدولًا', 'admin_a', sheet(Buffer.from([0, 1, 2, 3, 4, 0, 0, 7]), 'x.xlsx')); imp('بلا ملفّ', 'admin_a', { ...sheet(''), multipart: { a: 'b' } }); imp('من ملفّ Excel', 'admin_a', [sheet(BOOK, 'عملاء.xlsx'), preview, confirm])
  const cell = (r, v) => `<c r="${r}" t="inlineStr"><is><t>${v}</t></is></c>`, sum = (r, f, v, t = '') => `<c r="${r}"${t}><f>${f}</f>${v === null ? '' : `<v>${v}</v>`}</c>`
  imp('أكبر: صفوفٌ فوق السقف', 'admin_a', [sheet('الاسم\n' + 'سالم\n'.repeat(50000))]); imp('أكبر: أعمدةٌ فوق السقف', 'admin_a', [sheet('الاسم,الهاتف' + ','.repeat(98) + ',زائد\nسالم,95006001')]); imp('أكبر: خليّةٌ بعيدة في Excel', 'admin_a', [sheet(sheets([`<row>${cell('A1', 'الاسم')}</row><row r="50001">${cell('A50001', 'سالم')}</row>`]), 'x.xlsx')]); imp('أكبر: بالإنجليزيّة', 'admin_a', [sheet('Name' + ','.repeat(100) + 'x')], { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" }); imp('أكبر: أرشيفٌ يتمدّد فوق السقف', 'admin_a', sheet(limits().at(-2), 'x.xlsx')); imp('مئةُ عمود', 'admin_a', [sheet('الاسم,الهاتف,اللغة' + ','.repeat(96) + ',زائد\nسالم,95006001,ar'), preview, confirm])
  imp('صيغٌ في Excel', 'admin_a', [sheet(sheets([`<row>${cell('A1', 'الاسم')}${cell('B1', 'الهاتف')}${cell('C1', 'النقاط')}${cell('D1', 'اللغة')}</row><row>${sum('A2', '"سا"&amp;"لم"', 'سالم الصيغة', ' t="str"')}${cell('B2', '95006002')}${sum('C2', '5+6', 11)}${cell('D2', 'ar')}</row><row>${sum('A3', 'WEBSERVICE("x")', null)}${cell('B3', '95006003')}${sum('C3', '1/0', '#DIV/0!', ' t="e"')}${cell('D3', 'ar')}</row>`]), 'x.xlsx'), preview, confirm])
  imp('لغةٌ بهمزة', 'admin_a', [sheet('الاسم,اللغة\nجديدٌ بهمزة,الإنجليزية\nجديدٌ آخر,إنجليزي'), preview]); imp('إلغاء', 'admin_a', [sheet(FULL), cancel, preview]); imp('معاينةٌ بلا ملفّ', 'admin_a', preview); imp('تطبيقٌ بلا ملفّ', 'admin_a', confirm); imp('ملفُّ مستخدمٍ آخر', 'admin_a', [preview, confirm], { session: { customer_import: { business_id: 1, user_id: 999, rows: [], default_branch_id: null, file: 'x' } } }); imp('ملفُّ متجرٍ آخر', 'admin_a', [confirm, preview], { session: { customer_import: { business_id: 2, user_id: id.admin_a_user ?? 1, rows: [], default_branch_id: null, file: 'x' } } })
  imp('بصلاحيّة العملاء', 'c8_cust', [sheet(FULL), preview, confirm]); imp('بلا صلاحيّة', 'c8_prep', [sheet(FULL), preview, confirm, cancel])
  const file = (name, as, query, more = {}) => add(`export/${name}`, as, { method: 'GET', path: `${U0}/export/xlsx${query}`, file: true }, more), E1 = '?expected_business_id=1'
  for (const [name, query] of Object.entries({ 'الكلّ': '', 'ببحث': '&q=%D8%B9%D9%85%D9%8A%D9%84', 'بترتيبٍ ورمز': '&sort=points&dir=asc&download_token=abc12345', 'بلا لغة': '&missing=language', 'أرقامٌ للمراجعة': '&missing=phone&sort=name', 'لا أحد': '&q=zzzz&download_token=x' })) { file(name, 'admin_a', E1 + query); file(`${name} بالإنجليزيّة`, 'admin_a', E1 + query, { before: "update users set locale = 'en' where email = 'admin_a@poc.test'" }) }
  file('أسماءٌ غريبة', 'admin_a', E1, { before: "insert into customers (business_id, name, phone, email, address, points, language, birth_day, birth_month, birth_year, created_at, updated_at) values (1, '  أوّل <b>&\"', '0091', '0.5', E'سطرٌ\\nأطول من سطر', 3, null, 1, 2, 1999, now(), now()), (1, E'_x0041_ \\x01', '12345678901234567890', '1e3', '漢字', 0, 'en', 3, null, null, now(), now()), (1, '٥', '-7', '+5', '.5', -4, 'en', 12, 12, null, now(), now()), (1, '0', '1.50', '1.', '00', 1, 'ar', null, null, null, now(), now())" })
  file('فرعٌ محذوف', 'admin_a', E1, { before: ['update customers set branch_id = (select min(id) from branches where business_id = 1) where business_id = 1', 'update branches set deleted_at = now() where business_id = 1 and id = (select min(id) from branches where business_id = 1)'] })
  const LITERAL = ['=1+1', '=HYPERLINK("http://x.test","اضغط")', "=cmd|' /C calc'!A0"] // نصٌّ لا صيغة (main #480)
  file('اسمُه «=» وحدها', 'admin_a', E1, { before: "update customers set name = '=' where business_id = 1 and name = 'عميل كامل'" })
  file('نصوصٌ تبدأ بمساواة', 'admin_a', E1, { before: [`update customers set name = '${LITERAL[0]}', address = '${LITERAL[1]}' where business_id = 1 and name = 'عميل كامل'`, `update customers set name = '${LITERAL[2].replaceAll("'", "''")}' where id = (select max(id) from customers where business_id = 1 and deleted_at is null)`] })
  add('export/بطلب Inertia', 'admin_a', { ...get(`${U0}/export/xlsx${E1}`), from: U0 })
  file('بلا رقم المتجر', 'admin_a', ''); file('برقم متجرٍ آخر', 'admin_a', '?expected_business_id=2'); file('برقمٍ فاسد', 'admin_a', '?expected_business_id=x'); file('بلا صلاحيّة', 'c8_prep', E1); add('export/ضيف', 'admin_a', { method: 'GET', path: `${U0}/export/xlsx${E1}`, file: true, as: null }); file('المتجر الثاني', 'admin_b', '?expected_business_id=2')

  // ───── بوّابةُ العملاء من جهة العميل ─────
  const host = 'ribbon.abaadapp.om', at = (method, path, body, more) => ({ method, path: `/my${path}`, body, host, ...more }), my = (name, as, steps, more) => add(`my/${name}`, as, steps, { probe: "select regexp_replace(key, '.*cache-', '') as k, value from cache where key like '%ribbon-portal%' and key not like '%:timer' order by key", ...more })
  const enter = (phone, more) => at('POST', '/session', { phone }, more)
  for (const [name, phone] of Object.entries({ 'رقمه': '95550002', 'بالصيغة الدوليّة': '+968 9555-0002', 'بأرقامٍ عربيّة': '٩٥٥٥٠٠٠٢', 'لم يدخل من قبل': '95550001', 'موقوف': '95550003', 'بدّل هاتفه': '95550004', 'هاتفُ التواصل': '95550005', 'رُفع إيقافُه': '95550006', 'مجهول': '99999999', 'ناقص': '12', 'فارغ': '', 'توأمان': '95550077', 'لعميل متجرٍ آخر': '91230001' })) my(`دخول ${name}`, 'g:none', enter(phone))
  my('دخول بجهازٍ داخل', 'g:a', enter('95550001')); my('دخول بالإنجليزيّة', 'g:none:en', enter('99999999')); my('دخول بلا رمز', 'g:none', enter('95550002', { csrf: false })); my('دخولان معًا لمن لم يدخل', 'g:none', { parallel: [enter('95550001'), enter('95550001', { as: 'g:none:en' })] }, { anyOrder: true, ignore: ['token_hash', 'nonce'], probe: null })
  my('محاولاتٌ كثيرة لرقمٍ واحد', 'g:none', Array.from({ length: 7 }, () => enter('99999999'))); my('محاولاتٌ كثيرة في الدقيقة', 'g:none', Array.from({ length: 11 }, (_, i) => enter(`9000000${i % 10}`)))
  my('محاولاتٌ كثيرة لعميل JSON', 'g:none', Array.from({ length: 11 }, (_, i) => enter(`9000000${i % 10}`, { headers: { Accept: 'application/json' } })))
  for (const g of ['none', 'a', 'old', 'closed', 'bad']) my(`خروج ${g}`, `g:${g}`, at('POST', '/logout'))
  for (const g of ['none', 'a', 'fresh', 'old', 'closed', 'c', 'bad', 'a:en']) { my(`بيانات ${g}`, `g:${g}`, at('GET', '/data?all=1')); my(`نقاط ${g}`, `g:${g}`, at('GET', '/points')) }
  for (const [name, query] of Object.entries({ 'الصفحة الثانية': 'offset=10', 'بحدٍّ': 'limit=3&offset=2', 'حدٌّ فوق السقف': 'limit=500', 'حدٌّ سالب': 'limit=-4&offset=-2', 'من يوم': `from=${id.m_day ?? ''}`, 'إلى يوم': `to=${id.m_day ?? ''}`, 'بين يومين': `from=${id.m_day ?? ''}&to=${id.m_day ?? ''}`, 'يومٌ فاسد': 'from=2026-02-31&to=x', 'إلى يومٍ فاسد': 'to=2026-02-31', 'إلى شهرٍ فاسد': 'to=2025-13-01', 'بعلامةٍ تُسقط': 'q=I_N%25V', 'برقم': `q=${encodeURIComponent(id.n_m1 ?? '')}`, 'برقمٍ لا يوجد': 'q=zzz%25_' })) my(`بيانات ${name}`, 'g:a', at('GET', `/data?${query}`))
  my('نقاط الصفحة الثانية', 'g:a', at('GET', '/points?offset=10')); my('بيانات من موظّفٍ دخل', 'admin_a', at('GET', '/data'))
  for (const [name, sql] of Object.entries({ 'مطفأة': "('loyalty_enabled','0')", 'بلا استبدال': "('loyalty_redeem_enabled','0')", 'بنسبة': "('loyalty_redeem_mode','percent'),('loyalty_redeem_percent','12.5'),('loyalty_redeem_max_pct','100'),('loyalty_redeem_max_amount','7.25'),('loyalty_redeem_min_invoice','3')", 'بلا اكتساب': "('loyalty_earn_rate','0'),('loyalty_redeem_min','0')" })) my(`قواعد النقاط ${name}`, 'g:a:en', at('GET', '/data?all=true'), { before: `insert into settings (business_id, key, value) select 5, k, v from (values ${sql}) x(k, v)` })
  my('بيانات بلا ترجيحٍ بالوقت', 'g:a', at('GET', '/data?limit=20'), { before: "update orders set ordered_at = '2026-05-05 00:00:00' where business_id = 5" }); my('بيانات من منتصف الليل', 'g:a', at('GET', '/data?from=2026-05-05'), { before: "update orders set ordered_at = '2026-05-05 00:00:00' where business_id = 5" }); my('بيانات وغلافٌ ليس صادرًا', 'g:a', at('GET', '/data'), { before: "update customer_invoices set status = 'مسودة' where business_id = 5" })
  my('نقاطٌ بتصحيح فاتورة', 'g:a', [at('GET', '/points'), at('GET', '/data?all=1')], { before: "insert into point_transactions (business_id, customer_id, type, points, balance_after, note, created_at, updated_at) select 5, customer_id, 'redeem', -2, 1, 'تصحيح فاتورة 7', now(), now() from orders where client_uuid = 'c8-m7'" }); my('بيانات من لغتُه إنجليزيّة', 'g:a', at('GET', '/data?all=1'), { before: "update customers set language = 'en' where business_id = 5" }); my('دخولاتٌ معًا', 'g:none', { parallel: Array.from({ length: 5 }, () => enter('95550001')) }, { anyOrder: true, ignore: ['token_hash', 'nonce'], probe: null })
  const BARE = { headers: { 'User-Agent': 'c8-bare' } }, SEEN = { before: "delete from sessions where user_agent = 'c8-bare'", probe: "select user_id, ip_address, s->'_previous' as previous, s->'_flash' as flash, length(s->>'_token') as token from (select user_id, ip_address, convert_from(decode(payload, 'base64'), 'utf8')::jsonb as s from sessions where user_agent = 'c8-bare') x order by s->'_previous'->>'url'" }
  for (const path of ['/data', '/points', '/logo']) my(`أوّلُ زيارةٍ ${path}`, 'g:bare', at('GET', path, undefined, BARE), SEEN); my('أوّلُ زيارةٍ دخول', 'g:bare', enter('95550001', { ...BARE, csrf: false }), SEEN)
  my('شعار RIBBON', 'g:none', at('GET', '/logo')); my('شعار المتجر', 'g:none', at('GET', '/logo'), { before: "update businesses set logo = 'products/c8-logo.png' where id = 5" }); my('شعارٌ خارجيّ', 'g:none', at('GET', '/logo'), { before: "update businesses set logo = 'https://x.test/l.png' where id = 5" })
  my('بوّابةٌ عنوانُها لغيره', 'g:a', at('GET', '/data'), { before: "update businesses set site_slug = 'ribbon' where id = 2" })
  portalPages(id, my, at, set)
  // الباب نفسه: الدعمُ والاشتراكُ المنتهي والزائر
  for (const [name, step] of [['كوبون', post(K, full)], ['عميل', post(U, person)], ['قالب', post(T, tpl)]]) {
    add(`gate/دعم ${name}`, 'support:admin_a', step)
    add(`gate/متجرٌ منتهٍ ${name}`, 'admin_c', step)
    add(`gate/زائر ${name}`, null, { ...step, as: null })
  }
  return out
}
export const actorsOf = (defs) => [...new Set(defs.flatMap((d) => d.steps.flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? d.as)))].filter(Boolean)
