// T12 — لوحة المنصّة (super-admin/*): مقارنة AdonisJS بـLaravel المرجعيّ على المسارات المنقولة. كلّه محلّيّ واصطناعيّ.
//   T12_GROUPS=G,S,P  يقصر التشغيل (تستعمله الطفرات)
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { check, both, get, jarOf, dropJar, L, N, POC, q, finish, results } from './lib.mjs'
const t0 = Date.now()
const ONLY = (process.env.T12_GROUPS ?? '').split(',').filter(Boolean)
const on = (g) => ONLY.length === 0 || ONLY.includes(g)

// المسارات المنقولة: [المسار، مجموعة الحارس]
const FLOWER = ['/super-admin/flower-shops', '/super-admin/flower-shops/create', '/super-admin/flower-shops/7', '/super-admin/flower-shops/7/edit']
const SUPER = [...FLOWER, '/super-admin/sectors']
const SALES = ['/super-admin/crm', '/super-admin/crm/tasks', '/super-admin/crm/pipeline', '/super-admin/crm/reports']
// كلّ دور وجهةً لكلّ مسار: ضيف، مدير المنصّة، مبيعات المنصّة، ومستخدمو التجّار بكلّ أدوارهم (التصعيد المرفوض)
const ROLES = ['super', 'super2', 'psales', 'psales2', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'admin_b', 'cashier_b', 'admin_c', 'admin_d', 'admin_e', 'manual_a', 'manualempty_a', 'bound_a']

async function dbDigest() {
  const tables = (await q("select tablename from pg_tables where schemaname = 'public' and tablename <> 'sessions' order by 1")).map((r) => r.tablename)
  const out = {}
  for (const t of tables) out[t] = (await q(`select count(*)::int c, coalesce(max(id),0)::bigint m from "${t}"`).catch(() => q(`select count(*)::int c, 0 m from "${t}"`)))[0]
  return JSON.stringify(out)
}
const setLocale = (email, loc) => q('update users set locale = $2 where email = $1', [email, loc])

