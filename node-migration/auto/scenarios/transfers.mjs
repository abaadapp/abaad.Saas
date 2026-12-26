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
  `insert into branch_transfers (id, business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, requested_by, requested_by_name, created_at, updated_at)
     values (9010, 2, 'TRF-009010', 'pending', 3, 4, 'ف٣', 'ف٤', 3, 'x', '2026-12-22 11:00:00', '2026-12-22 11:00:00')`,
]
const restricted = [...setup, `insert into branch_user (user_id, branch_id, created_at, updated_at) values (6, 2, now(), now())`]
// مديرٌ بقائمة صلاحيّات يدويّة تشمل الموافقة والإرسال والاستلام، ومُسنَدٌ إلى الفرع ٢ وحده (المصدرُ في السندات ١)
// قائمة المدير الافتراضيّة كلُّها + ما يلزم للموافقة والتسوية — فالقائمةُ اليدويّة تُغني عن الدور كلِّه فتُحذف منها بقيّةُ ما يفتح الشاشات
const ROLE_ACTIONS = JSON.parse(readFileSync(new URL('../../t4/data/constants.json', import.meta.url), 'utf8')).ACTION_ROLES
const SECTIONS = JSON.parse(readFileSync(new URL('../../t4/data/constants.json', import.meta.url), 'utf8')).SECTIONS
const managerPlus = [...new Set([...SECTIONS, ...Object.entries(ROLE_ACTIONS).filter(([, roles]) => roles.includes('manager')).map(([a]) => a), 'transfer.approve', 'transfer.resolve'])]
const ACTIONS = Object.keys(ROLE_ACTIONS).filter((a) => a.startsWith('transfer.'))
const SUPPLY = Object.keys(ROLE_ACTIONS).filter((a) => a.startsWith('supply.'))
const json = { headers: { Accept: 'application/json' }, xhr: false }
const may4 = (branch, more = [], less = []) => [...setup, `update users set permissions = '${JSON.stringify([...managerPlus, ...more].filter((a) => !less.includes(a)))}'::jsonb where id = 4`, ...(branch ? [`insert into branch_user (user_id, branch_id, created_at, updated_at) values (4, ${branch}, now(), now())`] : [])]
const without = (...less) => may4(0, [], less)
const third = [...setup, "insert into branches (id, business_id, name, created_at, updated_at) select 9399, 1, 'ثالث', now(), now()"] // فرعٌ ثالثٌ للمتجر: 3 للجار
const unlicensed = [...setup, `update plans set capabilities = '${JSON.stringify(ALL.filter((k) => k !== 'enterprise_transfers'))}'`]
const noBranch = [[9011, 'pending', 'null', 2], [9012, 'in_transit', 1, 'null']].flatMap(([id, status, a, b]) => [`insert into branch_transfers (id, business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, requested_by, requested_by_name, created_at, updated_at) values (${id}, 1, 'TRF-00${id}', '${status}', ${a}, ${b}, 'ذهب', 'ذهب', 5, 'x', '2026-12-22 11:00:00', '2026-12-22 11:00:00')`,
  `insert into branch_transfer_lines (id, business_id, branch_transfer_id, product_id, product_name, sku, requested_qty, approved_qty, sent_qty, created_at, updated_at) values (${id * 10}, 1, ${id}, 1, 'ورد', 'T3-ROSE', 1, ${status === 'pending' ? 'null, null' : '1, 1'}, now(), now())`])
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
  S('تزامن: ضغطتان على إرسال', 'admin_a', [{ parallel: [post(`${L(9003)}/dispatch`), post(`${L(9003)}/dispatch`)], anyFlash: true }]),
  S('تزامن: ضغطتان على اعتماد', 'admin_a', [{ parallel: [post(`${L(9001)}/approve`, { self_approve: true }), post(`${L(9001)}/approve`, { self_approve: true })], anyFlash: true }]),
  // ── ما كشفته c13/flip.mjs: كلُّ حارسٍ وحدُّ كميّةٍ وعزلُ متجرٍ له من يمرّ به وحده (كانت 137 طفرةً تنجو) ──
  // صلاحيّةٌ واحدةٌ تنقص: المديرُ بقائمته إلّا فعلًا، فيُردّ لأجله لا لأجل الفرع
  ...[['prepare', 9002, 'transfer.dispatch', {}], ['dispatch', 9003, 'transfer.dispatch', {}], ['receive', 9004, 'transfer.receive', { quantities: { 90040: 5, 90041: 3 } }], ['resolve', 9005, 'transfer.resolve', { line_id: 90050, kind: 'late', quantity: 1, reason: 'وصل' }], ['reject', 9001, 'transfer.approve', { reason: 'لا حاجة' }], ['cancel', 9003, 'transfer.approve', { reason: 'تراجع' }], ['cancel', 9001, 'transfer.approve', { reason: 'تراجع' }]]
    .map(([step, id, less, body]) => S(`${step} ${id} بلا ${less}`, 'manager_a', [post(`${L(id)}/${step}`, body), get(L(id))], without(less))),
  S('store بلا transfer.create', 'manager_a', [post('/admin/inventory/transfers', items([1, 4]))], without('transfer.create')),
  // والفرعُ وحده يمنع
  ...[['prepare', 9002, {}], ['cancel', 9002, { reason: 'تراجع' }], ['reject', 9001, { reason: 'لا حاجة' }], ['resolve', 9005, { line_id: 90050, kind: 'late', quantity: 1, reason: 'وصل' }]].flatMap(([step, id, body]) => [1, 2, 9399].map((b) => S(`${step} ${id} مسنَدًا إلى ${b}`, 'manager_a', [post(`${L(id)}/${step}`, body)], [...third, ...may4(b).slice(setup.length)]))),
  S('store مسنَدًا إلى فرعٍ ثالث', 'manager_a', [post('/admin/inventory/transfers', items([1, 4]))], [...third, ...may4(9399).slice(setup.length)]), S('store مسنَدًا إلى المستلم', 'manager_a', [post('/admin/inventory/transfers', items([1, 4]))], may4(2)),
  S('المالكُ مسنَدًا إلى غير المصدر', 'admin_a', [post(`${L(9008)}/approve`)], [...setup, 'insert into branch_user (user_id, branch_id, created_at, updated_at) values (3, 2, now(), now())']),
  S('مسنَدًا إلى فرعٍ حُذف', 'manager_a', [post(`${L(9001)}/approve`), get(L(9001)), get('/admin/inventory/transfers')], [...may4(1), 'update branches set deleted_at = now() where id = 1']), S('المصدرُ حُذف ولا إسناد', 'manager_a', [post(`${L(9001)}/approve`), post(`${L(9002)}/prepare`)], [...may4(0), 'update branches set deleted_at = now() where id = 1']),
  // المعلَّقُ يلغيه صاحبُه بلا صلاحية اعتماد، والمعتمدُ لا
  S('cancel معلّقٌ يلغيه طالبُه', 'manager_a', [post(`${L(9008)}/cancel`, { reason: 'تراجع' })]), S('cancel معتمدٌ طلبه هو', 'manager_a', [post(`${L(9002)}/cancel`, { reason: 'تراجع' })]),
  // من يرى: viewAll، والمسنَدُ إلى فرعٍ ثالث، وغيرُ المسنَد
  ...[['viewAll مسنَدًا إلى ثالث', [...third, ...may4(9399, ['transfer.viewAll']).slice(setup.length)]], ['مسنَدًا إلى ثالث', [...third, ...may4(9399).slice(setup.length)]], ['بلا إسناد', may4(0)], ['مسنَدًا إلى المستلم', may4(2)]].map(([n, s]) => S(`index وshow ${n}`, 'manager_a', [get('/admin/inventory/transfers'), get(L(9004)), get(L(9011)), get(L(9012))], [...s, ...noBranch])),
  S('أبوابُ السند بلا فرعيه', 'admin_a', [get(L(9011)), get(L(9012)), get('/admin/inventory/transfers')], [...setup, ...noBranch]), S('approve سندٌ بلا مصدر', 'manager_a', [post(`${L(9011)}/approve`), post(`${L(9012)}/receive`, { quantities: { 90120: 1 } })], [...may4(1), ...noBranch]),
  // بابُ القسم: من لا فعلَ له فيه، والباقةُ التي لا تفتحه (بسندٍ قديم وبلا سند)
  S('بلا أيّ فعل', 'manager_a', [get('/admin/inventory/transfers'), get(L(9004)), get('/admin/inventory/transfers/products?q=T3', json), post('/admin/inventory/transfers', items([1, 4]))], without(...ACTIONS)),
  ...['admin_a', 'manager_a'].map((a) => S(`باقةٌ بلا التحويلات ${a}`, a, [get('/admin/inventory/transfers'), get(L(9001)), post(`${L(9008)}/approve`), post(`${L(9002)}/prepare`), post(`${L(9003)}/dispatch`), post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } }), post(`${L(9001)}/reject`, { reason: 'لا حاجة' }), post('/admin/inventory/transfers', items([1, 4]))], unlicensed)),
  S('باقةٌ بلا التحويلات ولا سند', 'admin_a', [get('/admin/inventory/transfers'), get('/admin/inventory/transfers/products?q=T3', json)], [...unlicensed, 'delete from branch_transfers where business_id = 1']),
  // الكميّات: المالكُ يعتمد طلبَ غيره فيبلغ الحدود (كانت كلُّها تُردّ لأنّه صاحبُ الطلب)
  ...[['بكميّات', { 90080: 2, 90081: 0 }], ['سطرٌ واحد', { 90080: 1 }], ['كلُّها صفر', { 90080: 0, 90081: 0 }], ['فوق المطلوب', { 90080: 99 }], ['واحدةٌ بقيت', { 90080: 1, 90081: 0 }]].map(([n, quantities]) => S(`approve طلبَ غيره ${n}`, 'admin_a', [post(`${L(9008)}/approve`, { quantities })])),
  S('dispatch فوق المعتمد', 'admin_a', [post(`${L(9003)}/dispatch`, { quantities: { 90030: 99 } })]), S('dispatch سطرٌ صفر', 'admin_a', [post(`${L(9003)}/dispatch`, { quantities: { 90030: 0 } })]), S('dispatch واحدةٌ فقط', 'admin_a', [post(`${L(9003)}/dispatch`, { quantities: { 90030: 1, 90031: 0 } })]),
  S('receive صفرٌ في سطر', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 0, 90041: 3 } })]), S('receive لا شيء', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 0, 90041: 0 } })]),
  ...['late', 'returned', 'lost'].map((kind) => S(`resolve واحدةٌ من اثنتين ${kind}`, 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind, quantity: 1, reason: 'وصل' }), get(L(9005))], setup, { normalise: mask })),
  S('resolve على مرّتين يُغلقه', 'admin_a', [1, 2].map(() => post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'late', quantity: 1, reason: 'وصل' }))),
  S('receive سطران لصنفٍ واحد', 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })], [...setup, 'update branch_transfer_lines set product_id = 1 where id = 90041', 'delete from branch_stocks where product_id = 1']),
  // الصنفُ حُذف، أو لمتجرٍ آخر، أو بلا رقم
  ...[['حُذف', 'update products set deleted_at = now() where id = 1'], ['لمتجرٍ آخر', 'update branch_transfer_lines set product_id = (select min(id) from products where business_id = 2) where branch_transfer_id between 9001 and 9008 and product_id = 1'], ['بلا رقم', 'update branch_transfer_lines set product_id = null where branch_transfer_id between 9001 and 9008 and product_id = 1'], ['أمانةٌ لبوتيك', "update products set boutique_id = (select min(id) from boutiques) where id = 1"]].flatMap(([n, sql]) => [
    S(`صنفٌ ${n}: dispatch`, 'admin_a', [post(`${L(9003)}/dispatch`)], [...setup, sql]), S(`صنفٌ ${n}: dispatch بلا كميّته`, 'admin_a', [post(`${L(9003)}/dispatch`, { quantities: { 90030: 0 } })], [...setup, sql]), S(`صنفٌ ${n}: receive`, 'admin_a', [post(`${L(9004)}/receive`, { quantities: { 90040: 5, 90041: 3 } })], [...setup, sql]),
    ...['late', 'returned', 'lost'].map((kind) => S(`صنفٌ ${n}: resolve ${kind}`, 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind, quantity: 2, reason: 'سببٌ' })], [...setup, sql], { normalise: mask })), S(`صنفٌ ${n}: الشاشتان`, 'admin_a', [get('/admin/inventory/transfers'), get(L(9005)), get(L(9001))], [...setup, sql])]),
  // الإنشاء
  ...[['فرعُ الجار', { ...items([1, 4]), to_branch_id: 3 }], ['فرعٌ لا وجود له', { ...items([1, 4]), from_branch_id: 99999 }], ['صنفُ الجار', { ...items([1, 1]), items: [{ product_id: '{{theirs}}', quantity: 1 }] }], ['صنفٌ لا وجود له', items([999999, 1])], ['صنفٌ بوصفة', { ...items([1, 1]), items: [{ product_id: '{{recipe}}', quantity: 1 }] }], ['كميّةٌ صفر', items([1, 0])], ['بلا أصناف', items()], ['ملاحظاتٌ ومسؤول', { ...items([1, 4]), notes: '  عاجل ', responsible_user_id: 4 }], ['مسؤولٌ من الجار', { ...items([1, 4]), responsible_user_id: 15 }], ['مسؤولٌ لا وجود له', { ...items([1, 4]), responsible_user_id: 99999 }], ['مسؤولٌ صفر', { ...items([1, 4]), responsible_user_id: 0 }], ['مسؤولٌ حُذف', { ...items([1, 4]), responsible_user_id: 14 }]]
    .map(([n, body]) => S(`store ${n}`, 'admin_a', [post('/admin/inventory/transfers', body)], [...setup, 'update users set deleted_at = now() where id = 14'], { vars: { theirs: 'select min(id) from products where business_id = 2 and deleted_at is null', recipe: "select id from products where sku = 'T5-RECIPE'" } })),
  S('store فرعٌ حُذف', 'admin_a', [post('/admin/inventory/transfers', items([1, 4]))], [...setup, 'update branches set deleted_at = now() where id = 2']),
  S('store وينفَّذ بتأكيد', 'admin_a', [post('/admin/inventory/transfers', { ...items([1, 4], [2, 2]), execute: true, self_approve: true })]), S('store وينفَّذ والرصيدُ ناقص', 'admin_a', [post('/admin/inventory/transfers', { ...items([1, 999999]), execute: true, self_approve: true })]), S('store وينفّذه مدير', 'manager_a', [post('/admin/inventory/transfers', { ...items([1, 4]), execute: true, self_approve: true })]),
  S('store مفتاحٌ عند الجار', 'admin_a', [post('/admin/inventory/transfers', { ...items([1, 4]), client_key: 'k1' })], [...setup, "update branch_transfers set client_key = 'k1' where id = 9010"]),
  S('store والترقيمُ من السجلّ القديم', 'admin_a', [post('/admin/inventory/transfers', items([1, 4]))], [...setup, ...[[1, 12345], [2, 99999]].map(([b, n]) => `insert into stock_transfers (business_id, from_branch_name, to_branch_name, product_id, number, quantity, transferred_at) values (${b}, 'أ', 'ب', (select min(id) from products where business_id = ${b}), 'TRF-0${n}', 1, now())`)]),
  S('قفل: الإنشاءُ ينتظر صفَّ المتجر', 'admin_a', [{ ...post('/admin/inventory/transfers', items([1, 4])), hold: 'select id from businesses where id = 1 for no key update' }]), S('قفل: التنفيذُ ينتظر رفَّ الصنف قبل المتجر', 'admin_a', [{ ...post('/admin/inventory/transfers', { ...items([1, 4]), execute: true, self_approve: true }), hold: 'select id from branch_stocks where product_id = 1 for update' }]),
  // القراءة بمرشّحاتها
  ...['?status=', '?status[]=pending', '?branch=0', '?branch=abc', '?branch=2', '?branch=3', '?q=', '?q=0', '?q=%25', '?q=TRF-009004', '?q=بالبيسة', '?q=لا-شيء', '?from=abc', '?from=2026-12-22', '?from=2026-12-23', '?to=2026-12-21', '?to=2026-12-22', '?to[]=x', '?from=2026-1-1', '?per_page=2', '?per_page=2&page=2', '?per_page=2&page=abc', '?per_page=2&page=99', '?per_page=0', '?per_page=abc', '?per_page=', '?per_page=500', '?page=2', '?x=1']
    .map((q) => S('index ' + q, 'admin_a', [get('/admin/inventory/transfers' + q)])),
  ...['', '?q=', '?q=0', '?q=%25', '?q=T5-', '?q=ورد', '?branch=1', '?branch=abc&q=T3', '?ids=', '?ids=1,1,2', '?ids=abc', '?ids=0,-1', '?ids=1&q=BAISA', '?ids={{theirs}}', '?q=T5-RECIPE', '?q=T3-SERVICE', '?q=T5-NOBRANCH&branch=1'].map((q) => S('products ' + q, 'admin_a', [get('/admin/inventory/transfers/products' + q, json)], setup, { vars: { theirs: 'select min(id) from products where business_id = 2' } })),
  S('index ولا شيءَ في الطريق', 'admin_a', [get('/admin/inventory/transfers')], [...setup, 'delete from branch_transfers where id in (9004, 9005)']), S('index وسطرٌ وصل كلُّه', 'admin_a', [get('/admin/inventory/transfers')], [...setup, 'delete from branch_transfers where id = 9004']),
  ...[9001, 9002, 9003, 9005, 9006, 9007].flatMap((id) => ['admin_a', 'manager_a'].map((a) => S(`show ${id} ${a}`, a, [get(L(id))]))),
  S('show سندُ طلب تزويد', 'admin_a', [get(L(9001))], [...setup, "insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, created_at, updated_at) values (9801, 1, 'SUP-009801', 2, 'طالب', 'approved', now(), now())", 'update branch_transfers set branch_supply_request_id = 9801, notes = \'عاجل\', responsible_user_id = 4 where id = 9001']),
  S('resolve بفترةٍ مقفلة JSON', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'lost', quantity: 2, reason: 'تلف' }, json)], [...setup, "insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', '2099-12-31', now(), now())"], { normalise: mask }),
  S('resolve فُقد إنجليزيًّا ولا حسابات', 'admin_a', [post(`${L(9005)}/resolve`, { line_id: 90050, kind: 'lost', quantity: 2, reason: 'lost' })], [...setup, "update users set locale = 'en' where id = 3", 'delete from expenses where business_id = 1', 'delete from journal_lines where journal_entry_id in (select id from journal_entries where business_id = 1)', 'delete from journal_entries where business_id = 1', 'delete from journal_lines where account_id in (select id from accounts where business_id = 1)', 'delete from accounts where business_id = 1'], { normalise: mask }),
  // طلبُ تزويدٍ يُعتمد فيولد سندُه معتمدًا
  S('store وباقةٌ بلا التحويلات ولها سندٌ قديم', 'admin_a', [post('/admin/inventory/transfers', items([1, 4]))], unlicensed),
  S('index ?q=0 ورقمٌ بلا صفر', 'admin_a', [get('/admin/inventory/transfers?q=0')], [...setup, "update branch_transfers set number = 'TRF-X' || (id - 9000) where business_id = 1"]),
  S('products أكثر من عشرين رقمًا', 'admin_a', [get('/admin/inventory/transfers/products?ids=' + Array.from({ length: 90 }, (_, i) => i + 1).join(','), json)]),
  S('سندٌ من طلب تزويد ومعتمدُه لا يُنشئ تحويلًا', 'manager_a', [post('/admin/inventory/supply/9802/approve', { supply: { 98020: { source_branch_id: 1, quantity: 2 } } })], [...may4(0, SUPPLY, ['transfer.create']), "insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, notes, requested_by, requested_by_name, created_at, updated_at) values (9802, 1, 'SUP-009802', 2, 'طالب', 'pending', 'عاجل', 3, 'مالك', now(), now())", "insert into branch_supply_request_lines (id, business_id, branch_supply_request_id, product_id, product_name, sku, requested_qty, created_at, updated_at) values (98020, 1, 9802, 1, 'ورد', 'T3-ROSE', 3, now(), now())"]),
  S('سندٌ من طلب تزويد وباقةٌ بلا التحويلات', 'admin_a', [post('/admin/inventory/supply/9802/approve', { supply: { 98020: { source_branch_id: 1, quantity: 2 } } })], [...unlicensed, "insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, notes, requested_by, requested_by_name, created_at, updated_at) values (9802, 1, 'SUP-009802', 2, 'طالب', 'pending', 'عاجل', 4, 'مدير', now(), now())", "insert into branch_supply_request_lines (id, business_id, branch_supply_request_id, product_id, product_name, sku, requested_qty, created_at, updated_at) values (98020, 1, 9802, 1, 'ورد', 'T3-ROSE', 3, now(), now())"]),
  S('store بلا أيّ فعلٍ في التحويلات', 'manager_a', [post('/admin/inventory/transfers', items([1, 4])), get('/admin/inventory/transfers')], without(...ACTIONS)),
  S('store بلا أيّ فعلٍ ولا طلبِ تزويد', 'manager_a', [post('/admin/inventory/transfers', items([1, 4])), post('/admin/inventory/transfers', {}), get('/admin/inventory/transfers')], without(...ACTIONS, 'supply.create')),
  S('سندٌ من طلب تزويد', 'admin_a', [post('/admin/inventory/supply/9802/approve', { supply: { 98020: { source_branch_id: 1, quantity: 2 } } })], [...setup, "insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, notes, requested_by, requested_by_name, created_at, updated_at) values (9802, 1, 'SUP-009802', 2, 'طالب', 'pending', 'عاجل', 4, 'مدير', now(), now())", "insert into branch_supply_request_lines (id, business_id, branch_supply_request_id, product_id, product_name, sku, requested_qty, created_at, updated_at) values (98020, 1, 9802, 1, 'ورد', 'T3-ROSE', 3, now(), now())"]),
]
