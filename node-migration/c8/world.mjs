// C8 — عالمُ الاختبار فوق عالم C4: لقطتُه واستعادتُه وفاعلوه، ثمّ فاعلو القسم وبياناتُه، ثمّ لقطةُ الأساس من جديد.
import { actor, id, q, state, world as c4World } from '../c4/world.mjs'
export * from '../c4/world.mjs'

/** [المفتاح، الدور، أعمدة] في المتجر 1 */
const PEOPLE = [
  ['c8_cust', 'cashier', { permissions: ['customers', 'dashboard'], permissions_known: '2027-01' }],
  ['c8_custset', 'cashier', { permissions: ['customers', 'settings', 'customerPoints.adjust', 'customer.block_override'], permissions_known: '2027-01' }],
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
  await customer('جار', { business_id: 2, phone: '91230077', points: 50 })
  await customer('جارمحذوف', { business_id: 2, deleted_at: '2026-12-01 01:02:03' })
  const address = (key, who, row) => put('customer_addresses', { customer_id: id[`u_${who}`], label: key, city: 'مسقط', ...stamps, ...row }).then((n) => (id[`a_${key}`] = n))
  await address('بيت', 'كامل', { is_default: true, area: 'الخوض', street: 'شارع' })
  await address('عمل', 'كامل', { is_default: false })
  await address('ثالث', 'كامل', { is_default: false })
  await address('وحيد', 'محظور', { is_default: true })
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
  // قائمةُ الأرقام المحفوظة في ذاكرة Laravel: محوُها أثرٌ يُقارَن
  await q("insert into cache (key, value, expiration) values ('abad-pos-cache-customer-phone-review-ids:1', 'a:0:{}', 4000000000), ('abad-pos-cache-customer-phone-review-ids:2', 'a:0:{}', 4000000000) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration")
}
export const world = (actors, work) => c4World([], async () => {
  await seed()
  for (const a of actors) await actor(a)
  await state.createBaseline()
  return work()
})