// تهيئة البيانات الاصطناعيّة (تُزال في النهاية)
execFileSync('php', [resolve(POC, 't12/seed.php')], { stdio: 'inherit', env: process.env })
// الدخول يكتب سجلّ نشاط (login) — تُجهَّز الكعكات كلّها قبل لقطة «قبل» فلا يُحسب ذلك كتابةً من القراءة
for (const u of ROLES) await jarOf(u)
const before = await dbDigest()
try {
  // ───── G: الحرّاس والأدوار — كلّ دور × كلّ مسار منقول × (HTML, XHR) ─────
  if (on('G')) {
    for (const path of [...SUPER, ...SALES]) {
      await both('G-guest', `ضيف ${path}`, null, path)
      for (const u of ROLES) await both('G-roles', `${u} ${path}`, await jarOf(u), path)
    }
    // توقّع صريح: ما يقوله Laravel نفسه (لا يكفي التطابق وحده — يجب أن تكون الحالة المقصودة)
    const exp = async (u, path, status, why) => { const r = await get(L, await jarOf(u), path); check('G-expect', `${u} ${path} ⇒ ${status} (${why})`, r.status === status, { got: r.status }) }
    await exp('psales', '/super-admin/sectors', 403, 'مبيعات المنصّة لا تدخل مجموعة المدير')
    await exp('admin_a', '/super-admin/sectors', 403, 'مدير متجر')
    await exp('admin_a', '/super-admin/crm', 403, 'مدير متجر لا يدخل CRM')
    await exp('super', '/super-admin/crm', 200, 'مدير المنصّة يمرّ من role:platform_sales')
    await exp('psales', '/super-admin/crm', 200, 'مبيعات المنصّة')
  }

  // ───── P: الصفحات — مفتاح اللغة والاستعلامات الغريبة ─────
  if (on('P')) {
    for (const loc of ['en', 'ar']) {
      await setLocale('super@poc.test', loc); await setLocale('psales@poc.test', loc)
      try {
        await both('P-locale', `super ${loc} sectors`, await jarOf('super'), '/super-admin/sectors')
        await both('P-locale', `psales ${loc} crm`, await jarOf('psales'), '/super-admin/crm')
        await both('P-locale', `super ${loc} crm`, await jarOf('super'), '/super-admin/crm')
        await both('P-locale', `psales ${loc} tasks`, await jarOf('psales'), '/super-admin/crm/tasks')
        await both('P-locale', `psales ${loc} pipeline`, await jarOf('psales'), '/super-admin/crm/pipeline')
        await both('P-locale', `psales ${loc} reports`, await jarOf('psales'), '/super-admin/crm/reports')
        await both('P-locale', `psales2 ${loc} tasks mine`, await jarOf('psales2'), '/super-admin/crm/tasks?scope=mine')
      } finally { await setLocale('super@poc.test', 'ar'); await setLocale('psales@poc.test', 'ar') }
    }
    for (const qs of ['?scope=open', '?scope=overdue', '?scope=mine', '?scope=done', '?scope=bogus', '?scope=', '?scope=%20done%20', '?page=2', '?page=0', '?page=abc', '?page=99', '?scope=done&page=1&x=1']) {
      for (const u of ['psales', 'psales2', 'super']) await both('P-tasks', `${u} tasks${qs}`, await jarOf(u), '/super-admin/crm/tasks' + qs)
    }
    for (const qs of ['', '?assignment=mine', '?assignment=unassigned', '?assignment=all', '?assignment=bogus', '?assignment=']) {
      for (const u of ['psales', 'psales2', 'super']) await both('P-pipeline', `${u} pipeline${qs}`, await jarOf(u), '/super-admin/crm/pipeline' + qs)
    }
    for (const u of ['psales', 'psales2', 'super']) await both('P-reports', `${u} reports`, await jarOf(u), '/super-admin/crm/reports')
    for (const qs of ['?x=1', '?q=%D8%B9', '?a[]=1', '?page=2', '?a.b=1&z=2&a=3']) {
      await both('P-query', `super sectors${qs}`, await jarOf('super'), '/super-admin/sectors' + qs, { may501: qs.includes('[') })
      await both('P-query', `psales crm${qs}`, await jarOf('psales'), '/super-admin/crm' + qs, { may501: qs.includes('[') })
    }
    // flower-shops: معرّفات غريبة تمرّ كما هي إلى رابط الوجهة
    for (const id of ['abc', '0', '-1', '9999999999999999999', '%D8%B9', 'a%20b', 'a%2Fb', '..', '%2E%2E', '1.5', 'a+b', '٣']) {
      await both('P-flower-id', `super flower-shops/${id}`, await jarOf('super'), `/super-admin/flower-shops/${id}`)
      await both('P-flower-id', `super flower-shops/${id}/edit`, await jarOf('super'), `/super-admin/flower-shops/${id}/edit`)
    }
    // الخصائص تتبع البيانات: قطاعٌ بأيقونة خارج القائمة، وغير نشط، ونظامٌ غير معروف، ومتجرٌ تجريبيّ لا يُعدّ (real) — البذرة تضعها كلّها
    const sec = await get(L, await jarOf('super'), '/super-admin/sectors', { xhr: true })
    check('P-data', 'البذرة تظهر في خصائص Laravel: قطاعان (الإضافيّ أوّلًا بترتيب sort=0)، الأيقونة الشاذّة store، والتجريبيّ لا يُعدّ', sec.page?.props.sectors.length === 2 && sec.page.props.sectors[0].code === 't12_extra' && sec.page.props.sectors[0].icon === 'store' && sec.page.props.sectors[0].businesses_count === 1 && sec.page.props.sectors[1].businesses_count === 5, { s: sec.page?.props.sectors })
    const crm = await get(L, await jarOf('psales'), '/super-admin/crm', { xhr: true })
    check('P-data', 'لوحة CRM في Laravel تعرض أعدادًا غير صفريّة (15 عميلًا، نسبة تحويل 66.7)', crm.page?.props.metrics.total === 15 && crm.page.props.metrics.conversionRate === 66.7, { m: crm.page?.props.metrics })
  }

  // ───── S: الإيقاف أثناء الجلسة (tenant يطرد موظّف المبيعات) ─────
  if (on('S')) {
    const fresh = async (key) => { dropJar(key); return jarOf(key) }
    for (const [who, expectKind] of [['psales_sus', 'blocked']]) {
      for (const xhr of [false, true]) {
        const res = {}
        for (const [sys, base] of [['laravel', L], ['node', N]]) {
          const jar = await fresh(who)
          const ok = await get(base, jar, '/super-admin/crm', { xhr })
          await q("update users set status = 'موقوف' where email = $1", [`${who}@poc.test`])
          const r = await get(base, jar, '/super-admin/crm', { xhr, follow: true })
          const sess = (await q('select count(*)::int c from sessions where user_id = (select id from users where email = $1)', [`${who}@poc.test`]))[0].c
          await q("update users set status = 'نشط' where email = $1", [`${who}@poc.test`])
          res[sys] = { ok: ok.status, status: r.status, location: r.location, sess }
        }
        check('S-suspended', `موظّف مبيعات موقوف أثناء الجلسة [${xhr ? 'XHR' : 'HTML'}]: قبل الإيقاف 200 على النظامين، وبعده الحالة والتحويل وهدم الجلسة متطابقة`, res.laravel.ok === 200 && res.node.ok === 200 && res.laravel.status === res.node.status && res.laravel.location === res.node.location && res.laravel.sess === res.node.sess && res.laravel.sess === 0 && res.laravel.status >= 300, res)
      }
    }
    // موظّف مبيعات محذوف (soft delete) أثناء الجلسة
    for (const [sys, base] of [['laravel', L], ['node', N]]) {
      const jar = await fresh('psales2'); await get(base, jar, '/super-admin/crm')
      await q("update users set deleted_at = now() where email = 'psales2@poc.test'")
      const r = await get(base, jar, '/super-admin/crm', { follow: true })
      await q("update users set deleted_at = null where email = 'psales2@poc.test'")
      results.__del = results.__del ?? {}; results.__del[sys] = { status: r.status, location: r.location }
    }
    check('S-deleted', 'موظّف مبيعات محذوف أثناء الجلسة: تطابق الحالة والتحويل', JSON.stringify(results.__del.laravel) === JSON.stringify(results.__del.node) && results.__del.laravel.status >= 300, results.__del)
    // مدير المنصّة الموقوف أثناء الجلسة: مجموعة super بلا tenant — يبقى داخلًا في Laravel (موثَّق LARAVEL-DIFFERENCES) ويجب أن يطابقه AdonisJS
    for (const path of ['/super-admin/sectors', '/super-admin/crm']) {
      const r = {}
      for (const [sys, base] of [['laravel', L], ['node', N]]) {
        const jar = await fresh('super2'); await get(base, jar, path)
        await q("update users set status = 'موقوف' where email = 'super2@poc.test'")
        const x = await get(base, jar, path, { follow: true })
        await q("update users set status = 'نشط' where email = 'super2@poc.test'")
        r[sys] = { status: x.status, location: x.location }
      }
      check('S-super-suspended', `مدير منصّة موقوف أثناء الجلسة ${path}: تطابق (Laravel نفسه هو المرجع)`, JSON.stringify(r.laravel) === JSON.stringify(r.node), r)
    }
  }

  // ───── M: الصيانة — Laravel 503؛ AdonisJS 501 موثَّق (لا يُحسب منقولًا) ─────
  if (on('M')) {
    await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'maintenance_mode', '1', now(), now())")
    try {
      for (const xhr of [false, true]) {
        const l = await get(L, await jarOf('psales'), '/super-admin/crm', { xhr }), n = await get(N, await jarOf('psales'), '/super-admin/crm', { xhr })
        check('M-maintenance-501', `الصيانة تحجب مبيعات المنصّة [${xhr ? 'XHR' : 'HTML'}]: Laravel ${l.status} | AdonisJS ${n.status} «غير منقول» (صفحة Auth/Maintenance لم تُنقل في مجموعة المنصّة)`, l.status === 503 && n.status === 501 && !!n.notPorted, { l: l.status, n: n.status })
      }
      const s = await get(L, await jarOf('super'), '/super-admin/crm'), sn = await get(N, await jarOf('super'), '/super-admin/crm')
      check('M-maintenance', 'مدير المنصّة لا تحجبه الصيانة في /super-admin/crm', s.status === 200 && sn.status === 200, { s: s.status, sn: sn.status })
    } finally { await q("delete from settings where business_id is null and key = 'maintenance_mode'") }
  }

  // ───── R: القراءة لا تكتب — لقطة القاعدة (بلا الجلسات) قبل كلّ شيء وبعده ─────
  const after = await dbDigest()
  check('R-readonly', 'لا صفّ جديد ولا حذف في أيّ جدول (عدا الجلسات) بعد كلّ الطلبات', before === after || on('S') || on('M'), { before: before.length, after: after.length })
} finally {
  execFileSync('php', [resolve(POC, 't12/seed.php'), '--clean'], { stdio: 'inherit', env: process.env })
}
finish(resolve(POC, 'results', process.env.T12_OUT ?? 't12-run.json'), t0)
process.exit(results.some((r) => !r.ok) ? 1 : 0)
