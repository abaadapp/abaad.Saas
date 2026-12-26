// T11W — مسارات الكتابة (الموظّفون/التكاملات) بطريقة T3C: كلّ حالة على Laravel ثمّ تُردّ القاعدة ثمّ على AdonisJS؛ تُقارَن الصفوف المكتوبة عمودًا بعمود والتحويل والوميض (toast/errors).
// T11W_GROUPS=E  يقصر التشغيل على مجموعاتٍ (للطفرات).
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { login, q, L, N, POC, check, both, page, nothing, finish, results } from '../t3c/lib.mjs'

const t0 = Date.now()
const want = (g) => !process.env.T11W_GROUPS || process.env.T11W_GROUPS.split(',').includes(g)
const uid = async (key) => Number((await q('select id from users where email = $1', [`${key}@poc.test`]))[0].id)
// Laravel يقرأ الموظّفين بلا ORDER BY (ترتيب الكومة): نرتّب الجدول فيزيائيًّا بالمعرّف قبل كلّ تشغيل ليتطابق الترتيب على النظامين
const post = (jar, path, body, opts = {}) => async (base) => { await q('cluster users using users_pkey'); return page(base, jar, 'POST', path, body, { referer: '/admin/employees', ...opts }) }

// ───── E: admin/employees/whatsapp-inbox ─────
if (want('E')) {
  const admin = await login('admin_a'), manager = await login('manager_a'), sales = await login('sales_a'), adminB = await login('admin_b')
  const ids = { manager: await uid('manager_a'), sales: await uid('sales_a'), acct: await uid('accountant_a'), cashier: await uid('cashier_a'), admin: await uid('admin_a'), b: await uid('admin_b') }
  const P = '/admin/employees/whatsapp-inbox'
  const lv = (o) => ({ levels: o })
  const level = async (key, v) => q('update users set whatsapp_inbox = $2 where email = $1', [`${key}@poc.test`, v])
  const was = Object.fromEntries((await q("select email, whatsapp_inbox from users where business_id = 1")).map((r) => [r.email, r.whatsapp_inbox]))
  try {
    await both('E-ok', 'المالك يمنح الردّ لمدير ومشاهدة لمبيعات', post(admin, P, lv({ [ids.manager]: 'reply', [ids.sales]: 'view' })))
    await both('E-ok', 'بلا تغيير ⇒ toast info', post(admin, P, lv({ [ids.manager]: 'none' })))
    await level('manager_a', 'reply')
    await both('E-ok', 'سحب الصلاحية none', post(admin, P, lv({ [ids.manager]: 'none' })))
    await both('E-ok', 'نفس المستوى مرّتين ثمّ آخر', post(admin, P, lv({ [ids.sales]: 'reply', [ids.acct]: 'view', [ids.cashier]: 'none' })))
    await both('E-ok', 'مفتاحٌ مكرَّر بصيغة أخرى ("01" و"1")', post(admin, P, lv({ [`0${ids.sales}`]: 'view', [String(ids.sales)]: 'reply' })))
    await both('E-ok', 'مصفوفة JSON بمفاتيح رقميّة (فهرس 0 ⇒ ليس في متجرك)', post(admin, P, lv(['view'])))
    // التحقّق
    for (const [n, body] of [['بلا levels', {}], ['levels فارغة', lv({})], ['levels نصّ', lv('reply')], ['مستوى خاطئ', lv({ [ids.sales]: 'admin' })], ['مستوى فارغ', lv({ [ids.sales]: '' })], ['مستوى رقم', lv({ [ids.sales]: 5 })], ['مستوى مصفوفة', lv({ [ids.sales]: ['view'] })], ['خطآن', lv({ [ids.sales]: 'x', [ids.acct]: 'y' })], ['مفتاح غير رقميّ', lv({ abc: 'view' })]])
      await both('E-val', n, post(admin, P, body))
    const big = {}; for (let i = 1; i <= 501; i++) big[i] = 'view'
    await both('E-val', '501 عنصرًا ⇒ max', post(admin, P, lv(big)))
    // الرفض
    await both('E-deny', 'موظّفٌ من متجرٍ آخر', post(admin, P, lv({ [ids.b]: 'view' })))
    await both('E-deny', 'تعديل حسابي', post(admin, P, lv({ [ids.admin]: 'view' })))
    await both('E-deny', 'غير موجود', post(admin, P, lv({ 999999: 'view' })))
    await both('E-deny', 'مالك آخر للنشاط (admin بلا تخصيص)', async (b) => { await q("update users set role = 'admin', permissions = null where email = 'accountant_a@poc.test'"); try { return await post(admin, P, lv({ [ids.acct]: 'view' }))(b) } finally { await q("update users set role = 'accountant' where email = 'accountant_a@poc.test'") } })
    // مدير مخوَّل يمنح: ما يملكه ولا يملكه
    await level('manager_a', 'reply')
    await both('E-mgr', 'مدير بالردّ يمنح مبيعات المشاهدة', post(manager, P, lv({ [ids.sales]: 'view' })))
    await both('E-mgr', 'مدير يمنح محاسبًا (أقسامٌ يملكها المحاسب فوق المدير؟)', post(manager, P, lv({ [ids.acct]: 'view' })))
    await both('E-mgr', 'مدير يمنح نفسه', post(manager, P, lv({ [ids.manager]: 'view' })))
    await both('E-mgr', 'مدير يمنح المالك', post(manager, P, lv({ [ids.admin]: 'view' })))
    // beyond: مدير بأقسامٍ محدودة يمنح موظّفًا يملك قسمًا لا يملكه المدير؛ وبلا قسم الموظّفين
    const perms0 = Object.fromEntries((await q("select email, permissions from users where email in ('manager_a@poc.test','sales_a@poc.test')")).map((r) => [r.email, r.permissions]))
    const setPerm = (key, list) => q('update users set permissions = $2 where email = $1', [`${key}@poc.test`, list === null ? null : JSON.stringify(list)])
    try {
      await setPerm('manager_a', ['employees', 'orders']); await setPerm('sales_a', ['orders', 'finance'])
      await both('E-beyond', 'مدير يمنح موظّفًا يملك قسم finance فوق المدير ⇒ رفض', post(manager, P, lv({ [ids.sales]: 'view' })))
      await setPerm('sales_a', ['orders']); await both('E-beyond', 'موظّفٌ بأقسامٍ ضمن أقسام المدير ⇒ يُمنح', post(manager, P, lv({ [ids.sales]: 'view' })))
      await setPerm('manager_a', ['orders']); await both('E-beyond', 'مدير بلا قسم الموظّفين ⇒ 403', post(manager, P, lv({ [ids.sales]: 'reply' })))
    } finally { for (const [em, v] of Object.entries(perms0)) await q('update users set permissions = $2 where email = $1', [em, v]) }
    await level('manager_a', 'reply')
    await level('manager_a', 'view')
    await both('E-gate', 'مدير بمشاهدة فقط ⇒ 403', post(manager, P, lv({ [ids.sales]: 'view' })))
    await level('manager_a', null)
    await both('E-gate', 'مدير بلا صلاحيّة ⇒ 403', post(manager, P, lv({ [ids.sales]: 'view' })))
    await both('E-gate', 'مبيعات بلا قسم الموظّفين ⇒ 403', post(sales, P, lv({ [ids.sales]: 'view' })))
    await both('E-gate', 'بلا رمز CSRF ⇒ 419', post(admin, P, lv({ [ids.sales]: 'view' }), { noCsrf: true }))
    await both('E-gate', 'مالك متجر آخر', post(adminB, P, lv({ [ids.b]: 'view' })))
    await q('update businesses set whatsapp_enabled = false where id = 1')
    await both('E-gate', 'واتساب مطفأ للمتجر ⇒ 404', post(admin, P, lv({ [ids.sales]: 'view' })))
    await q('update businesses set whatsapp_enabled = true where id = 1')
  } finally {
    for (const [email, v] of Object.entries(was)) await q('update users set whatsapp_inbox = $2 where email = $1', [email, v])
    await q('update businesses set whatsapp_enabled = true where id = 1')
  }
}

