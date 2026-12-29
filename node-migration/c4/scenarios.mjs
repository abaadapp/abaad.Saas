// C4 — سيناريوهات الكتابة (تصريحيّة). `as` الفاعل؛ `before` جملٌ تُهيّئ الحال على الجانبين؛ `probe` ما يُسأل عنه بعدها ممّا لا يظهر في فرق الجداول (الجلسات).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { crc32 } from 'node:zlib'
import { M, POC } from './lib.mjs'
const P = await M('permissions.ts')
const { TEMPLATES, CATALOG, PERMISSION_LIST_CAST } = (await M('constants.ts')).C, TYPES = Object.keys(TEMPLATES.TYPES)
/** ‎ZIP‎ بلا ضغط: ما يقرؤه ZipArchive وzipEntry */
const zip = (entries) => {
  const local = [], central = []; let at = 0
  for (const [name, text] of Object.entries(entries)) {
    const n = Buffer.from(name), data = Buffer.from(text), crc = crc32(data), h = Buffer.alloc(30), c = Buffer.alloc(46)
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26)
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42)
    local.push(h, n, data); central.push(c, n); at += 30 + n.length + data.length
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16)
  return Buffer.concat([...local, dir, end])
}
const FP = { ownerToManual: P.permissionsPlan({ id: 0, role: 'admin', permissions: null, permissions_known: '2027-01', flags: { inboxAvailable: true, boutiquesHold: false, closed: [] } }, 'admin', true, ['dashboard']).fingerprint, salesToCashier: P.permissionsChangeFingerprint(P.roleGrants('sales'), P.roleGrants('cashier')) }
const PASSWORD = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const SESSIONS = (uid) => `select count(*)::int as sessions from sessions where user_id = ${uid}`
const addonOf = (capability, code) => [`insert into subscription_addons (code, name, capability) values ('${code}', '${code}', '${capability}') on conflict do nothing`, `insert into business_addons (business_id, subscription_addon_id, quantity, source, starts_at) select 1, id, 2, 'grant', '2026-01-01' from subscription_addons where capability = '${capability}' order by id limit 1`]
const CAPPED = 'update plans set max_branches = (select count(*) from branches where business_id = 1 and deleted_at is null), max_employees = 1 where id = (select plan_id from businesses where id = 1)'
export const SHOP_KINDS = {
  'إضافةُ فروع': [CAPPED, ...addonOf(CATALOG.BRANCHES, 'c4_b'), ...addonOf('website', 'c4_w')],
  addons_v1: [CAPPED, "update businesses set pricing_policy = 'addons_v1' where id = 1", ...addonOf('website', 'c4_w')],
  'اتفاقٌ موقَّع': [CAPPED, `insert into subscription_agreements (business_id, features, limits, terms) values (1, '{"website":false,"loyalty":true,"enterprise_alerts":true}', '{"branches":{"mode":"limited","value":4},"employees":{"mode":"unlimited"}}', '{}')`],
}
export default function (id) {
  const S = [], add = (name, as, steps, more = {}) => S.push({ name, as, steps: [steps].flat(), ...more })
  const post = (path, body, more) => ({ path, body, ...more }), put = (path, body, more) => ({ method: 'PUT', path, body, ...more }), del = (path, more) => ({ method: 'DELETE', path, ...more })
  const en = "update users set locale = 'en'", B = '/admin/branches', E = '/admin/employees', J = '/admin/job-titles'

  const page = (path) => ({ method: 'GET', path }), spendRef = (ref) => `insert into expenses (business_id, reference, type, amount, spent_at, method) values (1, '${ref}', 'إيجار', 1, '2026-12-01', 'نقدي')`
  const own = (b = 1) => `insert into custom_alerts (id, business_id, type, message, section, metric, operator, threshold, active) values (900, ${b}, 'rule', 'م', 'orders', 'daily_sales', '>', 5, true)`
  // ── القراءة (تفصيلُها في pages.mjs؛ وهنا ما تحتاجه الطفرات) ──
  const get = (path) => ({ method: 'GET', path })
  for (const who of ['admin_a', 'c4_settings', 'c4_boutique']) add(`read/النشاط ${who}`, who, ['', '?q=بمبلغ', '?q=خصم_خاص&action=updated', '?page=2'].map((x) => get('/admin/activity' + x)))
  for (const who of ['admin_a', 'c4_hr', 'c4_mgr', 'c4_mgrview']) add(`read/الموظّفون ${who}`, who, [get(E), get(`${E}/create`), get(`${E}/${id.c4_sales}`), get(`${E}/${id.c4_sales}/edit`), get(`${E}/${id.c4_hr}/edit`), get(`${E}/${id.manager_a}/edit`), get(`${E}/${id.shopstaff}`), get(`${E}/${id.shopstaff}/edit`), get(`${E}/${id.super}`)])
  add('read/بوتيكٌ في المتجر', 'admin_a', [get(E), get(`${E}/create`), get(`${E}/${id.c4_sales}`)], { before: 'update businesses set boutiques_enabled = true' })
  add('read/أفرعٌ وملفٌّ شخصيّ', 'admin_a', [get(B), get('/profile'), get(`/admin/branch/${id.bdead}/switch`)])
  add('read/الفرع الحاليّ ليس من المتجر', 'admin_a', get(`${E}/create`), { session: { current_branch: id.bother } })

  // ── الفروع ──
  add('branch/إضافة', 'admin_a', post(B, { name: ' فرع جديد ', phone: '٩٩٨٨', address: '' }))
  add('branch/إضافة بالاسم وحده', 'c4_settings', post(B, { name: 'فرع' }))
  add('branch/اسم مكرّر', 'admin_a', post(B, { name: 'فرع للحذف' }))
  add('branch/اسم مكرّر بالإنجليزيّة', 'admin_a', post(B, { name: 'فرع للحذف', phone: 'x'.repeat(51), address: 'x'.repeat(256) }), { before: en })
  add('branch/اسم فرع محذوف يُعاد', 'admin_a', post(B, { name: 'فرع محذوف' }))
  add('branch/بلا اسم', 'admin_a', post(B, {}))
  add('branch/اسم ليس نصًّا', 'admin_a', post(B, { name: ['x'] }))
  add('branch/فوق حدّ الباقة', 'admin_a', post(B, { name: 'زائد' }), { before: 'update plans set max_branches = 3' })
  add('branch/فوق حدّ الباقة بالإنجليزيّة', 'admin_a', post(B, { name: 'زائد' }), { before: [en, 'update plans set max_branches = 1'] })
  add('branch/حدٌّ من الاتفاق', 'admin_a', post(B, { name: 'زائد' }), { before: `insert into subscription_agreements (business_id, limits) values (1, '{"branches":{"mode":"custom","value":3}}')` })
  add('branch/غير محدود من الاتفاق', 'admin_a', post(B, { name: 'زائد' }), { before: [`insert into subscription_agreements (business_id, limits) values (1, '{"branches":{"mode":"unlimited"}}')`, 'update plans set max_branches = 1'] })
  add('branch/نموذج HTML', 'admin_a', { path: B, form: { name: 'من نموذج', phone: ' 5 ' }, xhr: false, from: '/admin/branches' })
  add('branch/عميل JSON يُرفض 422', 'admin_a', post(B, { name: '' }, { headers: { Accept: 'application/json' } }))
  add('branch/تعديل بلا تغيير', 'admin_a', [put(`${B}/${id.b3}`, { name: 'فرع للحذف', phone: '99' })])
  add('branch/تعديل الهاتف وحده', 'admin_a', put(`${B}/${id.b3}`, { name: 'فرع للحذف', phone: '100', address: null }))
  add('branch/تغيير الاسم ينقل موظّفيه', 'admin_a', put(`${B}/${id.b2}`, { name: 'فرع باسم جديد' }), { before: `update users set branch = (select name from branches where id = ${id.b2}), deleted_at = case when id = ${id.c4_off} then now() end where id in (${id.c4_sales}, ${id.c4_off})` })
  add('branch/اسم فرع آخر', 'admin_a', put(`${B}/${id.b2}`, { name: 'فرع للحذف' }))
  add('branch/فرع الجار', 'admin_a', put(`${B}/${id.bother}`, { name: 'اختراق' }))
  add('branch/فرع محذوف لا يُعدَّل', 'admin_a', put(`${B}/${id.bdead}`, { name: 'x' }))
  add('branch/حذف يُبطل صندوقه ويعدّ من بقي بلا فرع', 'admin_a', del(`${B}/${id.b3}`))
  add('branch/حذف فرع بلا أجهزة ولا موظّفين', 'admin_a', del(`${B}/${id.b3}`), { before: [`delete from pos_devices where branch_id = ${id.b3}`, `delete from branch_user where branch_id = ${id.b3}`] })
  add('branch/حذف بالإنجليزيّة', 'admin_a', del(`${B}/${id.b3}`), { before: en })
  add('branch/حذف فرع فيه بضاعة', 'admin_a', del(`${B}/${id.b3}`), { before: `insert into branch_stocks (business_id, branch_id, product_id, quantity) select 1, ${id.b3}, id, 2.5 from products where business_id = 1 order by id limit 1` })
  add('branch/حذف فرع برصيد سالب', 'admin_a', del(`${B}/${id.b3}`), { before: `insert into branch_stocks (business_id, branch_id, product_id, quantity) select 1, ${id.b3}, id, -2 from products where business_id = 1 order by id limit 1` })
  add('branch/حذف فرع برصيدٍ موجبٍ وآخر سالب', 'admin_a', del(`${B}/${id.b3}`), { before: `insert into branch_stocks (business_id, branch_id, product_id, quantity) select 1, ${id.b3}, id, case when row_number() over (order by id) = 1 then 2 else -5 end from products where business_id = 1 order by id limit 2` })
  add('branch/آخر فرع لا يُحذف', 'admin_a', del(`${B}/${id.b3}`), { before: `update branches set deleted_at = now() where business_id = 1 and id <> ${id.b3}` })
  add('branch/حذف فرع الجار', 'admin_a', del(`${B}/${id.bother}`))
  add('branch/استعادة', 'admin_a', post(`${B}/${id.bdead}/restore`))
  add('branch/استعادة واسمُه مأخوذ', 'admin_a', post(`${B}/${id.bclash}/restore`))
  add('branch/استعادة فوق الحدّ', 'admin_a', post(`${B}/${id.bdead}/restore`), { before: 'update plans set max_branches = 3' })
  add('branch/استعادة فرع قائم', 'admin_a', post(`${B}/${id.b1}/restore`))
  add('branch/التبديل', 'admin_a', [{ method: 'GET', path: `/admin/branch/${id.b2}/switch` }, { method: 'GET', path: '/admin/employees/create' }, { method: 'GET', path: '/admin/branch/all/switch' }])
  add('branch/التبديل إلى فرع الجار', 'admin_a', { method: 'GET', path: `/admin/branch/${id.bother}/switch` })
  add('branch/التبديل زيارةً كاملة', 'admin_a', { method: 'GET', path: `/admin/branch/${id.b1}/switch`, xhr: false })
  add('branch/التبديل بنصّ', 'admin_a', { method: 'GET', path: '/admin/branch/abc/switch' })
  add('branch/كاشير لا يضيف', 'cashier_a', post(B, { name: 'x' }))
  add('branch/محاسب لا يضيف', 'accountant_a', post(B, { name: 'x' }))
  add('branch/بلا رمز CSRF', 'admin_a', post(B, { name: 'x' }, { csrf: false }))
  add('branch/ضيف بلا جلسة', null, post(B, { name: 'x' }, { as: null }))
  add('branch/خمسة معًا', 'admin_a', { parallel: [1, 2, 3, 4, 5].map((i) => post(B, { name: `متزامن ${i}` })) }, { anyOrder: true, before: 'update plans set max_branches = null' })

  // ── الوظائف ──
  add('title/إضافة', 'admin_a', post(J, { name: 'مشرف', role: 'sales', description: 'و' }))
  add('title/إضافة بلا دور', 'admin_a', post(J, { name: 'مشرف' }))
  add('title/اسم مكرّر', 'admin_a', post(J, { name: 'كاشير', role: 'cashier' }))
  add('title/اسم مكرّر بالإنجليزيّة', 'admin_a', post(J, { name: 'كاشير', role: 'admin' }), { before: en })
  add('title/اسم الجار مباح', 'admin_a', post(J, { name: 'وظيفة الجار' }))
  add('title/دور صاحب النشاط لا يُسند', 'admin_a', post(J, { name: 'x', role: 'admin' }))
  add('title/دورٌ يفتح ما لا أملك', 'c4_hr', post(J, { name: 'x', role: 'manager' }))
  add('title/دورٌ أملكه', 'c4_hr', post(J, { name: 'x', role: 'cashier' }))
  add('title/تعديل بالاسم ينقل حامليها', 'admin_a', put(`${J}/${id['t_كاشير']}`, { name: 'أمين صندوق', role: 'cashier' }))
  add('title/تعديل بلا دور يُبقيه', 'admin_a', put(`${J}/${id['t_محاسب']}`, { name: 'محاسب', description: null }))
  add('title/تعديل بلا تغيير', 'admin_a', put(`${J}/${id['t_محاسب']}`, { name: 'محاسب' }))
  add('title/رفع الدور فوق ما أملك', 'c4_hr', put(`${J}/${id['t_كاشير']}`, { name: 'كاشير', role: 'accountant' }))
  add('title/وظيفة الجار', 'admin_a', put(`${J}/${id['t_وظيفة الجار']}`, { name: 'x' }))
  add('title/حذف فارغة', 'admin_a', del(`${J}/${id['t_وظيفة فارغة']}`))
  add('title/حذف مستعملة', 'admin_a', del(`${J}/${id['t_كاشير']}`))
  add('title/حذف وظيفة الجار', 'admin_a', del(`${J}/${id['t_وظيفة الجار']}`))
  add('title/بلا قسم الموظّفين', 'c4_settings', del(`${J}/${id['t_وظيفة فارغة']}`))

  // ── الموظّفون: إضافة ──
  const hire = { name: 'جديد', login_username: 'new.one', job_title: 'كاشير' }
  add('hire/بكلمة مولَّدة', 'admin_a', post(E, hire))
  add('hire/بكلمة وفروع وهاتف', 'admin_a', post(E, { ...hire, login_username: ' NEW_2 ', password: 'secret123', phone: '99', branch: 'فرع', branches: [id.b2, id.b1, id.bother, id.bdead, String(id.b2)] }), { unordered: true }) // الفروعُ في Laravel بلا ORDER BY: ترتيبُ إدراجها ترتيبُ القرص
  add('hire/اسمٌ مأخوذ من محذوف', 'admin_a', post(E, { ...hire, login_username: 'Taken' }))
  add('hire/وظيفة غير موجودة', 'admin_a', post(E, { ...hire, job_title: 'وظيفة الجار' }))
  add('hire/مدخل فاسد', 'admin_a', post(E, { name: '', login_username: '-x', password: 'abc', basic_salary: 'x', branches: ['a'], hired_on: 'zz', permissions: 'x' }))
  add('hire/مدخل فاسد بالإنجليزيّة', 'admin_a', post(E, { login_username: 'a', password: 'abcdefgh', manual_permissions: true, left_on: '2026-01-01', hired_on: '2026-02-01' }), { before: en })
  add('hire/قائمة يدويّة', 'admin_a', post(E, { ...hire, manual_permissions: true, permissions: ['pos', 'orders', 'pos', 'order.edit'] }))
  add('hire/قائمة يدويّة ومفتاح مجهول', 'admin_a', post(E, { ...hire, manual_permissions: true, permissions: ['pos', 'root'] }))
  add('hire/قائمة يدويّة ليست في الباقة', 'admin_a', post(E, { ...hire, manual_permissions: 1, permissions: ['pos', 'orders'] }), { before: `update plans set capabilities = '["loyalty"]'` })
  add('hire/القائمة هي الدور نفسه بلا ميزة الباقة', 'admin_a', post(E, { ...hire, manual_permissions: 1, permissions: ['pos', 'dashboard'] }), { before: `update plans set capabilities = '["loyalty"]'` })
  add('hire/قائمة مرسلة بلا manual تُهمل', 'admin_a', post(E, { ...hire, manual_permissions: false, permissions: ['settings'] }))
  add('hire/منحُ وظيفةٍ فوق ما أملك', 'c4_hr', post(E, { ...hire, job_title: 'مدير فرع' }))
  add('hire/منحُ قسمٍ لا أملكه', 'c4_hr', post(E, { ...hire, manual_permissions: true, permissions: ['pos', 'finance', 'journal.reverse'] }))
  add('hire/منحُ قسمٍ لا أملكه بالإنجليزيّة', 'c4_hr', post(E, { ...hire, manual_permissions: true, permissions: ['pos', 'finance', 'journal.reverse'] }), { before: en })
  add('hire/منحُ ما أملك', 'c4_hr', post(E, { ...hire, manual_permissions: true, permissions: ['pos', 'employees'] }))
  add('hire/الراتب يُهمل ممّن لا يقرؤه', 'c4_hr', post(E, { ...hire, basic_salary: '500', hired_on: '2026-01-01', covered_by_art61: true }))
  add('hire/تاريخ وأعلام ممّن يقرؤها', 'admin_a', post(E, { ...hire, hired_on: '2026-3-5', left_on: '5 April 2026', covered_by_art61: '1', social_protection_covered: 0 }))
  add('hire/واتساب للموظّف', 'admin_a', post(E, { ...hire, whatsapp_inbox: 'reply', dashboard_money: true }))
  add('hire/واتساب ممّن لا يمنحه', 'c4_mgrview', post(E, { ...hire, whatsapp_inbox: 'view' }))
  add('hire/واتساب من مدير يردّ', 'c4_mgr', post(E, { ...hire, whatsapp_inbox: 'view' }))
  add('hire/واتساب غير متاح للمتجر', 'admin_a', post(E, { ...hire, whatsapp_inbox: 'view' }), { before: 'update businesses set whatsapp_enabled = false' })
  add('hire/واتساب قيمة مجهولة', 'admin_a', post(E, { ...hire, whatsapp_inbox: 'all' }))
  add('hire/الأرقام الماليّة من غير المالك', 'c4_admin2', post(E, { ...hire, job_title: 'كاشير', dashboard_money: true, manual_permissions: true, permissions: ['orders'] }))
  add('hire/فوق حدّ الموظّفين', 'admin_a', post(E, hire), { before: 'update plans set max_employees = 5' })
  add('hire/كاشير لا يضيف', 'cashier_a', post(E, hire))
  add('hire/اثنان بالاسم نفسه معًا', 'admin_a', { parallel: [post(E, { ...hire, password: 'secret123' }), post(E, { ...hire, password: 'secret123' })] }, { anyOrder: true, skip: 'سباق البريد الفريد' })

  // ── الموظّفون: تعديل ──
  const e = `${E}/${id.c4_sales}`, base = { name: 'موظف c4_sales', job_title: 'موظف مبيعات' }
  add('edit/الاسم والهاتف', 'admin_a', put(e, { ...base, name: 'اسم جديد', phone: '123', branch: null }))
  add('edit/بلا تغيير', 'admin_a', put(e, base))
  add('edit/اسم الدخول', 'admin_a', put(e, { ...base, login_username: 'Renamed' }))
  add('edit/اسم دخول مأخوذ', 'admin_a', put(e, { ...base, login_username: 'taken' }))
  add('edit/كلمة مرور تُنهي جلساته وتذاكره', 'admin_a', put(e, { ...base, password: 'secret123' }), { probe: SESSIONS(id.c4_sales) })
  add('edit/كلمة مرور لنفسي لا تُنهي جلستي', 'c4_owner2', put(`${E}/${id.c4_owner2}`, { name: 'أنا', job_title: 'مدير نشاط', password: 'secret123' }), { probe: SESSIONS(id.c4_owner2) })
  add('edit/تعطيل', 'admin_a', put(e, { ...base, status: false }), { probe: SESSIONS(id.c4_sales) })
  add('edit/تفعيل معطَّل', 'admin_a', put(`${E}/${id.c4_off}`, { name: 'موظف c4_off', job_title: 'كاشير', status: 1 }))
  add('edit/status فارغ يُعطِّل', 'admin_a', put(e, { ...base, status: null }), { probe: SESSIONS(id.c4_sales) })
  add('edit/تعطيل نفسي', 'c4_owner2', put(`${E}/${id.c4_owner2}`, { name: 'أنا', job_title: 'مدير نشاط', status: false }))
  add('edit/هدف وأرقام فارغة تصير صفرًا', 'admin_a', put(e, { ...base, monthly_target: '', basic_salary: null, allowances: '0.000', hired_on: '', left_on: null }))
  add('edit/هدف بأرقام عربيّة', 'admin_a', put(e, { ...base, monthly_target: '١٬٢٥٠٫٥' }))
  add('edit/تواريخ وأعلام', 'admin_a', put(e, { ...base, hired_on: '2026-01-01', left_on: '2026-02-01', covered_by_art61: 1, social_protection_covered: false }))
  add('edit/مغادرة قبل التعيين', 'admin_a', put(e, { ...base, hired_on: '2026-01-02', left_on: '2026-01-01' }))
  add('edit/تبديل الوظيفة يطلب التأكيد', 'admin_a', put(e, { ...base, job_title: 'محاسب' }))
  add('edit/تبديل الوظيفة يطلب التأكيد بالإنجليزيّة', 'admin_a', put(e, { ...base, job_title: 'محاسب' }), { before: en })
  add('edit/تبديل الوظيفة ببصمةٍ خاطئة', 'admin_a', put(e, { ...base, job_title: 'محاسب', permissions_change_confirmed: true, permissions_change_fingerprint: 'v1:x>y' }))
  add('edit/البصمة بلا تأكيد', 'admin_a', put(e, { ...base, job_title: 'كاشير', permissions_change_confirmed: false, permissions_change_fingerprint: FP.salesToCashier }))
  add('edit/تبديل الوظيفة مؤكَّدًا', 'admin_a', put(e, { ...base, job_title: 'كاشير', permissions_change_confirmed: true, permissions_change_fingerprint: FP.salesToCashier }))
  add('edit/قديمٌ يُختم بما كان يفتحه حين تُبدَّل وظيفته', 'admin_a', put(`${E}/${id.c4_hrold}`, { name: 'موظف c4_hrold', job_title: 'محاسب' }))
  add('edit/قائمة يدويّة جديدة تطلب التأكيد', 'admin_a', put(e, { ...base, manual_permissions: true, permissions: ['pos'] }))
  add('edit/تغيير القائمة اليدويّة', 'admin_a', put(`${E}/${id.c4_hr}`, { name: 'موظف c4_hr', job_title: 'كاشير', manual_permissions: true, permissions: ['pos', 'orders'] }))
  add('edit/القائمة نفسها بترتيبٍ آخر لا تُكتب', 'admin_a', put(`${E}/${id.c4_hrpay}`, { name: 'موظف c4_hrpay', job_title: 'كاشير', manual_permissions: true, permissions: ['settings', 'pos', 'payroll.view', 'employees', 'dashboard'] }))
  add('edit/العودة إلى الدور', 'admin_a', put(`${E}/${id.c4_hrpay}`, { name: 'موظف c4_hrpay', job_title: 'كاشير', manual_permissions: false }))
  add('edit/قائمة يدويّة ليست في الباقة', 'admin_a', put(`${E}/${id.c4_hrpay}`, { name: 'موظف c4_hrpay', job_title: 'كاشير', manual_permissions: true, permissions: ['pos', 'orders'] }), { before: `update plans set capabilities = '[]'` })
  add('edit/القائمة القائمة تُحفظ بلا ميزة الباقة', 'admin_a', put(`${E}/${id.c4_hrpay}`, { name: 'اسم', job_title: 'كاشير', manual_permissions: true, permissions: ['employees', 'payroll.view', 'pos', 'settings', 'dashboard'] }), { before: `update plans set capabilities = '[]'` })
  add('edit/المالك لا يفقد دوره', 'admin_a', put(`${E}/${id.c4_owner2}`, { name: 'موظف c4_owner2', job_title: 'كاشير' }))
  add('edit/وظيفة قديمة تبقى لصاحبها', 'admin_a', put(`${E}/${id.c4_admin2}`, { name: 'موظف c4_admin2', job_title: 'مدير نشاط', phone: '5' }))
  add('edit/الفروع', 'admin_a', put(e, { ...base, branches: [id.b1, id.bother] }))
  add('edit/الفروع تُفرَّغ', 'admin_a', put(e, { ...base, branches: [] }))
  add('edit/الفروع null', 'admin_a', put(e, { ...base, branches: null }))
  add('edit/المالك يغيّر فروعه', 'c4_owner2', put(`${E}/${id.c4_owner2}`, { name: 'موظف c4_owner2', job_title: 'مدير نشاط', branches: [id.b2] }))
  add('edit/حسابٌ فوقي', 'c4_hr', put(`${E}/${id.manager_a}`, { name: 'x', job_title: 'مدير فرع' }))
  add('edit/حسابٌ فوقي بالإنجليزيّة', 'c4_hr', put(`${E}/${id.manager_a}`, { name: 'x', job_title: 'مدير فرع' }), { before: en })
  add('edit/مساوٍ لي', 'c4_hr', put(`${E}/${id.cashier_a}`, { name: 'x', job_title: 'كاشير' }))
  add('edit/نفسي: وظيفتي', 'c4_hr', put(`${E}/${id.c4_hr}`, { name: 'x', job_title: 'مدير فرع' }))
  add('edit/نفسي: وظيفة أملك أقسامها', 'c4_admin2', put(`${E}/${id.c4_admin2}`, { name: 'x', job_title: 'كاشير' }))
  add('edit/نفسي: وظيفةٌ أدنى من وظيفتي', 'manager_a', put(`${E}/${id.manager_a}`, { name: 'x', job_title: 'كاشير' }))
  add('edit/نفسي: راتبي', 'c4_hrpay', put(`${E}/${id.c4_hrpay}`, { name: 'x', job_title: 'كاشير', basic_salary: '1' }))
  add('edit/نفسي: علم المكافأة', 'c4_hrpay', put(`${E}/${id.c4_hrpay}`, { name: 'x', job_title: 'كاشير', covered_by_art61: true }))
  add('edit/نفسي: صلاحياتي', 'c4_hr', put(`${E}/${id.c4_hr}`, { name: 'x', job_title: 'كاشير', manual_permissions: true, permissions: ['pos'] }))
  add('edit/نفسي: فروعي', 'c4_hr', put(`${E}/${id.c4_hr}`, { name: 'x', job_title: 'كاشير', branches: [id.b2] }))
  add('edit/نفسي: فروعي كما هي', 'c4_hr', put(`${E}/${id.c4_hr}`, { name: 'x', job_title: 'كاشير', branches: [id.b3, id.b1] }))
  add('edit/الراتب يُهمل ممّن لا يقرؤه', 'c4_hr', put(`${E}/${id.c4_off}`, { name: 'x', job_title: 'كاشير', basic_salary: 900, left_on: '2026-01-01' }))
  add('edit/واتساب يُمنح', 'admin_a', put(e, { ...base, whatsapp_inbox: 'view' }))
  add('edit/واتساب يُنزع', 'admin_a', put(`${E}/${id.c4_mgr}`, { name: 'موظف c4_mgr', job_title: 'مدير فرع', whatsapp_inbox: 'none' }))
  add('edit/واتساب للمالك', 'admin_a', put(`${E}/${id.c4_owner2}`, { name: 'x', job_title: 'مدير نشاط', whatsapp_inbox: 'view' }))
  add('edit/واتساب لنفسي', 'c4_mgr', put(`${E}/${id.c4_mgr}`, { name: 'x', job_title: 'مدير فرع', whatsapp_inbox: 'view' }))
  add('edit/الفروع تُكتب ولو رُفض واتساب بعدها', 'c4_mgrview', put(e, { ...base, branches: [id.b1], whatsapp_inbox: 'view' }))
  add('edit/الأرقام الماليّة', 'admin_a', put(e, { ...base, dashboard_money: 1 }))
  add('edit/الأرقام الماليّة null تُهمل', 'admin_a', put(e, { ...base, dashboard_money: null }))
  add('edit/الأرقام الماليّة للمالك', 'admin_a', put(`${E}/${id.c4_owner2}`, { name: 'x', job_title: 'مدير نشاط', dashboard_money: false }))
  add('edit/الأرقام الماليّة لنفسي', 'c4_owner2', put(`${E}/${id.c4_owner2}`, { name: 'x', job_title: 'مدير نشاط', dashboard_money: false }))
  add('edit/الأرقام الماليّة من غير المالك', 'manager_a', put(e, { ...base, dashboard_money: true }))
  add('edit/موظّف الجار', 'admin_a', put(`${E}/${id.shopstaff}`, { name: 'x', job_title: 'كاشير' }))
  add('edit/محذوف', 'admin_a', put(`${E}/${id.removed_a}`, { name: 'x', job_title: 'كاشير' }))
  add('edit/اثنان على الموظّف نفسه', 'admin_a', { parallel: [put(e, { ...base, phone: '1' }), put(e, { ...base, name: 'ب' }, { as: 'c4_owner2' })] }, { anyOrder: true, ignore: ['description', 'user_name', 'name'] })

  // ── الراتب المتوقَّع (PayrollAccruals::syncEmployee): صفوفُ المصروفات تُقارَن مع صفّ الموظّف ──
  const off = "insert into settings (key, value) values ('payroll_expense_mirror', '0')"
  const M0 = "date_trunc('month', now() at time zone 'Asia/Muscat')::date", keyOf = (u) => `'1:' || ${u} || ':' || to_char(${M0}, 'YYYY-MM')`
  const mirror = (u, more = {}) => { const r = { id: 950, business_id: 1, reference: "'EXP-2000'", type: "'رواتب'", amount: 100, spent_at: M0, due_date: M0, method: "'نقدي'", status: "'غير مدفوع'", payroll_key: keyOf(u), payroll_user_id: u, payroll_period: M0, payroll_basic: 100, employee_name: "'قديم'", ...more }; return `insert into expenses (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})` }
  const paid = (u, salary = 300) => `update users set basic_salary = ${salary}, allowances = 25.5 where id = ${u}`
  const sheet = (u, more = {}) => { const r = { id: 940, payroll_run_id: 930, user_id: u, employee_name: "'في المسيرة'", basic: 280, allowances: 20, overtime: 5, deductions: 10, net: 295, ...more }; return [`insert into payroll_runs (id, business_id, number, period) values (930, 1, 'PR-00001', ${M0})`, `insert into payroll_lines (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})`] }
  const salary = (o) => put(e, { ...base, ...o })
  add('pay/المرآة مطفأة: إضافة براتب', 'admin_a', post(E, { ...hire, basic_salary: '350.500', allowances: 20 }), { before: off })
  add('pay/المرآة مطفأة: تعديل الراتب', 'admin_a', salary({ basic_salary: '1,350.5', allowances: '٢٠' }), { before: off })
  add('pay/إضافة براتب', 'admin_a', post(E, { ...hire, basic_salary: '350.500', allowances: 20 }))
  add('pay/إضافة ببدلاتٍ وحدها بالإنجليزيّة', 'admin_a', post(E, { ...hire, allowances: '12.345' }), { before: [en, "insert into expense_types (business_id, name) values (1, 'رواتب')", spendRef('EXP-1999')] })
  add('pay/مرجعٌ بلا رقم', 'admin_a', post(E, { ...hire, basic_salary: 1 }), { before: spendRef('مرجع') })
  add('pay/تعديل راتبٍ له مصروف', 'admin_a', salary({ basic_salary: '400', allowances: '0' }), { before: [paid(id.c4_sales), mirror(id.c4_sales)] })
  add('pay/تعديل الاسم يبلغ المصروف', 'admin_a', salary({ name: 'اسم ثانٍ' }), { before: [paid(id.c4_sales), mirror(id.c4_sales)] })
  add('pay/الراتب إلى صفر يمحو مصروفه', 'admin_a', salary({ basic_salary: 0, allowances: null }), { before: [paid(id.c4_sales), mirror(id.c4_sales)] })
  add('pay/ما صُرف منه لا يُمسّ', 'admin_a', salary({ basic_salary: 999 }), { before: [paid(id.c4_sales), mirror(id.c4_sales, { payroll_paid: 50 })] })
  add('pay/والمحذوفُ لا يعود', 'admin_a', salary({ basic_salary: 999 }), { before: [paid(id.c4_sales), mirror(id.c4_sales, { deleted_at: 'now()' })] })
  add('pay/التعطيل يمحو غير المصروف', 'admin_a', post(`${e}/toggle`), { before: [paid(id.c4_sales), mirror(id.c4_sales)] })
  add('pay/التعطيل لا يمسّ مصروف غيره', 'admin_a', post(`${e}/toggle`), { before: [mirror(id.c4_off)] })
  add('pay/التعطيل يُبقي المصروف', 'admin_a', post(`${e}/toggle`), { before: [paid(id.c4_sales), mirror(id.c4_sales, { payroll_paid: 50 })] })
  add('pay/التفعيل يعيده', 'admin_a', post(`${E}/${id.c4_off}/toggle`), { before: paid(id.c4_off, 0.0004) })
  add('pay/التفعيل براتب', 'admin_a', post(`${E}/${id.c4_off}/toggle`), { before: paid(id.c4_off, 200) })
  add('pay/مصروفُ غيره لا يُمسّ', 'admin_a', salary({ basic_salary: 10 }), { before: [mirror(id.c4_off)] })
  add('pay/للشهر مسيرة: من سطرها لا من الراتب', 'admin_a', salary({ basic_salary: 999 }), { before: [paid(id.c4_sales), mirror(id.c4_sales), ...sheet(id.c4_sales)] })
  add('pay/للشهر مسيرة وصُرف بعضُها', 'admin_a', salary({ basic_salary: 999 }), { before: [paid(id.c4_sales), ...sheet(id.c4_sales, { paid_amount: 100, payment_method: "'تحويل'" })] })
  add('pay/للشهر مسيرة وصُرفت كلُّها', 'admin_a', salary({}), { before: [mirror(id.c4_sales, { payroll_paid: 20 }), ...sheet(id.c4_sales, { paid: true })] })
  add('pay/للشهر مسيرة ودفعةٌ بحسابها', 'admin_a', salary({}), { before: [...sheet(id.c4_sales, { paid_amount: 295 }), "insert into bank_accounts (id, business_id, label) values (60, 1, 'ب')", `insert into payroll_payments (business_id, payroll_run_id, payroll_line_id, amount, method, bank_account_id, paid_on) values (1, 930, 940, 295, 'تحويل', 60, ${M0})`] })
  add('pay/للشهر مسيرةٌ ليس فيها', 'admin_a', salary({ basic_salary: 999 }), { before: [mirror(id.c4_sales), ...sheet(id.c4_off)] })
  add('pay/اثنان على راتبٍ واحد', 'admin_a', { parallel: [salary({ basic_salary: 10 }), put(e, { ...base, basic_salary: 10 }, { as: 'c4_owner2' })] }, { anyOrder: true, ignore: ['user_name', 'description'] })

  // ── التعطيل وكلمة المرور ──
  add('toggle/تعطيل', 'admin_a', post(`${e}/toggle`), { probe: SESSIONS(id.c4_sales) })
  add('toggle/تفعيل', 'admin_a', post(`${E}/${id.c4_off}/toggle`))
  add('toggle/تفعيل موقوف', 'admin_a', post(`${E}/${id.suspended_a}/toggle`))
  add('toggle/تفعيل فوق الحدّ', 'admin_a', post(`${E}/${id.c4_off}/toggle`), { before: 'update plans set max_employees = 2' })
  add('toggle/تعطيل فوق الحدّ', 'admin_a', post(`${e}/toggle`), { before: 'update plans set max_employees = 2', probe: SESSIONS(id.c4_sales) })
  add('toggle/نفسي', 'admin_a', post(`${E}/${id.admin_a}/toggle`))
  add('toggle/فوقي', 'c4_hr', post(`${E}/${id.admin_a}/toggle`))
  add('toggle/المالك الآخر', 'admin_a', post(`${E}/${id.c4_owner2}/toggle`), { probe: SESSIONS(id.c4_owner2) })
  add('toggle/الجار', 'admin_a', post(`${E}/${id.shopstaff}/toggle`))
  add('toggle/مرّتين', 'admin_a', [post(`${e}/toggle`), post(`${e}/toggle`)])
  add('reset/موظّف', 'admin_a', post(`${e}/reset-password`), { probe: SESSIONS(id.c4_sales) })
  add('reset/نفسي', 'admin_a', post(`${E}/${id.admin_a}/reset-password`))
  add('reset/فوقي', 'c4_hr', post(`${E}/${id.admin_a}/reset-password`))
  add('reset/بلا قسم الموظّفين', 'c4_settings', post(`${e}/reset-password`))
  // ── سياسةُ كلمات المرور (PasswordPolicy) ──
  const mine = (who, more = {}) => put('/profile', { name: 'x', email: `${who}@poc.test`, current_password: PASSWORD, password: 'secret123', password_confirmation: 'secret123', ...more }), STAFF = { probe: SESSIONS(id.c4_sales) }
  add('passwords/من يملك الموظفين لا يعيد كلمة', 'c4_hr', post(`${e}/reset-password`), STAFF)
  add('passwords/ولا بالإنجليزيّة', 'c4_hrold', post(`${E}/${id.cashier_a}/reset-password`), { before: en })
  add('passwords/ولا يكتبها في النموذج، ويحفظ ما سواها', 'c4_hrold', [put(`${E}/${id.cashier_a}`, { name: 'كاشير', job_title: 'كاشير', password: 'secret123' }), put(`${E}/${id.cashier_a}`, { name: 'كاشير', job_title: 'كاشير' })])
  add('passwords/شريكٌ لا يعيد كلمةَ شريكه', 'admin_a', [post(`${E}/${id.c4_owner2}/reset-password`), put(`${E}/${id.c4_owner2}`, { name: 'شريك', job_title: 'مدير نشاط', password: 'secret123' })], { probe: SESSIONS(id.c4_owner2) })
  add('passwords/والجار', 'admin_a', post(`${E}/${id.shopstaff}/reset-password`))
  add('passwords/نفسُه وهو لا يغيّر كلمته', 'c4_hr', post(`${E}/${id.c4_hr}/reset-password`))
  for (const who of ['c4_hr', 'manager_a', 'sales_a', 'cashier_a']) add(`passwords/الملفّ ${who}`, who, [mine(who), { method: 'GET', path: '/profile' }], { probe: SESSIONS(id[who]) })
  add('passwords/الملفّ بفراغٍ يُحفظ', 'manager_a', mine('manager_a', { password: '', password_confirmation: '' }))
  add('passwords/صاحبُ النشاط: أجهزتُه الأخرى تخرج وهذا يبقى', 'c4_owner2', [mine('c4_owner2'), { method: 'GET', path: '/profile' }], { before: `insert into sessions (id, user_id, payload, last_activity) select 'c4own' || g, ${id.c4_owner2}, 'e30=', extract(epoch from now())::int from generate_series(1, 2) g`, probe: SESSIONS(id.c4_owner2) })
  add('passwords/ما ترسمه الشاشات', 'admin_a', [{ method: 'GET', path: e }, { method: 'GET', path: `${e}/edit` }, { method: 'GET', path: `${E}/${id.c4_owner2}` }, { method: 'GET', path: `${E}/${id.admin_a}/edit` }, { method: 'GET', path: '/profile' }])
  add('passwords/وما تراه من تملك القسم', 'c4_hr', [{ method: 'GET', path: e }, { method: 'GET', path: `${e}/edit` }, { method: 'GET', path: '/profile' }])
  add('passwords/ومديرُ المنصّة في ملفّه', 'super', [mine('super'), { method: 'GET', path: '/profile' }], { probe: SESSIONS(id.super) })
  add('passwords/المديرُ يضيف بلا كلمة: لا تُعرض له', 'c4_hr', [post(E, { ...hire, manual_permissions: true, permissions: ['pos'] }), page('/admin/employees/create')])
  add('passwords/ولا يكتبها', 'c4_hr', post(E, { ...hire, manual_permissions: true, permissions: ['pos'], password: 'secret123' }))
  add('passwords/ولا بالإنجليزيّة', 'c4_hr', [post(E, { ...hire, manual_permissions: true, permissions: ['pos'], password: 'secret123' }), post(E, { ...hire, manual_permissions: true, permissions: ['pos'] })], { before: en })
  add('passwords/وصاحبُ النشاط كما كان', 'admin_a', [page('/admin/employees/create'), post(E, { ...hire, password: 'secret123' }), post(E, { ...hire, login_username: 'second_one' })]) // الشاشةُ أوّلًا: بعد المولَّدة تعرضها، وهي عشوائيّةٌ في كلّ نظام
  const under = `update users set permissions = '["pos"]' where id = ${id.cashier_a}` // لا يفتح ما لا يفتحه المُعدِّل: فالردُّ للسياسة لا لـ«من فوقي»
  add('passwords/من دونه تمامًا: تُردّ الكلمة وحدها', 'c4_hr', [post(`${E}/${id.cashier_a}/reset-password`), put(`${E}/${id.cashier_a}`, { name: 'كاشير', job_title: 'كاشير', password: 'secret123' }), put(`${E}/${id.cashier_a}`, { name: 'كاشير آخر', job_title: 'كاشير' }), page(`${E}/${id.cashier_a}`), page(`${E}/${id.cashier_a}/edit`)], { before: under })

  // ── لا يبقى المتجرُ بلا صاحب نشاطٍ يعمل (PR #485) ──
  const twins = `delete from pos_till_tickets; update users set created_at = '2026-01-01 00:00:00', last_login_at = null, job_title = 'مدير نشاط' where id in (${id.admin_a}, ${id.c4_owner2})`, others = `${twins}; update users set status = 'معطل' where business_id = 1 and role = 'admin' and id not in (${id.admin_a}, ${id.c4_owner2})`, hold = 'select id from businesses where id = 1 for update'
  const [first, second] = ['admin_a', 'c4_owner2'], flip = (as, to) => post(`${E}/${id[to]}/toggle`, undefined, { as }), card = (as, to) => put(`${E}/${id[to]}`, { name: 'صاحب', job_title: 'مدير نشاط', status: '0' }, { as })
  const limit = (as, to) => put(`${E}/${id[to]}`, { name: 'صاحب', job_title: 'مدير نشاط', manual_permissions: '1', permissions: ['dashboard'], permissions_change_confirmed: '1', permissions_change_fingerprint: FP.ownerToManual }, { as })
  const LEFT = "select count(*)::int as n from users where business_id = 1 and role = 'admin' and status = 'نشط' and permissions is null and deleted_at is null", race = { anyOrder: true, said: true, probe: LEFT, ignore: ['name', 'email', 'user_name', 'description', 'password', 'remember_token', 'job_title', 'permissions_known', 'locale', 'avatar', 'phone'] }
  for (const [name, one, two] of [['زرٌّ وزرّ', flip, flip], ['بطاقةٌ وبطاقة', card, card], ['صلاحيّاتٌ وصلاحيّات', limit, limit]]) add(`owner/${name}`, first, { hold, parallel: [one(first, second), two(second, first)] }, { ...race, before: others })
  add('owner/بالإنجليزيّة', first, { hold, parallel: [flip(first, second), flip(second, first)] }, { ...race, before: [en, others] })
  add('owner/وثالثٌ يعمل', first, { hold, parallel: [flip(first, second), flip(second, first)] }, { ...race, before: twins })
  add('owner/تعطيلُ شريكٍ ويبقى الفاعل', first, flip(first, second), { before: others, probe: LEFT })
  add('owner/مديرٌ مقيَّد ليس صاحبًا', first, [flip(first, 'c4_admin2'), flip(first, 'c4_admin2')], { before: others.replace(`${id.c4_owner2})`, `${id.c4_owner2}, ${id.c4_admin2})`), probe: LEFT })

  // ── واتساب للموظّفين ──
  const levels = (o) => post(`${E}/whatsapp-inbox`, { levels: o })
  add('inbox/تغيير', 'admin_a', levels({ [id.c4_sales]: 'reply', [id.c4_mgr]: 'none', [id.c4_mgrview]: 'view' }), { unordered: true })
  add('inbox/بلا تغيير', 'admin_a', levels({ [id.c4_mgr]: 'reply' }))
  add('inbox/من مدير يردّ', 'c4_mgr', levels({ [id.cashier_a]: 'view' }))
  add('inbox/من مدير يشاهد', 'c4_mgrview', levels({ [id.cashier_a]: 'view' }))
  add('inbox/المالك', 'admin_a', levels({ [id.c4_owner2]: 'view' }))
  add('inbox/نفسي', 'c4_mgr', levels({ [id.c4_mgr]: 'none' }))
  add('inbox/الجار', 'admin_a', levels({ [id.shopstaff]: 'view' }))
  add('inbox/فوقي', 'c4_mgr', levels({ [id.c4_sales]: 'view' }), { before: `update users set permissions = '["business.export"]' where id = ${id.c4_sales}` })
  add('inbox/غير متاح', 'admin_a', levels({ [id.c4_sales]: 'view' }), { before: 'update businesses set whatsapp_enabled = false' })
  add('inbox/مفتاحٌ يبدأ برقم', 'admin_a', levels({ [`${id.c4_sales}abc`]: 'reply' }))
  add('inbox/مفتاحٌ بكسرٍ وفراغ', 'admin_a', levels({ [` ${id.c4_sales}.9`]: 'reply' }))
  add('inbox/مفتاحٌ ليس رقمًا وآخرُ فوق الحدّ', 'admin_a', [levels({ abc: 'view' }), levels({ '99999999999999999999': 'view' }), levels({ '9007199254740993': 'view' })])
  add('inbox/مدخل فاسد', 'admin_a', levels({ [id.c4_sales]: 'x' }))
  add('inbox/فارغ', 'admin_a', levels({}))

  // ── الإعدادات ──
  const G = '/admin/settings', set = (body, more) => post(G, body, more), kv = (o) => Object.entries(o).map(([k, v]) => `insert into settings (business_id, key, value) values (1, '${k}', '${v}')`)
  add('settings/بيانات النشاط', 'admin_a', set({ shop_name: 'اسم المتجر', shop_name_en: 'Shop', phone: '٩٩', email: 'a@b.om', address: null, cr_number: '123' }))
  add('settings/كلّ المفاتيح', 'admin_a', set({ vat_enabled: true, vat_rate: '٥', vat_number: 'OM1', tax_mode: 'inclusive', currency: 'omr', decimals: 3, symbol_pos: 'before', pay_cash: false, pay_card: 1, pay_transfer: '0', pay_credit: true, customer_alerts_enabled: 1, show_customer_notes_in_pos: 0, customer_sale_blocking_enabled: true, customer_block_manager_override: false, customer_birthdays_enabled: true, customer_birthday_pos_reminder: true, customer_birthday_reminder_days: '7', inv_prefix: 'INV-', inv_start: '100', staff_sees_performance: true, notify_new_order: true, notify_smart_alerts: false, notify_daily_summary: '1', notify_dormant_customers: 0 }))
  add('settings/ما حُفظ لا يُعاد كتابته', 'admin_a', set({ vat_rate: '5', decimals: 3, pay_cash: true, inv_prefix: '' }), { before: kv({ vat_rate: '5', decimals: '3', pay_cash: '1', inv_prefix: 'X' }) })
  add('settings/لا شيء', 'admin_a', set({}))
  add('settings/مفتاح مجهول يُهمل', 'admin_a', set({ grace_days: 99, pay_cash: true }))
  add('settings/خطأ يسمّي القسم', 'admin_a', set({ pay_cash: 'x', vat_rate: 120, currency: 'RIAL', email: 'no', shop_name: '' }))
  add('settings/خطأ يسمّي القسم بالإنجليزيّة', 'admin_a', set({ inv_prefix: 'a%', customer_birthday_reminder_days: 31, tax_mode: 'x' }), { before: en })
  add('settings/قفل يومٍ لم ينتهِ', 'admin_a', set({ books_closed_through: '2099-01-01', vat_filed_through: 'x' }))
  add('settings/قفل فترة', 'admin_a', set({ books_closed_through: '2026-10-31', vat_filed_through: '2026-09-30' }))
  add('settings/فتح فترة مقفلة', 'c4_books', set({ books_closed_through: '2026-08-31', vat_filed_through: null }), { before: kv({ books_closed_through: '2026-10-31', vat_filed_through: '2026-09-30' }) })
  add('settings/القفل بلا صلاحيته', 'c4_settings', set({ books_closed_through: '2026-10-31', pay_cash: true }))
  add('settings/التاريخ كما هو يمرّ بلا الصلاحية', 'c4_settings', set({ books_closed_through: '2026-10-31', vat_filed_through: '', pay_cash: true }), { before: kv({ books_closed_through: '2026-10-31' }) })
  add('settings/العملة الأساس', 'admin_a', set({ currency: 'aed' }), { before: "insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'OMR', 'ر.ع', 'ر.ع', 1, true, true), (1, 'USD', '$', '$', 2.6, false, true)" })
  add('settings/عملة بلا رمز معروف', 'admin_a', set({ currency: 'INR' }), { before: "insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'OMR', 'ر.ع', 'ر.ع', 1, true, true)" })
  add('settings/العملة عربيّة الأحرف', 'admin_a', set({ currency: 'ريا' }), { before: "insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'OMR', 'ر.ع', 'ر.ع', 1, true, true)" })
  add('settings/الاعتماد الثنائيّ', 'admin_a', set({ dual_approval_corrections: true }), { before: `update users set permissions = '["financialCorrection.approve"]' where id = ${id.c4_sales}` })
  add('settings/الاعتماد الثنائيّ ولا معتمِد غيره', 'admin_a', set({ dual_approval_corrections: true, pay_cash: true }), { before: [`update users set permissions = '[]' where business_id = 1 and id <> ${id.admin_a}`, `update users set permissions = '["financialCorrection.approve"]' where id = ${id.c4_off}`] })
  add('settings/الاعتماد الثنائيّ من غير المالك', 'manager_a', set({ dual_approval_corrections: '1' }))
  add('settings/الاعتماد الثنائيّ كما هو من غير المالك', 'manager_a', set({ dual_approval_corrections: '1' }), { before: kv({ dual_approval_corrections: '1' }) })
  add('settings/إطفاء الاعتماد الثنائيّ', 'admin_a', set({ dual_approval_corrections: 0 }), { before: kv({ dual_approval_corrections: '1' }) })
  add('settings/بلا قسم الإعدادات', 'accountant_a', set({ pay_cash: false }))
  add('settings/مديران معًا', 'admin_a', { parallel: [set({ pay_cash: true }), set({ pay_card: true }, { as: 'c4_owner2' })] }, { anyOrder: true })

  // ── التهيئة والمحذوفات ──
  add('setup/قراءة', 'admin_a', page('/admin/setup'))
  add('setup/قراءة ما نقص', 'c4_settings', page('/admin/setup'), { before: [en, "update businesses set name = 'متجري', phone = '9', address = ' ', logo = 'logos/a.png', created_at = '2026-01-01' where id = 1", "delete from settings where business_id = 1 and key = 'vat_enabled'", ...kv({ vat_number: 'OM1' })] })
  add('setup/قراءة بعد الإقرار', 'admin_a', page('/admin/setup'), { before: ["update businesses set name = 'متجري', identity_confirmed_at = now() where id = 1", ...kv({ vat_enabled: '0' })] })
  // لا قيدَ تفرّدٍ على settings: قراءةُ Laravel بـ‎pluck‎ يغلب فيها آخرُ صفّ، وبـ‎value()‎ أوّلُه
  const twice = (a, b) => [...kv(a), ...kv(b)]
  add('setup/مفتاحٌ بصفّين', 'admin_a', page('/admin/setup'), { before: [...twice({ vat_number: 'OM1' }, { vat_number: ' ' }), 'delete from settings where business_id = 1 and key = \'vat_enabled\'', ...twice({ vat_enabled: '0' }, { vat_enabled: '1' })] })
  add('settings/مفتاحٌ بصفّين', 'admin_a', set({ books_closed_through: '2026-10-31', dual_approval_corrections: false }), { before: twice({ books_closed_through: '2026-10-31', dual_approval_corrections: '0' }, { books_closed_through: '2026-08-31', dual_approval_corrections: '1' }) })
  add('setup/إقرار', 'admin_a', post('/admin/setup/confirm', {}))
  add('setup/إقرارُ اسمٍ مكانَ الاسم', 'admin_a', post('/admin/setup/confirm', {}), { before: "update businesses set name = 'My store' where id = 1" })
  add('setup/إقرارُ اسمٍ فارغ', 'admin_a', post('/admin/setup/confirm', {}), { before: [en, "update businesses set name = '  ' where id = 1"] })
  // الصفحةُ تعرض لحظةَ الحذف بالدقيقة: تُبذر من أوّل اليوم، وإلّا اختلفت إن عبرت المقارنةُ دقيقةً بين الجانبين
  const R = "(now() at time zone 'Asia/Muscat')", DAY = `date_trunc('day', ${R})`, spend = (n, more = {}) => { const r = { id: n, business_id: 1, reference: `'EXP-${n}'`, type: "'إيجار'", amount: 5.5, spent_at: `(${R})::date`, method: "'نقدي'", status: "'مدفوع'", deleted_at: `${DAY} - interval '${n - 899} hours'`, ...more }; return `insert into expenses (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})` }
  const entry = (n, expense, more = {}) => { const r = { id: n, business_id: 1, entry_date: "'2026-11-05'", description: "'ق'", sourceable_type: `'App\\Models\\Expense'`, sourceable_id: expense, number: `'JE-${n}'`, ...more }; return `insert into journal_entries (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})` }
  const TRASHED = [
    `update products set deleted_at = ${DAY} - interval '2 days 12 hours', quantity = 0 where id = (select min(id) from products where business_id = 1)`,
    `insert into activity_logs (business_id, user_name, action, subject_type, subject_id, description) select 1, 'حاذف', 'deleted', 'product', min(id), 'x' from products where business_id = 1`,
    `insert into products (id, business_id, name, quantity, deleted_at) values (900, 1, 'قديم بلا أثر', 0, '2026-01-01'), (901, 1, 'قديم له رصيد', 4, '2026-01-02'), (902, 2, 'صنف الجار', 0, now())`,
    `insert into customers (id, business_id, name, phone, points, deleted_at) values (900, 1, 'عميل', '9', 7, ${DAY} - interval '88 days 12 hours'), (901, 1, 'قديم', null, 0, '2026-01-01')`,
    spend(900, { description: "'وصف'" }), spend(901, { spent_at: "'2026-10-10'" }), spend(902, { spent_at: "'2026-10-10'", deleted_at: "'2026-01-01'" }), spend(903, { status: "'غير مدفوع'" }), spend(904, { method: "'قيد داخلي'", deleted_at: "'2026-01-03'" }), spend(905, { spent_at: "'2026-09-01'", payroll_key: "'1:1:x'" }), spend(906), spend(907, { spent_at: "'2026-08-01'" }), spend(908, { deleted_at: "'2026-01-04'" }),
    entry(900, 906), entry(901, 907, { reversed_at: 'now()' }), entry(902, 907, { reverses_id: 901, entry_date: "'2026-11-20'" }), entry(903, 908, { reversed_at: 'now()' }),
  ]
  add('trash/المالك', 'admin_a', page(`${G}/trash`), { before: TRASHED })
  // ما لا يُمحى لا يُخفى بانقضاء المهلة: عميلٌ له فاتورة، وصنفٌ مكوّنٌ في وصفة (#471)
  add('trash/قديمٌ لا يُمحى', 'admin_a', page(`${G}/trash`), { before: [
    `insert into customers (id, business_id, name, points, deleted_at) values (910, 1, 'له فاتورة', 0, '2026-01-01'), (911, 1, 'بلا مستند', 0, '2026-01-01')`, "insert into customer_invoices (business_id, customer_id) values (1, 910)",
    `insert into products (id, business_id, name, quantity, deleted_at) values (910, 1, 'مكوّن', 0, '2026-01-01'), (911, 1, 'ليس مكوّنًا', 0, '2026-01-01')`, 'insert into recipe_items (business_id, product_id, component_product_id, quantity) values (1, (select min(id) from products where business_id = 1), 910, 1)'] })
  add('trash/بفترةٍ مقفلة', 'admin_a', page(`${G}/trash`), { before: [...TRASHED, ...kv({ books_closed_through: '2026-10-31' })] })
  add('trash/بفترةٍ مقفلة وغير المالك', 'c4_settings', page(`${G}/trash`), { before: [...TRASHED, ...kv({ books_closed_through: '2026-10-31' })] })
  add('trash/بإقرارٍ مقدَّم وغير المالك', 'c4_settings', page(`${G}/trash`), { before: [...TRASHED, ...kv({ vat_filed_through: '2026-09-30' })] })
  add('trash/فارغة', 'admin_b', page(`${G}/trash`))

  // ── بوّابة العملاء (متجرُ الضبط هو 5) ──
  const O = `${G}/customer-portal`
  const link = (n, customer, more = {}) => { const r = { id: n, business_id: 5, customer_id: customer, token_hash: `'${String(n).padStart(64, 'a')}'`, nonce: `'${String(n).padStart(64, 'b')}'`, phone_hash: `'${String(n).padStart(64, 'c')}'`, created_at: "'2026-11-01 10:00:00'", ...more }; return `insert into customer_portal_links (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})` }
  const visit = (n, l, expires = '2099-01-01', more = 'null') => `insert into customer_portal_sessions (id, business_id, customer_id, link_id, token_hash, expires_at, revoked_at) select ${n}, 5, customer_id, id, '${String(n).padStart(64, 'd')}', '${expires}', ${more} from customer_portal_links where id = ${l}`
  // لحظاتُ البذور بتوقيت التطبيق: ‎now()‎ في psql بتوقيت الخادم فلا يعرفها المقارِن لحظةَ تشغيل
  const PORTAL = [`insert into customers (id, business_id, name, phone, contact_phone, deleted_at) values (700, 5, 'سالم', '٩٩٨٨٧٧٦٦', null, null), (701, 5, 'محذوف', '', '99112233', ${R}), (702, 5, 'موقوف', '99', null, null), (703, 1, 'الجار', '9', null, null), (704, 5, 'رابطُه لمتجرٍ آخر', '9', null, null)`,
    link(600, 700, { last_used_at: "'2026-12-01 09:00:00'" }), link(601, 701, { last_used_at: "'2026-12-02 09:00:00'" }), link(602, 702, { revoked_at: R, revoked_why: "'staff'" }), link(603, 700, { revoked_at: R, revoked_why: "'phone_changed'", last_used_at: "'2026-10-01'" }), link(604, 702), link(605, 703, { business_id: 1, last_used_at: "'2026-12-01'" }), link(607, 704, { business_id: 1 }),
    visit(500, 600), visit(501, 600), visit(502, 600, '2026-01-01'), visit(503, 600, '2099-01-01', R), visit(504, 601)]
  const grant = (o) => `insert into settings (business_id, key, value) values (5, 'ribbon_portal_staff', '${JSON.stringify(o)}')`
  add('portal/قراءة', 'admin_e', [page(O), page(`${O}?page=2&x=1`)], { before: [...PORTAL, grant({ share: [String(id.c4_portal)], manage: [] })] })
  add('portal/قراءة بالإنجليزيّة ممّن وُكّل', 'c4_portal', page(O), { before: [en, ...PORTAL, grant({ manage: [id.c4_portal, 0, 'x'] }), "insert into settings (business_id, key, value) values (5, 'invoice_display_name', ' اسم الورق ')"] })
  add('portal/صفحتان', 'admin_e', [page(O), page(`${O}?page=2`)], { before: [...PORTAL, ...Array.from({ length: 22 }, (_, i) => `insert into customers (id, business_id, name) values (${710 + i}, 5, 'ع${i}')`), ...Array.from({ length: 22 }, (_, i) => link(610 + i, 710 + i, { last_used_at: `'2026-09-01'::timestamp + interval '${i % 5} days'` }))] })
  add('portal/ممّن لم يُوكَّل', 'c4_portal', [page(O), post(`${O}/staff`, {}), del(`${O}/links`), del(`${O}/links/600`), post(`${O}/links/602`)], { before: [...PORTAL, grant({ share: [id.c4_portal] }), en] })
  add('portal/متجرٌ آخر', 'admin_a', [page(O), post(`${O}/staff`, {}), del(`${O}/links`), del(`${O}/links/605`)], { before: PORTAL })
  add('portal/اسمُ النطاق لغيره', 'admin_e', page(O), { before: "update businesses set site_slug = 'ribbon' where id = 2" })
  add('portal/الصلاحيات', 'admin_e', post(`${O}/staff`, { share: [id.c4_portal, id.admin_e, id.c4_hr, 9999], manage: [String(id.c4_portal)] }))
  add('portal/الصلاحيات ممّن وُكّل', 'c4_portal', post(`${O}/staff`, { share: [], manage: [] }), { before: grant({ manage: [id.c4_portal] }) })
  add('portal/من وُكّل ومعرّفُه نصٌّ يبدأ برقم', 'c4_portal', page(O), { before: [...PORTAL, grant({ share: [`${id.c4_portal}.7`], manage: [`${id.c4_portal}abc`] })] })
  add('portal/الصلاحيات ناقصة', 'admin_e', post(`${O}/staff`, { share: ['x'] }), { before: en })
  add('portal/إيقاف', 'admin_e', del(`${O}/links/600`), { before: PORTAL })
  add('portal/إيقافُ محذوف', 'c4_portal', del(`${O}/links/601`), { before: [...PORTAL, grant({ manage: [id.c4_portal] })] })
  add('portal/إيقافُ من له سطرُ إيقاف', 'admin_e', del(`${O}/links/604`), { before: PORTAL })
  add('portal/إيقافُ رابطٍ أُغلق لسببٍ آخر', 'admin_e', [del(`${O}/links/603`), del(`${O}/links/602`), del(`${O}/links/605`), del(`${O}/links/607`)], { before: PORTAL })
  add('portal/إيقافٌ بلا رابطٍ مفتوح', 'admin_e', del(`${O}/links/606`), { before: [...PORTAL, link(606, 700, { revoked_at: 'now()' }), 'delete from customer_portal_links where id = 600 or id = 603'] })
  add('portal/إيقافٌ بلا رابطٍ مفتوح وهاتفُه في خانة التواصل', 'admin_e', del(`${O}/links/606`), { before: [...PORTAL, link(606, 701, { revoked_at: 'now()' }), 'delete from customer_portal_links where id = 601'] })
  add('portal/سماح', 'admin_e', post(`${O}/links/602`), { before: PORTAL })
  add('portal/سماحٌ لمن لم يُوقَف', 'admin_e', post(`${O}/links/600`), { before: PORTAL })
  add('portal/خروجُ الجميع', 'admin_e', del(`${O}/links`), { before: PORTAL })

  // ── السياسات المحاسبيّة ──
  const Y = `${G}/accounting-policies`, turn = (key, enabled, more = {}) => post(Y, { key, enabled, confirm: true, ...more }), LINE = 'boutique_line_rounding', was = (key, at = '2026-11-01T10:00:00+04:00') => kv({ [`accounting_policy.${key}`]: at })
  add('policy/تشغيل', 'admin_a', turn(LINE, true))
  add('policy/تشغيلُ ما أُطفئ قبلُ', 'admin_a', turn(LINE, 1), { before: "insert into settings (business_id, key, value) values (1, 'accounting_policy.boutique_line_rounding', null)" })
  add('policy/تشغيلُ المشغَّلة', 'admin_a', turn(LINE, true), { before: was(LINE) })
  add('policy/قيمةٌ لا تُقرأ كأنّها مطفأة', 'admin_a', turn(LINE, true), { before: was(LINE, '2026-13-01T10:00:00Z') })
  add('policy/إطفاء', 'admin_a', turn(LINE, false), { before: was(LINE) })
  add('policy/إطفاءُ المطفأة', 'admin_a', turn(LINE, false))
  add('policy/إطفاءُ غير المتاحة', 'admin_a', turn('payroll_proration', false), { before: was('payroll_proration', '2026-11-01T06:00:00Z') })
  add('policy/تشغيلُ غير المتاحة', 'admin_a', turn('payroll_proration', true))
  add('policy/أوقفتها المنصّة', 'admin_a', turn(LINE, true), { before: [en, "insert into settings (key, value) values ('accounting_policy_kill.boutique_line_rounding', '0')"] })
  add('policy/إطفاءُ ما تعتمد عليه غيرُها', 'admin_a', turn('boutique_partial_returns', false), { before: [...was('boutique_partial_returns'), ...was('boutique_return_netting')] })
  add('policy/إطفاءُ ما تعتمد عليه غيرُها بالإنجليزيّة', 'admin_a', turn('loyalty_return_rules', false), { before: [en, ...was('loyalty_return_rules'), ...was('boutique_partial_returns')] })
  const count = (n, more = {}) => { const r = { id: n, business_id: 1, branch_id: id.b1, status: "'approved'", started_at: "now() at time zone 'Asia/Muscat'", ...more }; return `insert into stock_counts (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})` }
  add('policy/إطفاءُ خصم المخزون يُحيل جردَه', 'admin_a', turn('invoice_stock', false), { before: [...was('invoice_stock'), count(500, { activated_at: "'2026-11-01'" }), count(501), count(502, { business_id: 2, branch_id: id.bother, activated_at: "'2026-11-01'" })] })
  add('policy/بلا تأكيد', 'admin_a', turn(LINE, true, { confirm: false }))
  add('policy/مجهولة', 'admin_a', turn('x', true))
  add('policy/ممّن لا يملكها', 'c4_settings', turn(LINE, true))
  add('policy/ممّن لا يملكها بالإنجليزيّة', 'manager_a', turn(LINE, true), { before: en })
  add('policy/ممّن مُنحها', 'c4_settings', turn(LINE, false), { before: [...was(LINE), `update users set permissions = '["settings","accountingPolicy.toggle"]' where id = ${id.c4_settings}`] })
  add('policy/اثنان معًا', 'admin_a', { parallel: [turn(LINE, true), turn(LINE, true, { as: 'c4_owner2' })].map((s, i) => (i ? { ...s, as: 'c4_owner2' } : s)) }, { anyOrder: true, ignore: ['user_name', 'value', 'description'] })

  // ── صفحة الإعدادات ──
  const themed = "update businesses set storefront_theme = 'ribbon' where id = 1"
  const web = kv({ store_fulfil: 'استلام من المحل, x', store_sections: 'new, cats,picks,new', store_field_area: 'off', store_field_promo: 'zz', store_delivery_areas: 'مسقط', store_delivery_schedule_on: '1', site_path: 'zz', site_domain: 'shop.om', store_on: '1' })
  const PAYMOB = (o) => `insert into payment_gateways (business_id, provider, active, public_key, card_integration_id, apple_pay_integration_id, omannet_integration_id) values (1, 'paymob', ${o.active ?? false}, ${o.key ?? "''"}, ${o.card ?? "''"}, ${o.apple ?? 'null'}, null)`
  add('index/المالك', 'admin_a', [page(G), page(`${G}?section=branches`), page(`${G}?section=employees&x=1`), page(`${G}?section=devices`), page(`${G}?section=activity&q=خصم`), page(`${G}?section=trash`), page(`${G}?section=zz`)], { before: [...TRASHED, own(), "insert into custom_alerts (id, business_id, type, message, section, due_at, active) values (901, 1, 'reminder', 'ت', 'finance', '2027-02-03 04:05', false)"] })
  add('index/بالإنجليزيّة وغير المالك', 'c4_settings', [page(G), page(`${G}?section[]=x`), page(`${G}?section=chart`)], { before: [en, ...web, "update businesses set name = 'Rose & Co_Shop  ', email = 'a@b.om', logo = 'logos/a.png' where id = 1", "update products set image = 'products/a.jpg' where id = (select min(id) from products where business_id = 1)", PAYMOB({ key: "'pk'" })] })
  add('index/السياسات', 'admin_a', [page(`${G}?section=policies`)], { before: [...was(LINE), ...was('boutique_partial_returns'), ...was('boutique_return_netting'), count(500), count(501, { branch_id: id.b2, status: "'counting'" }), "insert into settings (key, value) values ('customer_invoice_corrections', '0')"] })
  add('index/السياسات بالإنجليزيّة وممّن لا يراها', 'c4_owner2', [page(`${G}?section=policies`), { ...page(`${G}?section=policies`), as: 'c4_settings' }], { before: [en, 'update businesses set boutique_components_enabled = true'] })
  add('index/ما يُخدم من الموقع', 'admin_a', [page(G)], { before: [...web, "update businesses set site_slug = 'rose', status = 'نشط' where id = 1", PAYMOB({ apple: "'12'" })] })
  add('index/والباقةُ لا تفتح الموقع', 'admin_a', [page(G)], { before: [...web, "update businesses set site_slug = 'rose' where id = 1", "update plans set capabilities = '[]'"] })
  add('index/واجهةٌ خاصّة', 'admin_a', [page(G)], { before: [themed, ...web, "update businesses set site_slug = 'rose', phone = ' ' where id = 1", ...kv({ store_pay_transfer: '1', store_bank: 'ب', store_hero_image: 'x', store_about: 'ن', store_hours: ' ' })] })
  add('index/واجهةٌ خاصّة بلا شيء', 'c4_hrold', [page(G)], { before: [themed, en, ...kv({ store_pay_cod: '0', site_path: 'new' })] })
  add('index/صاحبُ البوّابة', 'admin_e', [page(G)], { before: `update users set recovery_email = 'r@x.om', recovery_email_verified_at = '2026-05-06 07:08:09' where id = ${id.admin_e}` })
  add('index/جلسةُ دعمٍ لمتجرٍ منتهٍ', 'support:admin_c', [page(G)], { before: "update businesses set site_slug = 'c', storefront_theme = 'ribbon' where id = 3" })

  const T0 = `${G}/templates`
  // جرسُ C10 داخل الصفحة: ما يراه كلٌّ بصلاحيته، وما أُخفي
  const noisy = [...TRASHED, `insert into custom_alerts (business_id, type, message, section, due_at, active) values (1, 'reminder', 'حان', 'finance', '2026-01-02 03:04', true), (1, 'reminder', 'إعدادات', 'settings', '2026-01-02 03:04', true)`, 'update products set quantity = 0 where business_id = 1 and deleted_at is null and id in (select id from products where business_id = 1 and deleted_at is null order by id limit 2)']
  for (const who of ['admin_a', 'c4_settings', 'c4_books', 'c4_hrold', 'manager_a', 'admin_b', 'admin_e', 'support:admin_a']) add(`index/الجرس ← ${who}`, who, page(G), { before: noisy })
  add('index/الجرسُ بالإنجليزيّة وما أُخفي منه', 'admin_a', page(G), { before: [en, ...noisy, `insert into dismissed_notifications (user_id, notif_key, created_at) select ${id.admin_a}, 'custom-' || id, ${R} from custom_alerts where message = 'حان'`] })
  add('index/الجرسُ بعملةٍ معروضة', 'admin_a', page(G), { session: { display_currency: 'USD' }, before: [...noisy, "insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'USD', '$', '$', 2.6, false, true)"] })
  add('index/الجرسُ وتقييماتُ Google', 'admin_a', [page(G), { ...page(G), as: 'support:admin_a' }], { before: `insert into google_business_reviews (branch_id, review_id, rating, reviewed_at, first_seen_at) values (${id.b1}, 'c4', 1, ${R}, ${R})` })
  // شجرةُ الحسابات: فتحُها يُنشئ حساباتِ النظام الناقصة
  add('index/شجرة الحسابات', 'admin_a', page(`${G}?section=chart`))
  add('index/شجرة الحسابات تُكمَّل', 'admin_a', page(`${G}?section=chart`), { before: 'delete from accounts a where business_id = 1 and not exists (select 1 from journal_lines l where l.account_id = a.id) and not exists (select 1 from accounts b where b.parent_id = a.id)' })
  add('index/شجرة الحسابات بلا «الماليّة»', 'c4_settings', page(`${G}?section=chart`))
  // النسخُ والأرشيف: الملفّاتُ على قرص private
  const archive = (n, type, from, status, path, more = {}) => { const r = { id: n, business_id: 1, archive_type: `'${type}'`, period_start: `'${from}'`, period_end: `'${from}'`, status: `'${status}'`, storage_disk: "'local'", storage_path: path ? `'archives/1/${path}'` : 'null', archive_version: 1, created_at: "'2026-12-01 10:00:00'", ...(status === 'جاهز' ? { completed_at: `'2026-12-02 01:00:0${n % 10}'` } : {}), ...more }; return `insert into business_archives (${Object.keys(r).join(', ')}) values (${Object.values(r).join(', ')})` }
  const ARCHIVES = [archive(1, 'monthly', '2026-11-01', 'جاهز', 'wages.zip', { file_size: 26011238 }), archive(2, 'monthly', '2026-10-01', 'جاهز', 'sales.zip', { file_size: 30000 }), archive(3, 'monthly', '2026-09-01', 'جاهز', 'none.zip', { file_size: 0 }), archive(4, 'monthly', '2026-08-01', 'جاهز', 'wages.zip', { expires_at: "'2026-01-01'" }), archive(5, 'monthly', '2026-07-01', 'فشل', null, { failure_reason: "'سبب'" }), archive(6, 'monthly', '2026-06-01', 'بانتظار', null), archive(7, 'weekly', '2026-12-07', 'جاهز', 'broken.zip', { expires_at: "'2099-01-01'" }), archive(8, 'weekly', '2025-12-29', 'جاهز', null), archive(9, 'monthly', '2026-11-01', 'جاهز', 'wages.zip', { business_id: 2 }), ...Array.from({ length: 25 }, (_, i) => archive(20 + i, 'monthly', `${2024 - Math.floor(i / 12)}-${String(12 - (i % 12)).padStart(2, '0')}-01`, 'منتهي', null))]
  const backup = (at, bid = 1, kind = 'backup', ext = '.json.gz') => `backups/${at.slice(0, 10)}/abadpos-${kind}-${bid}-${at}${ext}`, LAST = backup('2026-12-20-101112')
  const files = { 'archives/1/wages.zip': zip({ 'manifest.json': '{"sections":{"Sales":3,"Payroll":2}}' }), 'archives/1/sales.zip': zip({ 'manifest.json': '{"sections":{"Sales":3}}' }), 'archives/1/broken.zip': 'not a zip', [backup('2026-12-19-235959')]: 'x', [LAST]: 'y'.repeat(1234), [backup('2026-12-21-000000', 2)]: 'z', [backup('2026-12-21-000001', 1, 'safety')]: 'z' }
  const state = (o) => ({ ...files, 'backups/state/1.json': JSON.stringify(o) })
  const platform = (o) => Object.entries(o).map(([k, v]) => `insert into settings (key, value) values ('${k}', '${v}')`), B1 = page(`${G}?section=backup`)
  add('index/النسخ فارغة', 'admin_a', B1)
  add('index/النسخ والأرشيف', 'admin_a', B1, { files, before: [...ARCHIVES, ...kv({ backup_frequency: 'weekly' })] })
  add('index/النسخ بالإنجليزيّة وما حُجب', 'c4_settings', B1, { files: state({ backup: { path: LAST, offsite: true } }), before: [en, ...ARCHIVES, ...kv({ backup_frequency: 'zz' })] })
  add('index/النسخ ممّن مُنح التنزيل', 'c4_settings', B1, { files: state({ backup: { path: LAST } }), before: [...ARCHIVES, `update users set permissions = '["settings","business.export"]' where id = ${id.c4_settings}`] })
  add('index/النسخ وحالُها لنسخةٍ أخرى', 'admin_a', B1, { files: state({ backup: { path: 'x', offsite: true } }), before: platform({ archive_weekly_enabled: '0', archive_manual_enabled: 'off', archive_retention_months: '-3', archive_weekly_retention_weeks: '7x', archive_remote_disk: 's3', backup_remote_enabled: ' true ' }) })
  add('index/النسخ والأرشيفُ على القرص نفسه', 'admin_a', B1, { files, before: platform({ archive_remote_disk: 'local', backup_remote_enabled: '1' }) })
  add('index/النسخ والأرشيفُ على بعيدٍ مطفأ', 'admin_a', B1, { before: platform({ archive_remote_disk: 's3', backup_remote_enabled: '0' }) })
  add('index/النسخ والأرشيفُ مطفأ', 'admin_a', B1, { files: { ...files, 'backups/state/1.json': 'x' }, before: [...ARCHIVES, ...platform({ archive_enabled: '0', archive_retention_months: '', archive_remote_disk: 'nowhere', backup_remote_enabled: '1' })] })

  for (const who of ['admin_a', 'c4_settings']) add(`index/أرشيفٌ على قرصٍ بعيد ← ${who}`, who, B1, { files, before: [archive(1, 'monthly', '2026-11-01', 'جاهز', 'wages.zip', { storage_disk: "'s3'", file_size: 5000000 }), `update users set permissions = '["settings","business.export"]' where id = ${id.c4_settings}`] })
  // واتساب في الجرس (C10 فوق أصناف C16): رقمُ المتجر بعلّته، وانتظارُه، واعتمادُه، ورابطُ الربط
  const own1 = `insert into whatsapp_connections (id, owner_type, business_id, provider, waba_id, phone_number_id, display_phone_number, status, connected_at, last_error_at, created_at, updated_at) values (900, 'business', 1, 'meta', 'W1', 'P1', '+968 9000 0000', 'STATUS', ${R}, ${DAY}, ${R}, ${R})`
  const adopt = (state, more = 'null') => `insert into whatsapp_sender_adoptions (business_id, whatsapp_connection_id, phone_number_id, phone, via, state, code, adopted_at, created_at, updated_at) values (1, 900, 'P1', '+968 9000 0000', 'manual', '${state}', ${more}, ${DAY}, ${DAY} - interval '5 hours', ${DAY})`
  const wa = ["update businesses set whatsapp_enabled = true, whatsapp_own_allowed = true, whatsapp_mode = 'business_own' where id = 1", "update plans set capabilities = null"], seen = [page(G), { ...page(G), as: 'c4_settings' }]
  for (const status of ['active', 'error', 'inactive', 'pending']) add(`index/واتساب ← رقمٌ ${status}`, 'admin_a', seen, { before: [...wa, own1.replace('STATUS', status)] })
  add('index/واتساب ← رقمٌ يُعتمد', 'admin_a', seen, { before: [...wa, own1.replace('STATUS', 'active'), adopt('checking', "'billing_missing'")] })
  add('index/واتساب ← رقمٌ اعتُمد', 'admin_a', seen, { before: [en, ...wa, own1.replace('STATUS', 'active'), adopt('adopted')] })
  add('index/واتساب ← رابطٌ استُعمل', 'admin_a', seen, { before: `insert into whatsapp_client_links (business_id, token_hash, expires_at, connected_at, connected_phone, created_at, updated_at) values (1, '${'h'.repeat(64)}', '2099-01-01', ${DAY}, '+968 9111 1111', ${R}, ${R})` })

  // ── قائمةُ صلاحياتٍ أتلفتها استعادة (PR #481): يُقرأ العمودُ كما يقرؤه المرجعُ الحاليّ ──
  // laravel-defect-pending-fix: قبل الإصلاح تردّ صفحةُ الإعدادات 500 لكلّ من في المتجر (ج٤-٨)، وNode تعرضها؛ فلا تُسأل إلّا بعده
  for (const [kind, value] of Object.entries({ 'مرمَّزةٌ مرّتين': '"[\\"settings\\"]"', 'مرمَّزةٌ ثلاثًا': JSON.stringify(JSON.stringify('["settings"]')), 'لا تُفهم': '"xx"', رقم: '7' }))
    add(`damaged/${kind}`, 'c4_mgr', [page(E), page(`${E}/${id.c4_settings}/edit`), page(B), page('/admin/activity'), ...(PERMISSION_LIST_CAST ? [page(G)] : []), post(B, { name: 'فرعُ التالف' }), { ...page(`${E}/${id.c4_mgr}`), as: 'admin_a' }, { ...page(`${E}/${id.c4_mgr}/edit`), as: 'admin_a' }], { before: `update users set permissions = '${value}' where id = ${id.c4_mgr}` })

  // ── بريد الاستعادة ──
  const V = `${G}/recovery-email`, ask = (body = {}, more) => post(V, { recovery_email: ' New@Box.test ', current_password: PASSWORD, ...body }, more), seal = (body) => post(`${V}/confirm`, body)
  add('recovery/بلا بريدٍ مضبوط', 'admin_a', ask())
  add('recovery/بلا بريدٍ مضبوط بالإنجليزيّة', 'admin_a', ask(), { before: en })
  add('recovery/تأكيدٌ بلا محاولة', 'admin_a', [seal({}), seal({ code: '123456' })])
  add('recovery/بلا قسم الإعدادات', 'accountant_a', [ask(), seal({ code: '1' })])
  const mail = { mail: true }, right = seal((code) => ({ code: ` ${code} ` })), wrong = seal((code) => ({ code: code === '111111' ? '222222' : '111111' })), known = (e, who = 'admin_a') => `update users set recovery_email = '${e}', recovery_email_verified_at = '2026-05-06 07:08:09' where id = ${id[who]}`
  add('recovery/يبدأ ويُوثَّق', 'admin_a', [ask(), right, right], mail)
  add('recovery/يُغيَّر فيُخبَر القديم', 'c4_settings', [ask(), right], { ...mail, before: [en, known('old@box.test', 'c4_settings')] })
  add('recovery/يُعاد توثيقُه نفسُه', 'admin_a', [ask(), right], { ...mail, before: known('new@box.test') })
  add('recovery/القديمُ داخليّ لا يُخبَر', 'admin_a', [ask(), right], { ...mail, before: known('x@abaadapp.om') })
  add('recovery/كلمةٌ خاطئة', 'admin_a', ask({ current_password: 'x' }), mail)
  add('recovery/عنوانٌ داخليّ', 'admin_a', ask({ recovery_email: 'a@abaadapp.om' }), mail)
  add('recovery/مدخلٌ فاسد', 'admin_a', [ask({ recovery_email: 'x' }), ask({ recovery_email: null, current_password: '' })], { ...mail, before: en })
  add('recovery/رمزٌ خاطئ حتى يحترق', 'admin_a', [ask(), ...Array(5).fill(wrong), right], mail)
  add('recovery/محاولةٌ ثانية تُبطل الأولى', 'admin_a', [ask(), ask({ recovery_email: 'second@box.test' }), right], mail)
  add('recovery/كثرةُ البدء', 'admin_a', Array(6).fill(ask({ current_password: 'x' })), mail)
  add('recovery/كثرةُ التأكيد', 'admin_a', [ask(), ...Array(11).fill(wrong)], mail)
  add('recovery/محاولةُ غيري لا تُكمَل', 'admin_a', [ask({}, { as: 'c4_owner2' }), right], mail)
  add('recovery/انتهت', 'admin_a', right, { ...mail, before: `insert into password_recovery_challenges (token, user_id, business_id, state, expires_at) values ('c4', ${id.admin_a}, 1, 'otp_sent', '2026-01-01')` })
  const attempt = (o) => [`insert into password_recovery_challenges (id, token, user_id, business_id, state, expires_at) values (700, 'c4', ${id.admin_a}, 1, 'otp_sent', '2099-01-01')`, `insert into password_recovery_otps (challenge_id, purpose, target_email, otp_hash, attempts, max_attempts, expires_at) select 700, '${o.purpose ?? 'recovery_email_verification'}', 'n@box.test', '$2y$04$cbEJSA8vGn8cYX4lJyOGPekMBzSOTlQAUZrinxLoFV1eFuTEtg4Ci', 0, 5, '${o.until ?? '2099-01-01'}'`], typed = seal({ code: '123456' }) // بصمةُ ‎123456‎ اصطناعيّة
  add('recovery/رمزٌ انقضى', 'admin_a', typed, { ...mail, before: attempt({ until: '2026-01-01' }) })
  add('recovery/رمزٌ لغرضٍ آخر', 'admin_a', typed, { ...mail, before: attempt({ purpose: 'password_reset' }) })
  add('recovery/رمزٌ مزروعٌ صحيح', 'admin_a', typed, { ...mail, before: attempt({}) })
  add('recovery/جلسةُ دعم', 'support:admin_a', ask(), mail)
  add('recovery/صفحةُ الإعدادات والبريدُ مضبوط', 'admin_a', page(G), mail)

  // ── متجرٌ بإضافةٍ مشتراة، وبسياسة addons_v1، وباتفاقٍ موقَّع ── (ملاحظةُ C13 رقم 8: لا 501 لها في صفحة)
  for (const [kind, before] of Object.entries(SHOP_KINDS)) {
    add(`shop/${kind} — القراءة`, 'admin_a', [B, E, `${E}/create`, '/admin/devices', '/admin/activity', '/admin/setup', '/profile', `${T0}/sale`, G, ...['branches', 'employees', 'devices', 'activity', 'trash', 'policies', 'backup', 'chart'].map((x) => `${G}?section=${x}`)].map(page), { before })
    add(`shop/${kind} — فرعٌ وموظّف`, 'admin_a', [post(B, { name: 'فرعُ حدّ 1' }), post(B, { name: 'فرعُ حدّ 2' }), post(B, { name: 'فرعُ حدّ 3' }), post(`${E}/${id.c4_off}/toggle`)], { before, unordered: true })
  }

  // ── القوالب والهويّة ──
  const T = `${G}/templates`
  for (const type of ['sale', 'customer_invoice', 'delivery', 'purchase', 'grn', 'supplier_invoice', 'credit_note', 'quotation', 'customer_receipt']) add(`template/قراءة ${type}`, 'admin_a', { method: 'GET', path: `${T}/${type}` })
  add('template/قراءة بالإنجليزيّة وما حُفظ', 'c4_settings', [{ method: 'GET', path: `${T}/sale` }, { method: 'GET', path: `${T}/delivery` }], { before: [en, ...kv({ paper: '58mm', tpl_font: 'ضخم', tpl_show_logo: '0', tpl_show_vat_no: '1', tpl_header: 'رأس', tpl_delivery_show_prices: 'x', tpl_delivery_footer: '', document_primary: '#ABC', document_accent: 'red', document_cover: 'covers/a.jpg' }), "update businesses set logo = 'logos/x.png'"] })
  add('template/نوع مجهول', 'admin_a', [{ method: 'GET', path: `${T}/x` }, post(`${T}/x`, {})])
  add('template/حفظ', 'admin_a', post(`${T}/sale`, { show_logo: false, show_qr: 1, header: 'أهلًا', footer: null, font: 'كبير', paper: 'A5', strip: '58mm', header_en: 'Hi' }))
  add('template/حفظ نوعٍ آخر', 'admin_a', post(`${T}/delivery`, { show_prices: 'yes', show_signature: true, footer: 'س', paper: 'A5' }))
  add('template/مدخل فاسد', 'admin_a', post(`${T}/sale`, { show_logo: 'x', font: 'ضخم', paper: '58mm', strip: 'A4', header: 'x'.repeat(121), footer: 'x'.repeat(501) }))
  add('template/حفظ بلا تغيير', 'admin_a', post(`${T}/sale`, { show_logo: true }), { before: kv({ tpl_show_logo: '1' }) })
  // المعاينة: كلُّ نوعٍ بوجهيه ولغتيه، ومتجرٌ له مستنداتٌ وآخرُ بلا شيء
  const see = (type, body = {}) => post(`${T}/${type}/preview`, body)
  for (const type of TYPES) {
    add(`preview/${type}`, 'admin_a', [see(type), see(type, { thermal: true }), see(type, { lang: 'en', header: 'أهلًا <b>', footer: 'س', header_en: 'Hi & bye', footer_en: 'F' }), see(type, { thermal: '1', lang: 'en', strip: '58mm', font: 'كبير', show_logo: false, show_qr: 'yes' }), see(type, { paper: 'A5', lang: 'fr' })])
    add(`preview/${type} بلا مستندات`, 'admin_b', [see(type), see(type, { thermal: 1 })], { before: [en, `delete from orders where business_id = 2 and not exists (select 1 from journal_entries e where e.sourceable_id = orders.id)`] })
  }
  add('preview/لغةٌ مجهولة لمن لغتُه الإنجليزيّة', 'admin_a', [see('sale', { lang: 'fr' }), see('sale', { lang: ['ar'] })], { before: en })
  add('preview/بما حُفظ', 'c4_settings', [see('sale', { thermal: true }), see('sale')], { before: kv({ tpl_strip: '58mm', tpl_header: 'محفوظ', document_primary: '#112233', document_accent: '#445566' }) })
  add('preview/نوعٌ مجهولٌ ومدخلٌ فاسد', 'admin_a', [see('x'), see('sale', { font: 'ضخم', header: 'x'.repeat(121) }), post(`${T}/sale/preview`, { paper: 'x' }, { headers: { Accept: 'application/json' } })])
  add('preview/بلا قسم الإعدادات', 'accountant_a', see('sale'))
  add('brand/لونان', 'admin_a', post(`${G}/documents/brand`, { primary: ' #1A2B3C ', accent: '#fff' }))
  add('brand/لونان لا يُقرآن', 'admin_a', post(`${G}/documents/brand`, { primary: 'red', accent: 'abc' }), { before: kv({ document_primary: '#010203' }) })
  add('brand/لونٌ بصفّين', 'admin_a', [{ method: 'GET', path: `${T}/sale` }, post(`${G}/documents/brand`, { primary: 'red' })], { before: twice({ document_primary: '#010203', document_accent: '#111111', document_cover: 'covers/1.jpg', tpl_header: 'أ' }, { document_primary: '#040506', document_accent: '#222222', document_cover: 'covers/2.jpg', tpl_header: 'ب' }) })
  add('brand/الثانويّ يُمحى', 'admin_a', post(`${G}/documents/brand`, { accent: null }))
  add('brand/طويل', 'admin_a', post(`${G}/documents/brand`, { primary: '#1234567890' }))
  add('cover/لا شيء', 'admin_a', post(`${G}/documents/cover`, {}))
  add('cover/إزالة وليس ثمّة غلاف', 'admin_a', post(`${G}/documents/cover`, { remove: true }))
  add('cover/إزالة غلافٍ محفوظ', 'admin_a', post(`${G}/documents/cover`, { remove: true }), { before: kv({ document_cover: 'covers/c4.jpg' }) })
  add('logo/لا شيء', 'admin_a', post(`${G}/logo`, {}))
  add('logo/إزالة', 'admin_a', post(`${G}/logo`, { remove: 1 }), { before: "update businesses set logo = 'logos/c4.png' where id = 1" })
  add('logo/إزالةٌ وليس ثمّة شعار', 'c4_settings', post(`${G}/logo`, { remove: 1 }))
  add('logo/ليس صورة', 'admin_a', { path: `${G}/logo`, multipart: { logo: { bytes: 'x', type: 'image/png', name: 'a.png' } } }, { before: en })
  // الاسمُ عشوائيّ والبايتاتُ من مكتبتين (images.mjs)؛ هنا الصفُّ والسجلُّ والملفُّ القديم
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), png = { bytes: PNG, type: 'image/png', name: 'a.png' }
  add('upload/شعار', 'admin_a', { path: `${G}/logo`, multipart: { logo: png } }, { before: "update businesses set logo = 'logos/c4.png' where id = 1" })
  add('upload/غلاف', 'admin_a', { path: `${G}/documents/cover`, multipart: { cover: png, remove: '1' } }, { before: kv({ document_cover: 'covers/c4.jpg' }) })
  add('cover/ليس صورة', 'admin_a', { path: `${G}/documents/cover`, multipart: { cover: { bytes: 'text', type: 'image/png', name: 'a.png' } } })

  // ── التنبيهات المخصّصة ──
  const N = '/admin/alerts'
  add('alert/قاعدة', 'admin_a', post(N, { type: 'rule', message: 'مبيعات', section: 'reports', metric: 'daily_sales', operator: '<', threshold: '١٠٫٥', color: 'info', due_at: 'x' }))
  add('alert/تذكير', 'c4_settings', post(N, { type: 'reminder', message: 'ادفع', section: 'finance', due_at: '2027-01-05T09:30', metric: 'x' }))
  add('alert/مدخل فاسد', 'admin_a', post(N, { type: 'rule', section: 'x', color: 'red', threshold: 'x' }))
  add('alert/تذكير بلا موعد', 'admin_a', post(N, { type: 'reminder', message: 'x', section: 'finance' }), { before: en })
  add('alert/إطفاء', 'admin_a', put(`${N}/900`, { active: false }), { before: own() })
  add('alert/تشغيل المشغَّل', 'admin_a', put(`${N}/900`, { active: true }), { before: own() })
  add('alert/من قاعدة إلى تذكير', 'admin_a', put(`${N}/900`, { type: 'reminder', message: 'م', section: 'orders', due_at: '2027-01-05 09:30' }), { before: own() })
  add('alert/من تذكير إلى قاعدة', 'admin_a', put(`${N}/900`, { type: 'rule', message: 'م', section: 'orders', metric: 'daily_sales', operator: '>', threshold: 1 }), { before: [own(), "update custom_alerts set type = 'reminder', due_at = '2027-01-01', metric = null where id = 900"] })
  add('alert/تعديل', 'admin_a', put(`${N}/900`, { type: 'rule', message: 'جديد', section: 'orders', metric: 'pending_orders', operator: '>', threshold: 5 }), { before: own() })
  add('alert/حذف', 'admin_a', del(`${N}/900`), { before: own() })
  add('alert/تنبيه الجار', 'admin_a', [put(`${N}/900`, { active: false }), del(`${N}/900`)], { before: own(2) })
  add('alert/بلا قسم الإعدادات', 'accountant_a', del(`${N}/900`), { before: own() })

  // ── الأجهزة والملحقات ──
  const D = '/admin/devices', P1 = 'طابعة', till = `${D}/${id.till}`, print = { name: 'طابعة الإيصال', type: P1, connection: 'usb' }
  const printer = (o = {}) => { const r = { id: 800, business_id: 1, pos_device_id: id.till, name: 'EPSON', type: P1, connection: 'usb', active: true, ...o }; return `insert into pos_peripherals (${Object.keys(r).join(', ')}) values (${Object.values(r).map((v) => (v === null ? 'null' : typeof v === 'string' ? `'${v}'` : v)).join(', ')})` }
  const till2 = (branch = id.b3, status = 'نشط') => `insert into pos_devices (id, business_id, branch_id, name, status, token_hash, activated_at, last_seen_at) values (801, 1, ${branch}, 'صندوق ٢', '${status}', 'h', '2026-02-01', '2026-01-01')`
  const job = (branch = id.b3) => `insert into print_jobs (id, business_id, branch_id, pos_device_id, kind, subject_type, subject_id, dedupe_key, status) values (700, 1, ${branch}, ${id.till}, 'customer_invoice_internal', 'customer_invoice_preparation', 5, 'c4', 'pending')`
  add('device/قراءة', 'admin_a', { method: 'GET', path: D }, { before: [till2(id.b3, 'ملغى'), printer({ pos_device_id: 801, is_receipt_printer: true }), printer({ id: 802, connection: 'network', address: '8.8.8.8', auto_print: true }), printer({ id: 803, connection: 'network', address: '192.168.1.5', port: 9101 }), "insert into bank_accounts (id, business_id, label, bank_name, iban, account_name, is_primary) values (60, 1, null, 'بنك', 'OM123456', 'x', false), (61, 1, 'الرئيسيّ', null, null, null, true), (62, 1, null, null, null, 'حساب', false)", `update pos_devices set bank_account_id = 60, activated_by = ${id.admin_a}, activated_at = '2026-05-01 10:00:00', last_seen_at = '2026-06-01' where id = ${id.till}`, 'update orders set pos_device_id = 801 where number = \'C4-1\''] })
  add('device/قراءة بالإنجليزيّة', 'c4_settings', { method: 'GET', path: D }, { before: [en, till2()] })
  add('device/تعديل الاسم', 'admin_a', put(till, { name: 'صندوق أماميّ', branch_id: id.b3 }))
  add('device/بلا تغيير', 'admin_a', put(till, { name: 'صندوق', branch_id: String(id.b3), bank_account_id: '' }))
  add('device/حسابٌ بنكيّ', 'admin_a', put(till, { name: 'صندوق', branch_id: id.b3, bank_account_id: 60 }), { before: "insert into bank_accounts (id, business_id, label) values (60, 1, 'ب')" })
  add('device/حساب الجار', 'admin_a', put(till, { name: 'صندوق', branch_id: id.b3, bank_account_id: 60 }), { before: "insert into bank_accounts (id, business_id, label) values (60, 2, 'ب')" })
  add('device/نقلٌ بلا تأكيد', 'admin_a', put(till, { name: 'صندوق', branch_id: id.b1 }), { before: [printer(), printer({ id: 802, active: false })] })
  add('device/نقلٌ مؤكَّد', 'admin_a', put(till, { name: 'صندوق', branch_id: id.b1, confirm_move: true }))
  add('device/إلى فرع الجار', 'admin_a', put(till, { name: 'صندوق', branch_id: id.bother, confirm_move: true }))
  add('device/مدخل فاسد', 'admin_a', put(till, { name: '', confirm_move: 'x' }))
  add('device/جهاز الجار', 'admin_b', [put(till, { name: 'x', branch_id: id.bother }), del(till), del(`${till}/record`), post(`${till}/peripherals`, print)])
  add('device/إلغاء', 'admin_a', del(till))
  add('device/إلغاءٌ وورقُه إلى صندوقٍ معيَّن', 'admin_a', del(till), { before: [till2(), printer({ pos_device_id: 801, auto_print_customer_invoices: true }), job()] })
  add('device/إلغاءٌ وورقُه يبقى للفرع', 'admin_a', del(till), { before: [till2(id.b1), printer({ pos_device_id: 801, auto_print_customer_invoices: true }), job()] })
  add('device/حذف فرعه وورقُه ينتظر', 'admin_a', del(`${B}/${id.b3}`), { before: job() })
  add('device/حذف سجلّ المفعَّل', 'admin_a', del(`${till}/record`))
  add('device/حذف السجلّ', 'admin_a', del(`${till}/record`), { before: [`update pos_devices set status = 'ملغى' where id = ${id.till}`, printer()] })
  add('device/حذف سجلٍّ عليه فواتير', 'admin_a', del(`${till}/record`), { before: [`update pos_devices set status = 'ملغى' where id = ${id.till}`, `update orders set pos_device_id = ${id.till} where number like 'C4-%'`] })
  add('peripheral/أوّل طابعة', 'admin_a', post(`${till}/peripherals`, { ...print, auto_print: true, is_receipt_printer: false, notes: 'م' }))
  add('peripheral/طابعةٌ ثانية للإيصال', 'admin_a', post(`${till}/peripherals`, { ...print, paper_width: 58, is_receipt_printer: true, auto_print_customer_invoices: true }), { before: printer({ is_receipt_printer: true }) })
  add('peripheral/طباعة الفواتير حيث فُتحت', 'admin_a', post(`${till}/peripherals`, { ...print, auto_print_customer_invoices: true, auto_print_website_confirm: 1 }), { before: 'update businesses set customer_invoice_preparation_enabled = true' })
  add('peripheral/طابعة شبكة', 'admin_a', post(`${till}/peripherals`, { ...print, connection: 'network', address: '192.168.1.50', port: '9100' }))
  add('peripheral/عنوانٌ خارج الشبكة', 'admin_a', post(`${till}/peripherals`, { ...print, connection: 'network', address: '8.8.8.8' }))
  add('peripheral/ماسحٌ يُمحى عنه ما للطابعة', 'admin_a', post(`${till}/peripherals`, { name: 'م', type: 'ماسح باركود', connection: 'usb', address: 'x', port: 5, paper_width: 80, auto_print: true, is_receipt_printer: true }))
  add('peripheral/active فارغ', 'admin_a', post(`${till}/peripherals`, { ...print, active: null }))
  add('peripheral/مدخل فاسد', 'admin_a', post(`${till}/peripherals`, { type: 'x', connection: 'network', port: 0, paper_width: 70 }), { before: en })
  add('peripheral/تعديل', 'admin_a', put(`${till}/peripherals/800`, { ...print, active: false, paper_width: '80' }), { before: printer() })
  add('peripheral/تعيينُها للإيصال ينزعه عن غيرها', 'admin_a', put(`${till}/peripherals/800`, { ...print, is_receipt_printer: true }), { before: [printer(), printer({ id: 802, is_receipt_printer: true })] })
  add('peripheral/تعديلٌ يصرف ورق الصندوق', 'admin_a', put(`${till}/peripherals/800`, { ...print }), { before: [printer({ auto_print_customer_invoices: true }), 'update businesses set customer_invoice_preparation_enabled = true', job()] })
  add('peripheral/تعديلٌ لا يصرفه', 'admin_a', put(`${till}/peripherals/800`, { ...print, auto_print_customer_invoices: true }), { before: [printer(), 'update businesses set customer_invoice_preparation_enabled = true', job()] })
  add('peripheral/المعيَّنةُ تُحفظ معيَّنةً', 'admin_a', put(`${till}/peripherals/800`, { ...print, name: 'EPSON', is_receipt_printer: true }), { before: printer({ is_receipt_printer: true, paper_width: 80, updated_at: '2026-01-01' }) })
  const cookie = (as, token) => ({ method: 'GET', path: D, till: `${id.till}|${token}`, as })
  add('device/كعكة هذا المتصفّح', 'admin_a', [cookie('admin_a', 'سرّ'), cookie('admin_a', 'غيره'), { method: 'GET', path: D, till: 'x' }], { before: `update pos_devices set token_hash = encode(sha256('سرّ'), 'hex')` })
  add('device/جلسة الدعم لا جهاز لها', 'support:admin_a', cookie('support:admin_a', 'سرّ'), { before: `update pos_devices set token_hash = encode(sha256('سرّ'), 'hex')` })
  add('peripheral/حذف', 'admin_a', del(`${till}/peripherals/800`), { before: [printer(), job()] })
  add('peripheral/ملحقُ صندوقٍ آخر', 'admin_a', [put(`${till}/peripherals/800`, print), del(`${till}/peripherals/800`)], { before: [till2(), printer({ pos_device_id: 801 })] })
  add('peripheral/طابعتان معًا كلتاهما للإيصال', 'admin_a', { parallel: [1, 2, 3].map((i) => post(`${till}/peripherals`, { ...print, name: `ط${i}`, is_receipt_printer: true })) }, { anyOrder: true, ignore: ['name', 'description', 'is_receipt_printer'], probe: `select count(*)::int as receipts from pos_peripherals where pos_device_id = ${id.till} and is_receipt_printer` })

  // ── الملفّ الشخصيّ واللغة ──
  add('profile/تعديل', 'admin_a', put('/profile', { name: 'اسمي', email: 'Me@Example.com', phone: '1' }))
  add('profile/الهاتف لا يُمحى بفراغ', 'admin_a', put('/profile', { name: 'x', email: 'admin_a@poc.test', phone: '' }), { before: `update users set phone = '55' where id = ${id.admin_a}` })
  add('profile/بلا تغيير', 'admin_a', put('/profile', { name: 'مستخدم admin_a', email: 'admin_a@poc.test', phone: null }))
  add('profile/بريد مستعمل', 'admin_a', put('/profile', { name: 'x', email: 'admin_b@poc.test' }))
  add('profile/كلمة المرور بلا الحاليّة', 'admin_a', put('/profile', { name: 'x', email: 'admin_a@poc.test', password: 'secret123', password_confirmation: 'secret123' }))
  add('profile/كلمة المرور والحاليّة خاطئة', 'admin_a', put('/profile', { name: 'x', email: 'admin_a@poc.test', current_password: 'wrong', password: 'secret123', password_confirmation: 'secret123' }), { before: en })
  add('profile/كلمة المرور صحيحة', 'admin_a', put('/profile', { name: 'x', email: 'admin_a@poc.test', current_password: PASSWORD, password: 'secret123', password_confirmation: 'secret123' }), { probe: SESSIONS(id.admin_a) })
  add('profile/كاشير: الهاتف وحده', 'cashier_a', put('/profile', { name: 'لا يُغيَّر', email: 'no@x.om', phone: '777' }))
  add('profile/مدير المنصّة ببريدٍ خارج النطاق', 'super', put('/profile', { name: 'x', email: 'a@example.com' }))
  add('profile/مدير المنصّة ببريده', 'super', put('/profile', { name: 'مدير', email: 'super@poc.test' }))
  add('profile/مبيعات المنصّة ببريد غيره', 'psales', put('/profile', { name: 'x', email: 'super@poc.test' }))
  add('profile/في جلسة دعم', 'support:admin_a', put('/profile', { name: 'x', email: 'x@x.om' }))
  add('profile/صورة ليست صورة', 'admin_a', { method: 'POST', path: '/profile', multipart: { _method: 'PUT', name: 'x', email: 'admin_a@poc.test', avatar: { bytes: 'text', type: 'text/plain', name: 'a.txt' } } }, { skip: 'تجاوزُ الطريقة ‎_method‎ يُوجَّه عند Laravel' })
  add('language/إنجليزيّة', 'admin_a', post('/admin/language', { locale: 'en' }))
  add('language/عربيّة كما هي', 'admin_a', post('/admin/language', { locale: 'ar' }))
  add('language/غير مدعومة', 'admin_a', post('/admin/language', { locale: 'fr' }))
  add('language/من كاشير بلا لوحة', 'cashier_a', post('/admin/language', { locale: 'en' }))
  add('language/من محاسب', 'accountant_a', post('/admin/language', { locale: 'en' }))
  add('language/ممّن لا يفتح إلّا المحادثات', 'c4_inbox', post('/admin/language', { locale: 'en' }))
  add('language/ضيف بجلسة', 'admin_a', post('/language', { locale: 'en' }))
  add('language/ضيف بقيمة فاسدة', 'admin_a', post('/language', {}))

  // ── جلسة الدعم والمنع ──
  add('support/كتابة تُسجَّل', 'support:admin_a', post(B, { name: 'من الدعم' }))
  add('support/كتابة مرفوضة بالتحقّق تُسجَّل', 'support:admin_a', post(B, { name: '' }))
  add('support/متجر منتهٍ للعرض فقط', 'support:admin_c', post(B, { name: 'x' }))
  add('support/متجر منتهٍ وعميل JSON', 'support:admin_c', post(B, { name: 'x' }, { headers: { Accept: 'application/json' } }))
  add('support/404 تُسجَّل', 'support:admin_a', del(`${B}/${id.bother}`))
  add('support/تعديلٌ مرفوض بالتحقّق', 'support:admin_a', put(`${B}/${id.b3}`, { name: '' }))
  add('support/حذف', 'support:admin_a', del(`${B}/${id.b3}`))
  add('support/بصمةٌ لا تصحّ', 'support:c4_owner2', post(B, { name: 'x' }), { session: { impersonator_fp: 'x' }, node: 409 })
  add('support/صيانة', 'support:admin_a', put(e, base), { before: "insert into settings (key, value) values ('maintenance_mode', '1')" })
  // ‎tenant:hard‎ على الملفّ الشخصيّ (PR #475): الممنوعُ يُخرَج — بيد Laravel مالكِ الجلسة — ولا يُكتب شيء؛ والمنتهي والصيانةُ والدعمُ السليم كما كانوا
  const change = put('/profile', { name: 'x', email: 'moved@poc.test', phone: '1' })
  for (const [why, before] of Object.entries({ موقوف: `update users set status = 'موقوف' where id = ${id.c4_owner2}`, 'متجرُه معطَّل': "update businesses set status = 'معطل' where id = 1", 'بانتظار السداد': "update businesses set status = 'بانتظار السداد' where id = 1" })) {
    add(`profile/ممنوع يقرأ ← ${why}`, 'c4_owner2', page('/profile'), { before, node: 302 })
    add(`profile/ممنوع يكتب ← ${why}`, 'c4_owner2', change, { before, node: 409 })
  }
  add('profile/منتهي الاشتراك', 'admin_c', [page('/profile'), put('/profile', { name: 'x', email: 'admin_c@poc.test', phone: '1' })], { expect: [200, 303] })
  add('profile/في الصيانة', 'c4_owner2', [page('/profile'), change], { before: "insert into settings (key, value) values ('maintenance_mode', '1')", expect: [200, 303] })
  add('profile/دعمٌ لموقوف', 'support:c4_owner2', [page('/profile'), change], { before: `update users set status = 'موقوف' where id = ${id.c4_owner2}`, expect: [200, 303] })
  add('profile/دعمٌ لا تصحّ بصمتُه', 'support:c4_owner2', page('/profile'), { session: { impersonator_fp: 'x' }, node: 302 })
  add('block/صيانة', 'admin_a', post(B, { name: 'x' }), { before: "insert into settings (key, value) values ('maintenance_mode', '1')" })
  add('block/صيانة وعميل JSON', 'admin_a', post(B, { name: 'x' }, { headers: { Accept: 'application/json' } }), { before: "insert into settings (key, value) values ('maintenance_mode', '1')" })
  add('block/اشتراك منتهٍ', 'admin_c', post(B, { name: 'x' }))
  add('block/اشتراك منتهٍ وعميل JSON', 'admin_c', post(B, { name: 'x' }, { headers: { Accept: 'application/json' } }))
  add('block/مدير المنصّة بلا متجر', 'super', post(B, { name: 'x' }))
  add('block/مبيعات المنصّة', 'psales', post(B, { name: 'x' }))
  for (const s of S) if (s.name.startsWith('preview/')) s.clock = true
  return S.filter((s) => !s.skip && Boolean(s.mail) === (process.env.C4_MAIL === '1'))
}
/** كلُّ فاعلٍ يرد في السيناريوهات: يُدخَل قبل اللقطة */
export const actorsOf = (list) => [...new Set(list.flatMap((d) => [d.as, ...d.steps.flatMap((x) => x.parallel ?? [x]).map((x) => x.as)]).filter(Boolean))]
