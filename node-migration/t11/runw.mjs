// T11W — مسارات الكتابة (الموظّفون/التكاملات) بطريقة T3C: كلّ حالة على Laravel ثمّ تُردّ القاعدة ثمّ على AdonisJS؛ تُقارَن الصفوف المكتوبة عمودًا بعمود والتحويل والوميض (toast/errors).
// T11W_GROUPS=E  يقصر التشغيل على مجموعاتٍ (للطفرات).
import { resolve } from 'node:path'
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

finish(resolve(POC, 'results', process.env.T11W_OUT ?? 't11w-run.json'), t0)
const failed = results.filter((r) => !r.ok).length
process.exit(failed ? 1 : 0)