// ───── B: Permissions::beyond (مدير بأقسامٍ محدودة يمنح موظّفًا يملك ما لا يملكه) ─────
if (want('B')) {
  const manager = await login('manager_a')
  const sales = await uid('sales_a')
  const was = (await q("select email, permissions, whatsapp_inbox from users where email in ('manager_a@poc.test','sales_a@poc.test')"))
  const perm = (e, v) => q('update users set permissions = $2 where email = $1', [e, v === null ? null : JSON.stringify(v)])
  try {
    await q("update users set whatsapp_inbox = 'reply' where email = 'manager_a@poc.test'")
    await perm('manager_a@poc.test', ['employees', 'orders']); await perm('sales_a@poc.test', ['orders', 'finance'])
    for (const lvl of ['view', 'reply']) await both('B-beyond', `مدير بلا finance يمنح موظّفًا يملك finance (${lvl}) ⇒ رفض`, post(manager, '/admin/employees/whatsapp-inbox', { levels: { [sales]: lvl } }))
    await perm('sales_a@poc.test', ['orders']); await both('B-beyond', 'موظّفٌ بأقسامٍ ضمن أقسام المدير ⇒ يُمنح', post(manager, '/admin/employees/whatsapp-inbox', { levels: { [sales]: 'view' } }))
    await perm('sales_a@poc.test', ['orders', 'finance']); await perm('manager_a@poc.test', ['orders', 'finance'])
    await both('B-beyond', 'مدير بلا قسم الموظّفين ⇒ 403 (رفض البوّابة لا beyond)', post(manager, '/admin/employees/whatsapp-inbox', { levels: { [sales]: 'view' } }))
  } finally { for (const r of was) await q('update users set permissions = $2, whatsapp_inbox = $3 where email = $1', [r.email, r.permissions === null ? null : JSON.stringify(r.permissions), r.whatsapp_inbox]) }
}

