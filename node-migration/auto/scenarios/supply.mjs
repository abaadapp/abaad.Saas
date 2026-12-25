import { readFileSync } from 'node:fs'
// طلبات تزويد الفروع (SupplyRequestController + BranchSupply): كلّ مرحلة وكلّ رفض، على النظامين، بمقارنة قاعدة البيانات كاملةً (الطلبات والأسطر والسندات المكتوبة والسجلّ وختم المتجر).
const ALL = ['reports_advanced', 'custom_permissions', 'loyalty', 'whatsapp', 'website', 'marketing_tools', 'integrations', 'enterprise_transfers', 'enterprise_replenishment', 'enterprise_branch_analytics', 'enterprise_weekly_report', 'enterprise_alerts']
const TS = "'2026-12-22 11:00:00'"
// id, status, branch, requested_by, by-name, decided?
const R = (id, status, o = {}) => ({ id, status, branch: 2, by: 4, name: 'مستخدم manager_a', ...o })
const reqs = [
  R(9101, 'pending'),
  R(9102, 'pending', { by: 3, name: 'مستخدم admin_a' }),
  R(9103, 'approved', { decided: true }),
  R(9104, 'rejected', { decided: true, reason: 'لا حاجة' }),
  R(9105, 'cancelled', { decided: true, reason: 'تراجع' }),
  R(9106, 'pending', { branch: 1 }),
]
const sqlFor = (r) => {
  const out = [`insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, requested_by, requested_by_name, decided_by, decided_by_name, decided_at, decision_reason, created_at, updated_at)
    values (${r.id}, 1, 'SUP-${String(r.id).padStart(6, '0')}', ${r.branch}, 'فرع ${r.branch}', '${r.status}', ${r.by}, '${r.name}', ${r.decided ? 3 : 'null'}, ${r.decided ? "'مستخدم admin_a'" : 'null'}, ${r.decided ? "'2026-12-22 12:00:00'" : 'null'}, ${r.reason ? `'${r.reason}'` : 'null'}, ${TS}, ${TS})`]
  for (const [i, [pid, name, sku, qty]] of [[1, 'ورد أحمر (تجريبي)', 'T3-ROSE', 5], [2, 'شريط بالبيسة (تجريبي)', 'T3-BAISA', 3]].entries())
    out.push(`insert into branch_supply_request_lines (id, business_id, branch_supply_request_id, product_id, product_name, sku, requested_qty, approved_qty, source_branch_id, created_at, updated_at)
      values (${r.id * 10 + i}, 1, ${r.id}, ${pid}, '${name}', '${sku}', ${qty}, ${r.status === 'approved' ? qty : 'null'}, ${r.status === 'approved' ? 1 : 'null'}, ${TS}, ${TS})`)
  return out
}
const setup = [
  `update plans set capabilities = '${JSON.stringify(ALL)}' where id = 1`,
  ...reqs.flatMap(sqlFor),
  // رصيدُ الفرع الرئيسيّ للصنفين: يُنشئه النظامان كسولًا بكمّيّة الصنف بلا حركة إن غاب، فيُظهر فحصُ الرصيد فرقًا وهميًّا؛ نزرعه صراحةً كي لا يتوقّف على بقايا تشغيلٍ سابق
  `insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) select 1, 1, id, quantity, now(), now() from products where id in (1, 2) and not exists (select 1 from branch_stocks b where b.branch_id = 1 and b.product_id = products.id)`,
  // سندٌ كُتب للطلب المعتمد ٩١٠٣
  // الرقم التالي يُشتقّ من آخر صفٍّ بالمعرّف؛ فيجب أن يتقدّم المتسلسل بعد المعرّف المزروع وإلا تصادم سندان في اعتمادٍ بمصدرين
  `select setval('branch_transfers_id_seq', greatest(9181, (select last_value from branch_transfers_id_seq)))`,
  `insert into branch_transfers (id, business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, requested_by, requested_by_name, approved_by, approved_by_name, approved_at, branch_supply_request_id, created_at, updated_at)
     values (9181, 1, 'TRF-009181', 'approved', 1, 2, 'فرع 1', 'فرع 2', 4, 'مستخدم manager_a', 3, 'مستخدم admin_a', '2026-12-22 12:00:00', 9103, ${TS}, ${TS})`,
  `insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, requested_by, requested_by_name, created_at, updated_at)
     values (9110, 2, 'SUP-009110', 3, 'ف٣', 'pending', 3, 'x', ${TS}, ${TS})`,
  `insert into branches (id, business_id, name, created_at, updated_at) values (9201, 1, 'فرع ثالث', ${TS}, ${TS})`,
]
const perms = (list, branch) => [...setup, `update users set permissions = '${JSON.stringify(list)}'::jsonb where id = 4`, ...(branch ? [`insert into branch_user (user_id, branch_id, created_at, updated_at) values (4, ${branch}, ${TS}, ${TS})`] : [])]
const K = JSON.parse(readFileSync(new URL('../../t4/data/constants.json', import.meta.url), 'utf8'))
// القائمةُ اليدويّة تُغني عن الدور كلِّه: أقسامُ اللوحة + أفعالُ المدير الافتراضيّة + ما يلزم للموافقة
const base = [...new Set([...K.SECTIONS, ...Object.entries(K.ACTION_ROLES).filter(([, r]) => r.includes('manager')).map(([a]) => a)])]
const approver = [...base, 'transfer.approve']
const noTransfers = [`update plans set capabilities = '${JSON.stringify(ALL.filter((x) => x !== 'enterprise_transfers'))}' where id = 1`]
const noSupply = [`update plans set capabilities = '${JSON.stringify(ALL.filter((x) => x !== 'enterprise_replenishment'))}' where id = 1`]
const L = (id) => `/admin/inventory/supply/${id}`
const post = (path, body = {}, extra = {}) => ({ method: 'POST', path, referer: '/admin/inventory/supply', body, ...extra })
const get = (path, extra = {}) => ({ method: 'GET', path, ...extra })
const S = (name, actor, steps, s = setup, more = {}) => ({ name: 'supply/' + name, actor, setup: s, steps, ...more })
const JSONH = { xhr: false, headers: { Accept: 'application/json' } }
const items = (b, ...x) => ({ branch_id: b, items: x.map(([product_id, quantity]) => ({ product_id, quantity })) })
const plan = (o) => ({ supply: Object.fromEntries(Object.entries(o).map(([id, [src, q]]) => [id, { source_branch_id: src, quantity: q }])) })
export default [
  // ── القراءات ──
  ...['admin_a', 'manager_a', 'inventory_a', 'accountant_a', 'sales_a', 'cashier_a'].flatMap((a) => [
    S(`index ${a}`, a, [get('/admin/inventory/supply')]),
    S(`show ${a}`, a, [get(L(9103))]),
  ]),
  S('index مرشّح الحالة', 'admin_a', [get('/admin/inventory/supply?status=pending')]),
  S('index مرشّح الفرع', 'admin_a', [get('/admin/inventory/supply?branch=1')]),
  S('index بحث برقم', 'admin_a', [get('/admin/inventory/supply?q=9102')]),
  S('index بحث بصنف', 'admin_a', [get('/admin/inventory/supply?q=البيسة&per_page=3&page=2')]),
  S('index مقيَّد بفرع', 'manager_a', [get('/admin/inventory/supply')], perms(base, 1)),
  S('index بلا باقة', 'admin_a', [get('/admin/inventory/supply')], [...setup, ...noSupply]),
  S('show طلب نشاط آخر', 'admin_a', [get(L(9110))]),
  S('show غير موجود', 'admin_a', [get(L(999999))]),
  S('show مقيَّد بفرع آخر', 'manager_a', [get(L(9102))], perms(base, 1)),
  S('show معتمد ومعه سند', 'admin_a', [get(L(9103))]),
  // ── الإنشاء ──
  S('store طلب (مدير)', 'manager_a', [post('/admin/inventory/supply', items(2, [1, 4], [2, 2]))]),
  S('store طلب (مالك)', 'admin_a', [post('/admin/inventory/supply', items(2, [1, 4]))]),
  S('store صنف مكرّر يُجمع', 'manager_a', [post('/admin/inventory/supply', items(2, [1, 2], [1, 3]))]),
  S('store مفتاح مكرّر', 'manager_a', [post('/admin/inventory/supply', { ...items(2, [1, 4]), client_key: 'k1' }), post('/admin/inventory/supply', { ...items(2, [1, 9]), client_key: 'k1' })]),
  S('store فرع غير موجود', 'admin_a', [post('/admin/inventory/supply', items(999999, [1, 4]))]),
  S('store فرع نشاط آخر', 'admin_a', [post('/admin/inventory/supply', items(3, [1, 4]))]),
  S('store بلا صلاحيّة', 'inventory_a', [post('/admin/inventory/supply', items(2, [1, 4]))]),
  S('store مقيَّد بفرع آخر', 'manager_a', [post('/admin/inventory/supply', items(2, [1, 4]))], perms(base, 1)),
  S('store صنف خدمة', 'manager_a', [post('/admin/inventory/supply', items(2, [6, 1]))]),
  S('store صنف غير موجود', 'manager_a', [post('/admin/inventory/supply', items(2, [999999, 1]))]),
  S('store بلا باقة', 'admin_a', [post('/admin/inventory/supply', items(2, [1, 4]))], [...setup, ...noSupply]),
  S('store تحقّق', 'manager_a', [post('/admin/inventory/supply', { branch_id: 2 })]),
  S('store تحقّق JSON', 'manager_a', [post('/admin/inventory/supply', { branch_id: 2 }, JSONH)]),
  S('store رفض JSON', 'inventory_a', [post('/admin/inventory/supply', items(2, [1, 4]), JSONH)]),
  // ── الاعتماد ──
  S('approve كامل من فرع واحد', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))]),
  S('approve فرعان مزوِّدان', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [9201, 3] }))]),
  S('approve كمّية جزئيّة وسطر صفر', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 2], 91011: [1, 0] }))]),
  S('approve كلّها صفر', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 0], 91011: [1, 0] }))]),
  S('approve أكثر من المطلوب', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 99], 91011: [1, 1] }))]),
  S('approve الفرع يزوّد نفسه', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [2, 5], 91011: [1, 3] }))]),
  S('approve بلا فرع مزوِّد', 'admin_a', [post(`${L(9101)}/approve`, { supply: { 91010: { quantity: 5 }, 91011: { source_branch_id: 1, quantity: 3 } } })]),
  S('approve فرع مزوِّد غير موجود', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [999999, 5], 91011: [1, 3] }))]),
  S('approve فرع نشاط آخر', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [3, 5], 91011: [1, 3] }))]),
  S('approve صاحبُه بنفسه بلا تأكيد', 'admin_a', [post(`${L(9102)}/approve`, plan({ 91020: [1, 5], 91021: [1, 3] }))]),
  S('approve صاحبُه بنفسه بتأكيد', 'admin_a', [post(`${L(9102)}/approve`, { ...plan({ 91020: [1, 5], 91021: [1, 3] }), self_approve: true })]),
  S('approve غير معلّق', 'admin_a', [post(`${L(9104)}/approve`, plan({ 91040: [1, 5], 91041: [1, 3] }))]),
  S('approve معتمد سابقًا', 'admin_a', [post(`${L(9103)}/approve`, plan({ 91030: [1, 5], 91031: [1, 3] }))]),
  S('approve بلا صلاحيّة', 'manager_a', [post(`${L(9102)}/approve`, plan({ 91020: [1, 5], 91021: [1, 3] }))]),
  S('approve بلا صلاحيّة (موظّف مخزون)', 'inventory_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))]),
  S('approve مدير بصلاحيّة', 'manager_a', [post(`${L(9102)}/approve`, plan({ 91020: [1, 5], 91021: [1, 3] }))], perms(approver)),
  S('approve مدير بصلاحيّة ومقيَّد بفرع غير المزوِّد', 'manager_a', [post(`${L(9102)}/approve`, plan({ 91020: [1, 5], 91021: [1, 3] }))], perms(approver, 2)),
  S('approve صاحبُ الطلب غير مالك', 'manager_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))], perms(approver)),
  S('approve بلا باقة نقل', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))], [...setup, ...noTransfers]),
  S('approve بلا باقة تزويد', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))], [...setup, ...noSupply]),
  S('approve طلب نشاط آخر', 'admin_a', [post(`${L(9110)}/approve`, plan({ 1: [1, 1] }))]),
  S('approve تحقّق', 'admin_a', [post(`${L(9101)}/approve`, {})]),
  S('approve تحقّق JSON', 'admin_a', [post(`${L(9101)}/approve`, {}, JSONH)]),
  S('approve رفض JSON', 'admin_a', [post(`${L(9101)}/approve`, plan({ 91010: [1, 99], 91011: [1, 1] }), JSONH)]),
  // ── الرفض والإلغاء ──
  S('reject (مالك)', 'admin_a', [post(`${L(9101)}/reject`, { reason: 'لا حاجة للفرع' })]),
  S('reject سبب قصير', 'admin_a', [post(`${L(9101)}/reject`, { reason: 'لا' })]),
  S('reject سبب مسافات', 'admin_a', [post(`${L(9101)}/reject`, { reason: '   ا   ' })]),
  S('reject غير معلّق', 'admin_a', [post(`${L(9103)}/reject`, { reason: 'متأخّر' })]),
  S('reject بلا صلاحيّة', 'manager_a', [post(`${L(9102)}/reject`, { reason: 'لا حاجة' })]),
  S('reject نشاط آخر', 'admin_a', [post(`${L(9110)}/reject`, { reason: 'لا حاجة' })]),
  S('reject تحقّق JSON', 'admin_a', [post(`${L(9101)}/reject`, {}, JSONH)]),
  S('cancel صاحبه (مدير)', 'manager_a', [post(`${L(9101)}/cancel`, { reason: 'تراجعتُ' })]),
  S('cancel غير صاحبه بلا صلاحيّة', 'manager_a', [post(`${L(9102)}/cancel`, { reason: 'تراجعتُ' })]),
  S('cancel (مالك)', 'admin_a', [post(`${L(9101)}/cancel`, { reason: 'تراجع المالك' })]),
  S('cancel غير معلّق', 'manager_a', [post(`${L(9103)}/cancel`, { reason: 'تراجعتُ' })]),
  S('cancel سبب قصير', 'manager_a', [post(`${L(9101)}/cancel`, { reason: 'ن' })]),
  S('cancel غير موجود', 'admin_a', [post(`${L(999999)}/cancel`, { reason: 'تراجعتُ' })]),
  // ── تزامن ──
  S('تزامن: ضغطتان على اعتماد', 'admin_a', [{ parallel: [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] })), post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))] }]),
  S('تزامن: اعتماد ورفض', 'admin_a', [{ parallel: [post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] })), post(`${L(9101)}/reject`, { reason: 'لا حاجة' })] }]),
  // سباقٌ حقيقيّ بين طلبين غيرُ حتميّ النتيجة؛ نثبّته بقفلٍ يُمسكه طرفٌ ثالث: الإلغاء يُنفَّذ والاعتماد معلَّق على صفّ الطلب، فيجب أن يُعيد الاعتماد قراءة الحالة بعد القفل
  // السباق الحقيقيّ يبقى: يفوز الإلغاء أو الاعتماد (نتيجتان مشروعتان)، وأيّ حالةٍ ثالثة تُفشل السيناريو؛ القفلُ نفسه مثبَتٌ بسيناريوَي hold التاليين
  S('تزامن: إلغاء واعتماد', 'admin_a', [{ parallel: [post(`${L(9101)}/cancel`, { reason: 'تراجع المالك' }), post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] }))] }], setup, { race: { classify: 'select status from branch_supply_requests where id = 9101', allowed: ['cancelled', 'approved'] } }),
  S('قفل: الاعتماد يعيد قراءة الحالة بعد إلغاءٍ سبقه', 'admin_a', [{ ...post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] })), hold: "update branch_supply_requests set status = 'cancelled', decision_reason = 'تراجع', decided_at = now() where id = 9101" }]),
  S('قفل: الاعتماد ينتظر صفَّ الطلب', 'admin_a', [{ ...post(`${L(9101)}/approve`, plan({ 91010: [1, 5], 91011: [1, 3] })), hold: 'select id from branch_supply_requests where id = 9101 for update' }]),
]
