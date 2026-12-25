import { readFileSync } from 'node:fs'
// نقل المخزون بين الفروع (BranchTransferController + BranchTransfers): كلّ مرحلة وكلّ رفض، على النظامين، بمقارنة قاعدة البيانات كاملةً (السندات والأسطر والسجلّ والرفوف والحركات والقيد والمصروف وختم المتجر).
const ALL = ['reports_advanced', 'custom_permissions', 'loyalty', 'whatsapp', 'website', 'marketing_tools', 'integrations', 'enterprise_transfers', 'enterprise_replenishment', 'enterprise_branch_analytics', 'enterprise_weekly_report', 'enterprise_alerts']
const T = (id, status, extra = {}) => ({ id, status, ...extra })
const rows = [
  T(9001, 'pending', { requested_by: 3, name: 'مستخدم admin_a' }),
  T(9002, 'approved', { requested_by: 4, name: 'مستخدم manager_a', approved: true }),
  T(9003, 'preparing', { requested_by: 4, name: 'مستخدم manager_a', approved: true, prepared: true }),
  T(9004, 'in_transit', { requested_by: 4, name: 'مستخدم manager_a', approved: true, sent: true }),
  T(9005, 'discrepancy', { requested_by: 4, name: 'مستخدم manager_a', approved: true, sent: true, received: 3 }),
  T(9006, 'received', { requested_by: 4, name: 'مستخدم manager_a', approved: true, sent: true, received: 5 }),
  T(9007, 'cancelled', { requested_by: 4, name: 'مستخدم manager_a' }),
  T(9008, 'pending', { requested_by: 4, name: 'مستخدم manager_a' }),
]
const sqlFor = (t) => {
  const q = (v) => (v === undefined ? 'null' : v)
  const out = [`insert into branch_transfers (id, business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, requested_by, requested_by_name, approved_by, approved_by_name, approved_at, created_at, updated_at)
    values (${t.id}, 1, 'TRF-${String(t.id).padStart(6, '0')}', '${t.status}', 1, 2, 'فرع الرئيسي — متجر أ (تجريبي)', 'فرع الثاني — متجر أ (تجريبي)', ${t.requested_by}, '${t.name}', ${t.approved ? 3 : 'null'}, ${t.approved ? "'مستخدم admin_a'" : 'null'}, ${t.approved ? "'2026-12-22 12:00:00'" : 'null'}, '2026-12-22 11:00:00', '2026-12-22 11:00:00')`]
  for (const [i, [pid, name, sku, qty]] of [[1, 'ورد أحمر (تجريبي)', 'T3-ROSE', 5], [2, 'شريط بالبيسة (تجريبي)', 'T3-BAISA', 3]].entries()) {
    const sent = t.sent ? qty : null
    const recv = t.received !== undefined ? (i === 0 ? t.received : qty) : null
    out.push(`insert into branch_transfer_lines (id, business_id, branch_transfer_id, product_id, product_name, sku, requested_qty, approved_qty, sent_qty, received_qty, unit_cost, created_at, updated_at)
      values (${t.id * 10 + i}, 1, ${t.id}, ${pid}, '${name}', '${sku}', ${qty}, ${t.approved ? qty : 'null'}, ${q(sent)}, ${q(recv)}, ${t.sent ? (pid === 1 ? '1.100' : '0.111') : 'null'}, '2026-12-22 11:00:00', '2026-12-22 11:00:00')`)
  }
  return out
}
const setup = [
  `update plans set capabilities = '${JSON.stringify(ALL)}' where id = 1`,
  ...rows.flatMap(sqlFor),
  // رصيدُ الفرع الرئيسيّ للصنفين: يُنشئه النظامان كسولًا بكمّيّة الصنف بلا حركة إن غاب، فيُظهر فحصُ الرصيد فرقًا وهميًّا؛ نزرعه صراحةً كي لا يتوقّف على بقايا تشغيلٍ سابق
  `insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) select 1, 1, id, quantity, now(), now() from products where id in (1, 2) and not exists (select 1 from branch_stocks b where b.branch_id = 1 and b.product_id = products.id)`,
  `insert into branch_transfers (id, business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, requested_by, requested_by_name, created_at, updated_at)
     values (9010, 2, 'TRF-009010', 'pending', 3, 4, 'ف٣', 'ف٤', 3, 'x', '2026-12-22 11:00:00', '2026-12-22 11:00:00')`,
]
const restricted = [...setup, `insert into branch_user (user_id, branch_id, created_at, updated_at) values (6, 2, now(), now())`]
// مديرٌ بقائمة صلاحيّات يدويّة تشمل الموافقة والإرسال والاستلام، ومُسنَدٌ إلى الفرع ٢ وحده (المصدرُ في السندات ١)
// قائمة المدير الافتراضيّة كلُّها + ما يلزم للموافقة والتسوية — فالقائمةُ اليدويّة تُغني عن الدور كلِّه فتُحذف منها بقيّةُ ما يفتح الشاشات
const ROLE_ACTIONS = JSON.parse(readFileSync(new URL('../../t4/data/constants.json', import.meta.url), 'utf8')).ACTION_ROLES
const SECTIONS = JSON.parse(readFileSync(new URL('../../t4/data/constants.json', import.meta.url), 'utf8')).SECTIONS
const managerPlus = [...new Set([...SECTIONS, ...Object.entries(ROLE_ACTIONS).filter(([, roles]) => roles.includes('manager')).map(([a]) => a), 'transfer.approve', 'transfer.resolve'])]
const may4 = (branch) => [...setup, `update users set permissions = '${JSON.stringify(managerPlus)}'::jsonb where id = 4`, ...(branch ? [`insert into branch_user (user_id, branch_id, created_at, updated_at) values (4, ${branch}, now(), now())`] : [])]
const L = (id) => `/admin/inventory/transfers/${id}`
const post = (path, body = {}, extra = {}) => ({ method: 'POST', path, referer: '/admin/inventory/transfers', body, ...extra })
const get = (path, extra = {}) => ({ method: 'GET', path, ...extra })
const S = (name, actor, steps, s = setup, more = {}) => ({ name: 'transfers/' + name, actor, setup: s, steps, ...more })
const mask = { mask: [
  { table: 'expenses', column: 'reference', regex: '^SHR-\\d{14}-\\d+$', replace: 'SHR-«ts»-«rand»', reason: 'مرجع الفاقد = SHR-<طابع الثانية>-<عشوائيّ>: ثانية الكتابة تختلف بين الطرفين تحت الحمل (كما في stamp.mjs)' },
] }
const items = (...x) => ({ from_branch_id: 1, to_branch_id: 2, items: x.map(([product_id, quantity]) => ({ product_id, quantity })) })
export default [
  // ── القراءات ──
  ...['admin_a', 'manager_a', 'inventory_a', 'accountant_a', 'sales_a', 'cashier_a'].flatMap((a) => [
    S(`index ${a}`, a, [get('/admin/inventory/transfers')]),
    S(`show ${a}`, a, [get(L(9004))]),
  ]),
  S('index مرشّحة', 'admin_a', [get('/admin/inventory/transfers?status=pending&branch=1&q=ROSE&from=2020-01-01&to=2030-01-01&per_page=1')]),
  S('index مقيَّد بفرع', 'inventory_a', [get('/admin/inventory/transfers')], restricted),
  S('show سند متجر آخر', 'admin_a', [get(L(9010))]),
  S('show غير موجود', 'admin_a', [get(L(9999))]),
  S('show مقيَّد بفرع', 'inventory_a', [get(L(9004))], restricted),
  S('products بحث', 'admin_a', [get('/admin/inventory/transfers/products?q=T3&branch=1', { headers: { Accept: 'application/json' }, xhr: false })]),
  S('products ids', 'admin_a', [get('/admin/inventory/transfers/products?ids=1,2,999&branch=2', { headers: { Accept: 'application/json' }, xhr: false })]),
  // ── الإنشاء ──
  S('store طلب', 'manager_a', [post('/admin/inventory/transfers', items([1, 4], [2, 2]))]),
  S('store تنفيذ مباشر (مالك)', 'admin_a', [post('/admin/inventory/transfers', { ...items([1, 4], [2, 2]), execute: true })]),
  S('store تنفيذ مباشر رصيد ناقص', 'admin_a', [post('/admin/inventory/transfers', { ...items([1, 999999]), execute: true })]),
  S('store مفتاح مكرّر', 'manager_a', [post('/admin/inventory/transfers', { ...items([1, 4]), client_key: 'k1' }), post('/admin/inventory/transfers', { ...items([1, 9]), client_key: 'k1' })]),
  S('store فرعان متطابقان', 'manager_a', [post('/admin/inventory/transfers', { ...items([1, 4]), to_branch_id: 1 })]),
  S('store صنف خدمة', 'manager_a', [post('/admin/inventory/transfers', items([6, 1]))]),
  S('store صنف مكرّر يُجمع', 'manager_a', [post('/admin/inventory/transfers', items([1, 2], [1, 3]))]),
  S('store بلا صلاحيّة', 'inventory_a', [post('/admin/inventory/transfers', items([1, 4]))]),
  S('store تحقّق JSON', 'manager_a', [post('/admin/inventory/transfers', { from_branch_id: 1 }, { xhr: false, headers: { Accept: 'application/json' } })]),
  S('store رفض JSON', 'manager_a', [post('/admin/inventory/transfers', items([6, 1]), { xhr: false, headers: { Accept: 'application/json' } })]),
  // ── المراحل ──
  S('approve (مالك)', 'admin_a', [post(`${L(9001)}/approve`)]),
  S('approve بكميّات', 'admin_a', [post(`${L(9001)}/approve`, { quantities: { 90010: 2, 90011: 0 } })]),
  S('approve كلّها صفر', 'admin_a', [post(`${L(9001)}/approve`, { quantities: { 90010: 0, 90011: 0 } })]),
  S('approve أكثر من المطلوب', 'admin_a', [post(`${L(9001)}/approve`, { quantities: { 90010: 99 } })]),
  S('approve طلبُه بنفسه (مالك)', 'admin_a', [post(`${L(9001)}/approve`)]),
  S('approve طلبُه بنفسه بتأكيد', 'admin_a', [post(`${L(9001)}/approve`, { self_approve: true })]),
  S('approve بلا صلاحيّة', 'manager_a', [post(`${L(9008)}/approve`)]),
  S('approve بلا صلاحيّة (غير صاحبه)', 'manager_a', [post(`${L(9001)}/approve`)]),
  S('approve بلا صلاحيّة (موظّف مخزون)', 'inventory_a', [post(`${L(9001)}/approve`)]),
  S('approve مدير بصلاحيّة ومقيَّد بفرع غير المصدر', 'manager_a', [post(`${L(9001)}/approve`)], may4(2)),
  S('approve مدير بصلاحيّة ومسنَد إلى المصدر', 'manager_a', [post(`${L(9001)}/approve`)], may4(1)),
  S('dispatch مدير بصلاحيّة ومقيَّد بفرع غير المصدر', 'manager_a', [post(`${L(9003)}/dispatch`)], may4(2)),
  S('receive مدير بصلاحيّة ومقيَّد بفرع غير المستلم', 'manager_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })], may4(1)),
  S('receive مدير بصلاحيّة ومسنَد إلى المستلم', 'manager_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })], may4(2)),
  S('resolve مدير بصلاحيّة ومقيَّد بفرع ثالث', 'manager_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'late', quantity: 1, reason: 'وصل' })], may4(3)),
  S('approve صاحب الطلب غير مالك (بصلاحيّة)', 'manager_a', [post(`${L(9008)}/approve`)], may4(1)),
  S('approve سند معتمد', 'admin_a', [post(`${L(9002)}/approve`)]),
  S('reject', 'admin_a', [post(`${L(9001)}/reject`, { reason: 'لا حاجة' })]),
  S('reject سبب قصير', 'admin_a', [post(`${L(9001)}/reject`, { reason: 'ab' })]),
  S('prepare', 'admin_a', [post(`${L(9002)}/prepare`)]),
  S('prepare بلا صلاحيّة اعتماد/تجهيز', 'sales_a', [post(`${L(9002)}/prepare`)]),
  S('prepare حالة خاطئة', 'admin_a', [post(`${L(9001)}/prepare`)]),
  S('dispatch كامل', 'admin_a', [post(`${L(9003)}/dispatch`)]),
  S('dispatch جزئي', 'admin_a', [post(`${L(9003)}/dispatch`, { quantities: { 90030: 2, 90031: 1 } })]),
  S('dispatch كلّها صفر', 'admin_a', [post(`${L(9003)}/dispatch`, { quantities: { 90030: 0, 90031: 0 } })]),
  S('dispatch رصيد ناقص', 'admin_a', [post(`${L(9003)}/dispatch`)], [...setup, `update branch_transfer_lines set approved_qty = 100000 where id in (90030, 90031)`]),
  S('dispatch مقيَّد بفرع غير المصدر', 'inventory_a', [post(`${L(9003)}/dispatch`)], restricted),
  S('receive كامل', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })]),
  S('receive بفرق', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 3, 90041: 3 }, note: 'تلف في الطريق' })]),
  S('receive زيادة على المُرسَل', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 9, 90041: 3 } })]),
  S('receive سطر ناقص', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5 } })]),
  S('receive مقيَّد بفرع مستلم', 'inventory_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })], restricted),
  S('resolve فُقد', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'lost', quantity: 2, reason: 'تلف' })], setup, { normalise: mask }),
  S('resolve أُعيد', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'returned', quantity: 2, reason: 'عاد للمصدر' })]),
  S('resolve وصل متأخّرًا يُغلق السند', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'late', quantity: 2, reason: 'وصل لاحقًا' })]),
  S('resolve أكثر من المعلّق', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'lost', quantity: 3, reason: 'تلف' })]),
  S('resolve سطر غريب', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 1, kind: 'lost', quantity: 1, reason: 'تلف' })]),
  S('resolve نوع خاطئ', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'x', quantity: 1, reason: 'تلف' })]),
  S('resolve بفترة مقفلة', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'lost', quantity: 2, reason: 'تلف' })], [...setup, `insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', '2099-12-31', now(), now())`], { normalise: mask }),
  S('receive حالة خاطئة (معتمد)', 'admin_a', [post(`${L(9002)}/receive`, { quantities: { 90020: 5, 90021: 3 } })]),
  S('receive حالة خاطئة (منتهٍ)', 'admin_a', [post(`${L(9006)}/receive`, { quantities: { 90060: 5, 90061: 3 } })]),
  S('dispatch حالة خاطئة (معتمد)', 'admin_a', [post(`${L(9002)}/dispatch`)]),
  S('dispatch حالة خاطئة (قيد النقل)', 'admin_a', [post(`${L(9004)}/dispatch`)]),
  S('resolve حالة خاطئة (قيد النقل)', 'admin_a', [post(`${L(9004)}/resolve`, { line_id: 90040, kind: 'late', quantity: 1, reason: 'وصل' })]),
  S('reject حالة خاطئة (معتمد)', 'admin_a', [post(`${L(9002)}/reject`, { reason: 'لا حاجة' })]),
  S('approve حالة خاطئة (قيد النقل)', 'admin_a', [post(`${L(9004)}/approve`)]),
  S('cancel معلّق (صاحبه)', 'admin_a', [post(`${L(9001)}/cancel`, { reason: 'تراجع' })]),
  S('cancel معتمد', 'admin_a', [post(`${L(9002)}/cancel`, { reason: 'تراجع' })]),
  S('cancel قيد النقل', 'admin_a', [post(`${L(9004)}/cancel`, { reason: 'تراجع' })]),
  S('cancel منتهٍ', 'admin_a', [post(`${L(9006)}/cancel`, { reason: 'تراجع' })]),
  S('cancel سند متجر آخر', 'admin_a', [post(`${L(9010)}/cancel`, { reason: 'تراجع' })]),
  S('cancel JSON تحقّق', 'admin_a', [post(`${L(9001)}/cancel`, {}, { xhr: false, headers: { Accept: 'application/json' } })]),
  // ── أقفال حتميّة بين اتّصالين: اتّصالٌ يمسك الصفّ داخل معاملة مفتوحة، والطلب يجب أن ينتظر الإفراج (Laravel يقفل بـlockForUpdate) ──
  S('قفل: الإرسال ينتظر صفَّ الصنف', 'admin_a', [{ ...post(`${L(9003)}/dispatch`), hold: 'select id from products where id = 1 for update' }]),
  S('قفل: الإرسال يقرأ تكلفة الصنف بعد القفل', 'admin_a', [{ ...post(`${L(9003)}/dispatch`), hold: 'update products set cost = 2.5 where id = 1' }]),
  S('قفل: الإرسال ينتظر صفَّ السند', 'admin_a', [{ ...post(`${L(9003)}/dispatch`), hold: 'select id from branch_transfers where id = 9003 for update' }]),
  S('قفل: الاستلام ينتظر صفَّ الصنف', 'admin_a', [{ ...post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } }), hold: 'select id from products where id = 1 for update' }]),
  S('قفل: الاعتماد ينتظر صفَّ السند', 'admin_a', [{ ...post(`${L(9001)}/approve`, { self_approve: true }), hold: 'select id from branch_transfers where id = 9001 for update' }]),
  // ── تزامن ──
  S('تزامن: ضغطتان على إرسال', 'admin_a', [{ parallel: [post(`${L(9003)}/dispatch`), post(`${L(9003)}/dispatch`)] }]),
  S('تزامن: ضغطتان على اعتماد', 'admin_a', [{ parallel: [post(`${L(9001)}/approve`, { self_approve: true }), post(`${L(9001)}/approve`, { self_approve: true })] }]),
  // ── بوّابة الباقة (CheckPlanFeature): الاعتمادُ والتجهيزُ والإرسالُ والإنشاءُ تُرفض 403 بلا enterprise_transfers؛ الاستلامُ والرفضُ والإلغاءُ والتسويةُ تبقى مفتوحة ──
  ...(() => {
    const noPlan = [...setup, `update plans set capabilities = '${JSON.stringify(ALL.filter((x) => x !== 'enterprise_transfers'))}' where id = 1`]
    return [
      S('بلا باقة: store', 'admin_a', [post('/admin/inventory/transfers', items([1, 4], [2, 2]))], noPlan),
      S('بلا باقة: approve', 'admin_a', [post(`${L(9001)}/approve`)], noPlan),
      S('بلا باقة: prepare', 'admin_a', [post(`${L(9002)}/prepare`)], noPlan),
      S('بلا باقة: dispatch', 'admin_a', [post(`${L(9003)}/dispatch`)], noPlan),
      S('بلا باقة: receive يبقى مفتوحًا', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })], noPlan),
      S('بلا باقة: reject يبقى مفتوحًا', 'admin_a', [post(`${L(9001)}/reject`, { reason: 'لا حاجة' })], noPlan),
      S('بلا باقة: cancel يبقى مفتوحًا', 'admin_a', [post(`${L(9001)}/cancel`, { reason: 'تراجع' })], noPlan),
      S('بلا باقة: resolve يبقى مفتوحًا', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'lost', quantity: 2, reason: 'تلف' })], noPlan, { normalise: mask }),
    ]
  })(),
]