// ───── I: admin/integrations/whatsapp/{numbers,mode,auto-reply,guided-orders} ─────
if (want('I')) {
  const admin = await login('admin_a'), manager = await login('manager_a'), sales = await login('sales_a'), adminB = await login('admin_b')
  const api = Number((await q("select id from whatsapp_connections where business_id = 1 and coalesce(coalesce(coexistence,false),false) = false order by id limit 1"))[0].id)
  const c0 = (await q('select * from whatsapp_connections where id = $1', [api]))[0]
  const b0 = (await q('select whatsapp_mode, whatsapp_own_allowed, whatsapp_shared_allowed from businesses where id = 1'))[0]
  const base = '/admin/integrations/whatsapp'
  const refer = '/admin/integrations/whatsapp'
  const p = (jar, path, body, o = {}) => async (b) => page(b, jar, 'POST', base + path, body, { referer: refer, ...o })
  const setC = (sql, v = []) => q(`update whatsapp_connections set ${sql} where id = ${api}`, v)
  const resetC = async () => { await setC('billing_exempt = $1, access_token = $2, status = $3, link_type = $4, billing_state = $5, link_problem = $6, waba_id = $7', [c0.billing_exempt, c0.access_token, c0.status, c0.link_type, c0.billing_state, c0.link_problem, c0.waba_id]); await q("delete from whatsapp_billings"); await q('delete from whatsapp_sender_adoptions'); await q("update businesses set whatsapp_mode = $1, whatsapp_own_allowed = $2, whatsapp_shared_allowed = $3 where id = 1", [b0.whatsapp_mode, b0.whatsapp_own_allowed, b0.whatsapp_shared_allowed]) }
  const settingsBefore = (await q("select * from settings where business_id = 1 and (key like 'whatsapp_%')")).map((r) => r.id)
  try {
    await resetC()
    // numbers
    await both('I-numbers', 'اختيار رقم API للإشعارات', p(admin, '/numbers', { notifications: 'api' }))
    await both('I-numbers', 'اختيار رقم تطبيق الأعمال (غير مربوط/غير نشط)', p(admin, '/numbers', { notifications: 'business_app' }))
    await both('I-numbers', 'الحملات API والإشعارات مسح', p(admin, '/numbers', { campaigns: 'api', notifications: null }))
    await both('I-numbers', 'قيمةٌ فارغة تمسح', p(admin, '/numbers', { notifications: '' }))
    await both('I-numbers', 'قيمة غير صالحة', p(admin, '/numbers', { notifications: 'sms' }))
    await both('I-numbers', 'قيمة غير نصّيّة', p(admin, '/numbers', { campaigns: ['api'] }))
    await both('I-numbers', 'بلا مفاتيح', p(admin, '/numbers', {}))
    await q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'whatsapp_number_notifications', 'api', now(), now())")
    await both('I-numbers', 'اختيارٌ محفوظ يُعاد بالقيمة نفسها (بلا تحديث)', p(admin, '/numbers', { notifications: 'api' }))
    await both('I-numbers', 'اختيارٌ محفوظ يُمسح', p(admin, '/numbers', { notifications: null }))
    await q("delete from settings where business_id = 1 and key = 'whatsapp_number_notifications'")
    // mode
    for (const [n, body] of [['بلا mode', {}], ['mode فارغ', { mode: '' }], ['mode غير صالح', { mode: 'x' }], ['mode مصفوفة', { mode: ['abaad_shared'] }], ['mode رقم', { mode: 5 }]]) await both('I-mode', n, p(admin, '/mode', body))
    await both('I-mode', 'التحويل إلى رقم أبعاد من رقم المتجر', async (b) => { await q("update businesses set whatsapp_mode = 'business_own' where id = 1"); return p(admin, '/mode', { mode: 'abaad_shared' })(b) })
    await q("update businesses set whatsapp_mode = 'abaad_shared' where id = 1")
    await both('I-mode', 'الوضع نفسه (بلا تغيير)', p(admin, '/mode', { mode: 'abaad_shared' }))
    await q("insert into whatsapp_sender_adoptions (business_id, whatsapp_connection_id, phone_number_id, via, state, next_check_at, created_at, updated_at) values (1, $1, 'T11A0001', 'link', 'checking', now(), now(), now())", [api]).catch(() => null)
    await both('I-mode', 'اختيار رقم أبعاد يغلق فحصًا مفتوحًا', p(admin, '/mode', { mode: 'abaad_shared' }))
    await q('delete from whatsapp_sender_adoptions')
    await q('update businesses set whatsapp_shared_allowed = false where id = 1'); await both('I-mode', 'رقم أبعاد مغلق على المتجر', p(admin, '/mode', { mode: 'abaad_shared' })); await q('update businesses set whatsapp_shared_allowed = $1 where id = 1', [b0.whatsapp_shared_allowed])
    await q('update businesses set whatsapp_own_allowed = false where id = 1'); await both('I-mode', 'رقم المتجر غير مأذون', p(admin, '/mode', { mode: 'business_own' })); await q('update businesses set whatsapp_own_allowed = true where id = 1')
    await setC("access_token = null"); await both('I-mode', 'رقم المتجر بلا رمز', p(admin, '/mode', { mode: 'business_own' })); await setC('access_token = $1', [c0.access_token])
    await setC("billing_exempt = true"); await both('I-mode', 'رقم معفى جاهز بلا اعتماد', p(admin, '/mode', { mode: 'business_own' }))
    await q("insert into whatsapp_sender_adoptions (business_id, whatsapp_connection_id, phone_number_id, via, state, created_at, updated_at) values (1, $1, 'T11A0001', 'link', 'adopted', now(), now())", [api])
    await both('I-mode', 'رقم معفى معتمَد ⇒ يُحوَّل', p(admin, '/mode', { mode: 'business_own' }))
    await setC('access_token = null'); await both('I-mode', 'رقم معفى معتمَد لكنّ رمزه مفقود ⇒ لا يُحوَّل', p(admin, '/mode', { mode: 'business_own' })); await setC('access_token = $1', [c0.access_token])
    await q('delete from whatsapp_sender_adoptions')
    await setC("billing_exempt = false"); await both('I-mode', 'قفل الفوترة: غير مثبت', p(admin, '/mode', { mode: 'business_own' }))
    await q("insert into whatsapp_billings (business_id, waba_id, state, created_at, updated_at) values (1, 'T11WABAA', 'proven', now(), now())")
    await both('I-mode', 'قفل الفوترة: مثبت بلا اعتماد ⇒ يُحوَّل', p(admin, '/mode', { mode: 'business_own' }))
    await q("insert into whatsapp_sender_adoptions (business_id, whatsapp_connection_id, phone_number_id, via, state, next_check_at, created_at, updated_at) values (1, $1, 'T11A0001', 'link', 'checking', now(), now(), now())", [api])
    await both('I-mode', 'قفل الفوترة: مثبت وفحصٌ مفتوح ⇒ رقمك قيد التحقّق', p(admin, '/mode', { mode: 'business_own' }))
    await q('delete from whatsapp_sender_adoptions'); await q('delete from whatsapp_billings')
    await both('I-mode', 'مدير ينفّذ التحويل (لا يملك قسم التكاملات؟)', p(manager, '/mode', { mode: 'abaad_shared' }))
    await resetC()
    // auto-reply
    const ar = (o) => ({ enabled: true, ar: 'مرحبًا', en: 'Hello', branch_id: null, cooldown_hours: 12, ...o })
    await both('I-auto', 'حفظ كامل', p(admin, '/auto-reply', ar({})))
    await both('I-auto', 'تعطيل', p(admin, '/auto-reply', ar({ enabled: false })))
    await both('I-auto', 'enabled بصيغ 0/1/نصّ', p(admin, '/auto-reply', ar({ enabled: '0' })))
    await both('I-auto', 'enabled = "1"', p(admin, '/auto-reply', ar({ enabled: '1' })))
    await both('I-auto', 'enabled = "yes" غير صالح', p(admin, '/auto-reply', ar({ enabled: 'yes' })))
    await both('I-auto', 'بلا enabled', p(admin, '/auto-reply', { cooldown_hours: 12 }))
    await both('I-auto', 'بلا cooldown', p(admin, '/auto-reply', { enabled: true }))
    for (const c of [0, 1, 168, 169, 'x', 12.5, '٢٤']) await both('I-auto', `cooldown ${c}`, p(admin, '/auto-reply', ar({ cooldown_hours: c })))
    await both('I-auto', 'نصٌّ 900 حرفًا', p(admin, '/auto-reply', ar({ ar: 'أ'.repeat(900) })))
    await both('I-auto', 'نصٌّ 901 حرفًا', p(admin, '/auto-reply', ar({ ar: 'أ'.repeat(901), en: 'x'.repeat(901) })))
    await both('I-auto', 'نصّان فارغان', p(admin, '/auto-reply', ar({ ar: '', en: '   ' })))
    await both('I-auto', 'نصٌّ بأرقام عربيّة وفراغات', p(admin, '/auto-reply', ar({ ar: '  ٣ ساعات  ', en: ' 3 h ' })))
    const br = Number((await q('select id from branches where business_id = 1 order by id limit 1'))[0].id), brB = Number((await q('select id from branches where business_id = 2 order by id limit 1'))[0].id)
    await both('I-auto', 'فرعٌ من المتجر', p(admin, '/auto-reply', ar({ branch_id: br })))
    await both('I-auto', 'فرعٌ من متجرٍ آخر ⇒ يُهمَل', p(admin, '/auto-reply', ar({ branch_id: brB })))
    await both('I-auto', 'فرعٌ غير موجود', p(admin, '/auto-reply', ar({ branch_id: 99999 })))
    await both('I-auto', 'فرعٌ غير رقميّ', p(admin, '/auto-reply', ar({ branch_id: 'abc' })))
    await both('I-auto', 'ar مصفوفة', p(admin, '/auto-reply', ar({ ar: ['x'] })))
    await both('I-auto', 'بلا تغيير مرّةً ثانية', async (b) => { await q("delete from settings where business_id = 1 and key like 'whatsapp_autoreply%'"); for (const [k, v] of [['enabled', '1'], ['ar', 'مرحبًا'], ['en', 'Hello'], ['cooldown_hours', '12']]) await q("insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, $2, now(), now())", ['whatsapp_autoreply_' + k, v]); return p(admin, '/auto-reply', ar({}))(b) })
    await q("delete from settings where business_id = 1 and key like 'whatsapp_autoreply%'")
    await both('I-auto', 'مدير ينفّذ ⇒ رفضٌ بصاحب الحساب أو مديره', p(manager, '/auto-reply', ar({})))
    // guided orders
    await both('I-guided', 'متجرٌ غير مأذون له ⇒ 404', p(admin, '/guided-orders', { enabled: true }))
    // بوّابات
    for (const path of ['/numbers', '/mode', '/auto-reply', '/guided-orders']) {
      await both('I-gate', `${path} بلا CSRF ⇒ 419`, p(admin, path, { mode: 'abaad_shared' }, { noCsrf: true }))
      await both('I-gate', `${path} مبيعات بلا قسم التكاملات ⇒ 403`, p(sales, path, { mode: 'abaad_shared' }))
      await both('I-gate', `${path} متجر آخر`, p(adminB, path, { mode: 'abaad_shared', enabled: true, cooldown_hours: 3 }))
    }
    await q(`update plans set capabilities = '["products"]' where id = 1`)
    await both('I-gate', 'الباقة بلا واتساب ⇒ 403', p(admin, '/mode', { mode: 'abaad_shared' }))
    await q('update plans set capabilities = null where id = 1')
    await q("update plans set capabilities = null where id = 1")
  } finally {
    await resetC(); await q("delete from settings where business_id = 1 and key like 'whatsapp_%' and not (id = any($1::bigint[]))", [settingsBefore])
  }
}

// ───── G: الطلبات الآليّة (guided-orders) لمتجرٍ مأذون له — يُشغَّل بـT11W_GUIDED=1 (يُصدّر WHATSAPP_GUIDED_ORDERS_BUSINESSES=1,5 للخادمين والأوراكل) ─────
if (want('G') && process.env.T11W_GUIDED === '1') {
  const admin = await login('admin_a'), manager = await login('manager_a')
  const enc = (v) => execFileSync('php', ['-r', `require '${POC}/t4/boot.php'; echo Illuminate\\Support\\Facades\\Crypt::encryptString('${v}');`], { env: process.env }).toString()
  const p = (jar, body, o = {}) => async (b) => page(b, jar, 'POST', '/admin/integrations/whatsapp/guided-orders', body, { referer: '/admin/integrations/whatsapp', ...o })
  const biz = (await q('select whatsapp_mode, whatsapp_own_allowed, customer_invoice_preparation_enabled from businesses where id = 1'))[0]
  const api = Number((await q("select id from whatsapp_connections where business_id = 1 and coalesce(coexistence,false) = false order by id limit 1"))[0].id)
  const c0 = (await q('select * from whatsapp_connections where id = $1', [api]))[0]
  const settingsBefore = (await q("select id from settings where business_id = 1 and key like 'whatsapp_%'")).map((r) => r.id)
  const cleanup = async () => {
    await q('delete from payment_gateways where business_id = 1'); await q('delete from whatsapp_sender_adoptions')
    await q('update businesses set whatsapp_mode = $1, whatsapp_own_allowed = $2, customer_invoice_preparation_enabled = $3 where id = 1', [biz.whatsapp_mode, biz.whatsapp_own_allowed, biz.customer_invoice_preparation_enabled])
    await q('update whatsapp_connections set billing_exempt = $2 where id = $1', [api, c0.billing_exempt])
    await q("delete from settings where business_id = 1 and key like 'whatsapp_%' and not (id = any($1::bigint[]))", [settingsBefore])
  }
  try {
    await cleanup()
    await both('G-ok', 'تشغيل بلا شروط ⇒ حُفظ ولا تعمل', p(admin, { enabled: true }))
    await both('G-ok', 'إيقاف', p(admin, { enabled: false }))
    await both('G-ok', 'enabled "0"', p(admin, { enabled: '0' }))
    await both('G-ok', 'enabled غير صالح', p(admin, { enabled: 'maybe' }))
    await both('G-ok', 'بلا enabled', p(admin, {}))
    await both('G-ok', 'مدير ⇒ رفض', p(manager, { enabled: true }))
    // الشروط كلّها قائمة
    await q("update businesses set whatsapp_mode = 'business_own', whatsapp_own_allowed = true, customer_invoice_preparation_enabled = true where id = 1")
    await q('update whatsapp_connections set billing_exempt = true where id = $1', [api])
    await both('G-ok', 'الرقم والصندوق والتجهيز بلا رابط دفع', p(admin, { enabled: true }))
    await q("insert into payment_gateways (business_id, provider, mode, active, public_key, secret_key, hmac_secret, api_key, card_integration_id, created_at, updated_at) values (1, 'paymob', 'test', true, 'pk', $1, $2, $3, '123', now(), now())", [enc('sk'), enc('hm'), enc('ak')])
    await both('G-ok', 'كلّ الشروط ⇒ حُفظ إعداد الطلبات الآلية', p(admin, { enabled: true }))
    await q("update payment_gateways set mode = 'weird' where business_id = 1"); await both('G-ok', 'Paymob بوضعٍ غير معروف', p(admin, { enabled: true }))
    await q("update payment_gateways set mode = 'live', active = false where business_id = 1"); await both('G-ok', 'Paymob غير مفعّل', p(admin, { enabled: true }))
    await q("update payment_gateways set active = true, api_key = null where business_id = 1"); await both('G-ok', 'Paymob بلا api_key', p(admin, { enabled: true }))
    await q("update payment_gateways set api_key = $1, card_integration_id = null where business_id = 1", [enc('ak')]); await both('G-ok', 'Paymob بلا رقم تكامل البطاقة', p(admin, { enabled: true }))
  } finally { await cleanup() }
}

finish(resolve(POC, 'results', process.env.T11W_OUT ?? 't11w-run.json'), t0)
const failed = results.filter((r) => !r.ok).length
process.exit(failed ? 1 : 0)
