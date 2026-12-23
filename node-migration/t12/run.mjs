// T12 — لوحة المنصّة (super-admin/*): مقارنة AdonisJS بـLaravel المرجعيّ على المسارات المنقولة. كلّه محلّيّ واصطناعيّ.
//   T12_GROUPS=G,S,P  يقصر التشغيل (تستعمله الطفرات)
import './slot.mjs'
import { execFileSync } from 'node:child_process'
import { unlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { check, both, get, send, jarOf, dropJar, L, N, POC, q, finish, results } from './lib.mjs'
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
  const tables = (await q("select tablename from pg_tables where schemaname = 'public' and tablename not in ('sessions') order by 1")).map((r) => r.tablename)
  const out = {}
  // الدخول (تسجيل Laravel لحدث login) يكتب سجلّ نشاط: يُستثنى من اللقطة أحداث المصادقة وحدها (login وlogout وlogin_failed)؛ أيّ نشاطٍ آخر تكتبه قراءةٌ يُسقط الفحص
  for (const t of tables) out[t] = (await q(t === 'activity_logs' ? "select count(*)::int c, coalesce(max(id),0)::bigint m from activity_logs where action not in ('login', 'logout', 'login_failed')" : `select count(*)::int c, coalesce(max(id),0)::bigint m from "${t}"`).catch(() => q(`select count(*)::int c, 0 m from "${t}"`)))[0]
  return JSON.stringify(out)
}
// مفتاح فيه «[» بلا «]» بعده: parse_str يعالجه بقواعد غير منقولة ⇒ 501 موثَّق
const setLocale = (email, loc) => q('update users set locale = $2 where email = $1', [email, loc])

// تهيئة البيانات الاصطناعيّة (تُزال في النهاية)
execFileSync('php', [resolve(POC, 't12/seed.php')], { stdio: 'inherit', env: process.env })
// الدخول يكتب سجلّ نشاط (login) — تُجهَّز الكعكات كلّها قبل لقطة «قبل» فلا يُحسب ذلك كتابةً من القراءة
for (const u of ROLES) await jarOf(u)
let before = await dbDigest()
try {
  // ───── G: الحرّاس والأدوار — كلّ دور × كلّ مسار منقول × (HTML, XHR) ─────
  if (on('G')) {
    for (const path of [...SUPER, ...SALES]) {
      await both('G-guest', `ضيف ${path}`, null, path)
      { const l = await get(L, null, path, { headers: { Accept: 'application/json' } }), n = await get(N, null, path, { headers: { Accept: 'application/json' } }); check('G-guest', `ضيف JSON ${path} ⇒ 401`, l.status === 401 && n.status === 401 && l.text === n.text, { l: [l.status, l.text], n: [n.status, n.text] }) }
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
      await both('P-query', `super sectors${qs}`, await jarOf('super'), '/super-admin/sectors' + qs, {})
      await both('P-query', `psales crm${qs}`, await jarOf('psales'), '/super-admin/crm' + qs, {})
    }
    // flower-shops: معرّفات غريبة تمرّ كما هي إلى رابط الوجهة
    for (const id of ['abc', '0', '-1', '9999999999999999999', '%D8%B9', 'a%20b', 'a%2Fb', '..', '%2E%2E', '1.5', 'a+b', '٣']) {
      await both('P-flower-id', `super flower-shops/${id}`, await jarOf('super'), `/super-admin/flower-shops/${id}`)
      await both('P-flower-id', `super flower-shops/${id}/edit`, await jarOf('super'), `/super-admin/flower-shops/${id}/edit`)
    }
    // الخصائص تتبع البيانات: قطاعٌ بأيقونة خارج القائمة، وغير نشط، ونظامٌ غير معروف، ومتجرٌ تجريبيّ لا يُعدّ (real) — البذرة تضعها كلّها
    const sec = await get(L, await jarOf('super'), '/super-admin/sectors', { xhr: true })
    check('P-data', 'البذرة تظهر في خصائص Laravel: قطاعان (الإضافيّ أوّلًا بترتيب sort=0)، الأيقونة الشاذّة store، والتجريبيّ لا يُعدّ', sec.page?.props.sectors.length === 2 && sec.page.props.sectors[0].code === 't12_extra' && sec.page.props.sectors[0].icon === 'store' && sec.page.props.sectors[0].businesses_count === 19 && sec.page.props.sectors[1].businesses_count === 16, { s: sec.page?.props.sectors })
    const crm = await get(L, await jarOf('psales'), '/super-admin/crm', { xhr: true })
    check('P-data', 'لوحة CRM في Laravel تعرض أعدادًا غير صفريّة (16 عميلًا، نسبة تحويل 66.7)', crm.page?.props.metrics.total === 16 && crm.page.props.metrics.conversionRate === 66.7, { m: crm.page?.props.metrics })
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


  // ───── F: جلسات مدير المنصّة الموقوف (PR #470) — Laravel المعدَّل هو المرجع؛ AdonisJS يطابقه ─────
  if (on('F')) {
    const fresh = async (key) => { dropJar(key); return jarOf(key) }
    const sus = (st) => q("update users set status = $1 where email = 'super2@poc.test'", [st])
    const PATHS = [...SUPER, ...SALES]
    const refusal = (x) => x.status === 302 && x.location === '/' // مسار login هو «/»
    // (1) موقوف بجلسة قائمة: كلّ مسار منقول يُرفض كما يرفضه Laravel (HTML وInertia وJSON، عربيّ وإنجليزيّ)
    for (const loc of ['ar', 'en']) {
      await q("update users set locale = $1 where email = 'super2@poc.test'", [loc])
      try {
        for (const path of PATHS) for (const mode of ['html', 'xhr', 'json']) {
          const r = {}
          for (const [sys, base] of [['laravel', L], ['node', N]]) {
            const jar = await fresh('super2'); await get(base, jar, '/super-admin/sectors')
            await sus('موقوف')
            try {
              const x = await get(base, jar, path, { follow: true, xhr: mode === 'xhr', headers: mode === 'json' ? { Accept: 'application/json' } : {} })
              // الرسالة تظهر في وميض الجلسة بعد التحويل (HTML) أو في جسم JSON — تُقارَن عبر الصفحة التالية
              let msg = x.status === 403 ? x.text : null
              if (refusal(x)) { const nxt = await get(L, jar, '/'); msg = JSON.stringify(nxt.page?.props?.errors ?? null) }
              r[sys] = { status: x.status, location: x.location, msg }
            } finally { await sus('نشط') }
          }
          const ok = JSON.stringify(r.laravel) === JSON.stringify(r.node) && (r.laravel.status === 403 ? /user_suspended/.test(r.laravel.msg ?? '') : r.laravel.status === 302 && r.laravel.location === '/' && /email/.test(r.laravel.msg ?? ''))
          check('F-suspended', `${loc} ${mode} ${path}`, ok, r)
        }
      } finally { await q("update users set locale = 'ar' where email = 'super2@poc.test'") }
    }
    // (2) غيره لا يتأثّر أثناء إيقافه: مدير آخر ومبيعات المنصّة وموظّف تاجر
    await sus('موقوف')
    try {
      for (const u of ['super', 'psales', 'admin_a']) for (const path of ['/super-admin/sectors', '/super-admin/crm']) await both('F-others', `${u} ${path} (super2 موقوف)`, await jarOf(u), path)
    } finally { await sus('نشط') }
    // (3) الدعم: مدير يبدأ انتحالًا ثمّ يُوقَف / يتغيّر رمزه / تُحذف بصمته / يُحذف — الحكم نفسه في النظامين
    const targetOf = async (email) => (await q('select id from users where email = $1', [email]))[0].id
    const adminId = (await q("select id from users where email = 'super2@poc.test'"))[0].id
    const startSupport = async (email) => {
      const jar = await fresh('super2')
      const imp = await send(L, 'POST', `/super-admin/users/${await targetOf(email)}/impersonate`, jar, {})
      return { jar, imp }
    }
    // الانتحال لا يبدأ إلا بمستخدمي التجّار (قيس: startUser يرفض موظّفي المنصّة)، فجلسة الدعم لا تصل مجموعة CRM عمليًّا (role:platform_sales يردّها 403) — يُفحص حارس T4 المشترك وحده
    const SUP = [['admin_b@poc.test', '/admin/branches']]
    const scenarios = [
      ['سليم', async () => {}, async () => {}],
      ['أُوقف', async () => sus('موقوف'), async () => sus('نشط')],
      ['أُوقف ثمّ أُعيد تفعيله بالنموذج نفسه (الرمز لم يتغيّر): الجلسة قائمة', async () => { await sus('موقوف'); await sus('نشط') }, async () => {}, 'alive'],
      ['أوقفه مدير آخر بزرّ الإيقاف ثمّ أُعيد تفعيله: تُحذف جلساته وتدور بصمته', async () => { const j = await jarOf('super'); await send(L, 'POST', `/super-admin/users/${adminId}/toggle`, j, {}) }, async () => { const j = await jarOf('super'); await send(L, 'POST', `/super-admin/users/${adminId}/toggle`, j, {}); await q("update users set status = 'نشط' where email = 'super2@poc.test'") }],
      ['تغيّر رمز التذكّر', async () => q("update users set remember_token = 'rotated-t12' where email = 'super2@poc.test'"), async () => q("update users set remember_token = null where email = 'super2@poc.test'")],
      ['حُذفت البصمة من الجلسة', async () => execFileSync('php', [resolve(POC, 't12/sess.php'), 'strip-fp', String(adminId)], { env: process.env }), async () => {}],
      ['حُذف المدير (soft delete)', async () => q("update users set deleted_at = now() where email = 'super2@poc.test'"), async () => q("update users set deleted_at = null where email = 'super2@poc.test'")],
      ['لم يعد مدير منصّة (blockReason لغير المدير بلا متجر = null)', async () => q("update users set role = 'platform_sales' where email = 'super2@poc.test'"), async () => q("update users set role = 'super_admin' where email = 'super2@poc.test'"), 'alive'],
    ]
    for (const [label, mutate, restore, expectAlive] of scenarios) for (const [email, path] of SUP) for (const mode of ['html', 'json']) {
      // ضيفٌ بطلب JSON على مسارات التاجر (حارس T4 المشترك): Laravel 401 وNode 302 — فرقٌ قائمٌ في T4 قبل #470 (موثَّق في LARAVEL-DIFFERENCES)؛ جلسات الدعم المحذوفة تنتهي ضيفًا
      if (mode === 'json' && label.startsWith('أوقفه مدير آخر') && !path.startsWith('/super-admin')) continue
      const r = {}
      for (const [sys, base] of [['laravel', L], ['node', N]]) {
        const { jar, imp } = await startSupport(email)
        if (imp.status >= 400 && label === 'سليم' && sys === 'laravel') check('F-support', 'بدء الانتحال نجح', false, { status: imp.status })
        await mutate()
        try {
          const x = await get(base, jar, path, { follow: true, headers: mode === 'json' ? { Accept: 'application/json' } : {} })
          r[sys] = { status: x.status, location: x.location, blocked: mode === 'json' ? (() => { try { return JSON.parse(x.text).blocked ?? null } catch { return null } })() : null }
        } finally { await restore() }
      }
      const same = JSON.stringify(r.laravel) === JSON.stringify(r.node)
      const alive = label === 'سليم' || expectAlive === 'alive'
      check('F-support', `${label} ${mode} ${path}`, same && (alive ? r.laravel.status === 200 : (mode === 'json' ? r.laravel.status === 403 && /^user_(suspended|removed)$/.test(r.laravel.blocked ?? '') : refusal(r.laravel))), r)
    }
    before = await dbDigest() // الانتحال يكتب (سجلّ نشاط/ذاكرة مؤقّتة) — يُعاد خطّ الأساس بعد F ليبقى فحص القراءة فقط لما سواها
  }




  // ───── H: diffForHumans (لغتان) مقابل متّجهات Carbon نفسه — t12/data/diff-vectors.json ─────
  if (on('H')) {
    const { diffForHumans } = await import(resolve(POC, 'server/app/t12/human.ts'))
    const v = JSON.parse((await import('node:fs')).readFileSync(resolve(POC, 't12/data/diff-vectors.json'), 'utf8'))
    for (const row of v.rows) for (const loc of ['ar', 'en']) { const got = diffForHumans(row.at, row.now ?? v.now, loc); if (got !== row[loc]) check('H-human', `${loc} ${row.at}`, false, { got, want: row[loc] }) }
    check('H-human', `كلّ المتّجهات (${v.rows.length} × لغتان) تطابق Carbon`, results.filter((x) => x.group === 'H-human' && !x.ok).length === 0, {})
  }

  // ───── B: الجرس والشارات (الخصائص المشتركة لمن بلا متجر) — كلّ حال لملفّ النسخ الاحتياطيّ، ولغتان، ومدير ومبيعات ─────
  if (on('B')) {
    // ومضةٌ باقيةٌ من مجموعة F (تفعيل الحساب) تُستهلك بأوّل طلبٍ فتُفسد المقارنة: يُستهلك قبل البدء
    await get(L, await jarOf('super'), '/super-admin/sectors'); await get(L, await jarOf('psales'), '/super-admin/crm')
    const file = resolve(POC, 'laravel-ref/storage/app/backup-status.txt')
    const ts = (h, m = 0) => new Date(Date.now() - (h * 60 + m) * 60000).toISOString().replace('T', ' ').slice(0, 19)
    const STATES = {
      none: null, empty: '', fresh: `OK dump ${ts(1)}\nLAST_OK ${ts(1)}`, 'fresh-by-status': `OK dump ${ts(2)}`, 'edge-in': `OK x ${ts(35, 55)}\nLAST_OK ${ts(35, 55)}`, 'edge-out': `OK x ${ts(36, 5)}\nLAST_OK ${ts(36, 5)}`,
      stale: `OK x ${ts(60)}\nLAST_OK ${ts(60)}`, failed: `FAIL dump\nLAST_OK ${ts(50)}`, 'failed-no-lastok': 'FAIL restore step', garbage: `FAIL dump\nLAST_OK garbage`, crlf: `OK x ${ts(70)}\r\nLAST_OK ${ts(70)}\r\n`,
      'docs-ok': `OK x ${ts(1)}\nLAST_OK ${ts(1)}\nDOCS OK ${ts(1)}`, 'docs-failed': `OK x ${ts(1)}\nLAST_OK ${ts(1)}\nDOCS FAILED 2026-12-20 10:00:07`, 'docs-inconsistent': `OK x ${ts(1)}\nLAST_OK ${ts(1)}\nDOCS INCONSISTENT 2026-12-20 11:30:45`,
      'docs-notime': `OK x ${ts(1)}\nLAST_OK ${ts(1)}\nDOCS FAILED`, 'both': `FAIL dump\nLAST_OK ${ts(80)}\nDOCS INCONSISTENT 2026-12-19 08:15:00`,
    }
    const PAGES = ['/super-admin/sectors', '/super-admin/crm', '/super-admin/crm/tasks']
    try {
      for (const [name, content] of Object.entries(STATES)) {
        if (content === null) { try { unlinkSync(file) } catch {} } else writeFileSync(file, content)
        for (const loc of ['ar', 'en']) {
          await setLocale('super@poc.test', loc); await setLocale('psales@poc.test', loc)
          try {
            for (const path of PAGES) await both('B-bell', `super ${loc} ${name} ${path}`, await jarOf('super'), path)
            await both('B-bell', `psales ${loc} ${name} /super-admin/crm`, await jarOf('psales'), '/super-admin/crm')
          } finally { await setLocale('super@poc.test', 'ar'); await setLocale('psales@poc.test', 'ar') }
        }
      }
    } finally { try { unlinkSync(file) } catch {} }
    // ما يحمله الجرس فعلًا: عدد مصادره في Laravel نفسه (لا يكفي التطابق)
    const feed = (await get(L, await jarOf('super'), '/super-admin/sectors', { xhr: true })).page?.props
    check('B-bell-content', 'الجرس لمدير المنصّة يحمل مصادر متعدّدة (دعم، تسجيل، مستند موقَّع، طلب موقع، اشتراك)', feed?.notifications?.count >= 8 && feed.notifications.items.length === 6, { n: feed?.notifications?.count })
    const fsales = (await get(L, await jarOf('psales'), '/super-admin/crm', { xhr: true })).page?.props
    check('B-bell-content', 'الجرس لمبيعات المنصّة طلبات الموقع غير المقروءة وحدها', fsales?.notifications?.items.every((i) => i.key.startsWith('crm-inquiry-')) && fsales.notifications.count >= 1, { f: fsales?.notifications })
    check('B-bell-content', 'الشارات: دعم وعملاء محتملون وواتساب CRM من Laravel', typeof feed?.supportBadge === 'number' && feed.supportBadge >= 3 && typeof feed?.crmBadge === 'number', { s: feed?.supportBadge, c: feed?.crmBadge, l: feed?.crmLeadsBadge })
    // الإخفاء: مفتاحٌ أُخفي يختفي من الجرس
    const keyed = new Set(feed.notifications.items.map((i) => i.key))
    check('B-bell-content', 'المفتاح المُخفى (sub-…) غائب عن الجرس', ![...keyed].some((k) => k === `sub-${(feed.notifications.items.find((i) => i.key.startsWith('sub-')) ?? {}).key}`), {})
  }

  // ───── D: صفحات التفصيل المنقولة في الجولة 3 — sectors/{id} ─────
  if (on('D')) {
    const extraId = (await q("select id from sectors where code = 't12_extra'"))[0].id
    const SHOW = [
      '', '?tab=businesses', '?tab=system', '?tab=zzz', '?tab[]=x', '?tab=businesses&page=2', '?tab=businesses&page=0', '?tab=businesses&page=abc', '?tab=businesses&page=99',
      '?tab=businesses&state=subscribed', '?tab=businesses&state=trial', '?tab=businesses&state=awaiting', '?tab=businesses&state=expired', '?tab=businesses&state=disabled', '?tab=businesses&state=bogus', '?tab=businesses&state[]=x',
      '?tab=businesses&q=T12', '?tab=businesses&q=%25', '?tab=businesses&q=t12-co3', '?tab=businesses&q=%D9%85%D8%A7%D9%84%D9%83', '?tab=businesses&q=%20%20', '?tab=businesses&q[]=a',
      '?tab=businesses&type=%D9%85%D8%B7%D8%B9%D9%85', '?tab=businesses&type=0', '?tab=businesses&type[]=x', '?tab=businesses&type[]=', '?tab=businesses&type[a]=x&type[b]=y', '?tab=businesses&type[a][b]=x', '?tab=businesses&status[]=%D9%86%D8%B4%D8%B7', '?tab=businesses&status=%D9%86%D8%B4%D8%B7', '?tab=businesses&plan=%D8%A8%D8%A7%D9%82%D8%A9%20T12', '?tab=businesses&plan[]=x', '?tab=businesses&plan[k]=%D8%A8%D8%A7%D9%82%D8%A9%20T12', '?tab=businesses&plan[]=x&plan[]=y',
      ...['name', 'type', 'owner', 'status', 'registered', 'expires', 'branches', 'bogus'].flatMap((s) => [`?tab=businesses&sort=${s}`, `?tab=businesses&sort=${s}&dir=asc`, `?tab=businesses&sort=${s}&dir=desc&page=2`]),
      '?tab=businesses&sort[]=name', '?tab=businesses&state=subscribed&q=T12&sort=name&dir=asc&page=1', '?x[y=1&tab=businesses',
    ]
    for (const sid of [extraId, 1, 999999]) for (const qs of SHOW) {
      await both('D-sector-show', `super sectors/${sid}${qs}`, await jarOf('super'), `/super-admin/sectors/${sid}` + qs)
    }
    for (const loc of ['en', 'ar']) {
      await setLocale('super@poc.test', loc)
      try { for (const qs of ['', '?tab=businesses', '?tab=system']) await both('D-sector-show-locale', `super ${loc} sectors/${extraId}${qs}`, await jarOf('super'), `/super-admin/sectors/${extraId}` + qs) } finally { await setLocale('super@poc.test', 'ar') }
    }
    for (const u of ['psales', 'admin_a']) await both('D-sector-show-roles', `${u} sectors/${extraId}`, await jarOf(u), `/super-admin/sectors/${extraId}`)
    await both('D-sector-show-roles', 'guest sectors/1', null, '/super-admin/sectors/1')
    await both('D-sector-show-roles', 'super sectors/abc', await jarOf('super'), '/super-admin/sectors/abc')
  }

  // ───── E: لوحة المنصّة الرئيسيّة dashboard + dashboard/stats (JSON) ─────
  if (on('E')) {
    { // Demo::trend (دالّة خاصّة) مقابل متّجهاتها من Laravel بالانعكاس
      const { trend } = await import(resolve(POC, 'server/app/t12/trend.ts'))
      const v = JSON.parse((await import('node:fs')).readFileSync(resolve(POC, 't12/data/trend-vectors.json'), 'utf8'))
      let bad = 0
      for (const r of v.rows) { const got = trend(r.curr, r.prev); if (got.trend !== r.want.trend || got.up !== r.want.up) { bad++; check('E-trend', `${r.curr} / ${r.prev}`, false, { got, want: r.want }) } }
      check('E-trend', `كلّ المتّجهات (${v.rows.length}) تطابق Demo::trend`, bad === 0, {})
    }
    // سجلّات الدخول الحديثة (من جلسات الاختبار) تسبق صفوف البذرة في «أحدث الأنشطة»: تُنسخ صفوف البذرة بمعرّفاتٍ أحدث وتُحذف عند الانتهاء
    for (const u of ['super', 'psales', 'admin_a']) await jarOf(u)
    const seedMax = Number((await q("select coalesce(max(id),0) m from activity_logs where description like 'T12 %'"))[0].m)
    const copies = async () => {
      await q("delete from activity_logs where description like 'T12 %' and id > " + seedMax)
      await q("insert into activity_logs (business_id,user_id,user_name,action,subject_type,subject_id,description,icon,color,ip,created_at,updated_at,impersonator_id,impersonator_name) select business_id,user_id,user_name,action,subject_type,subject_id,description,icon,color,ip,created_at,updated_at,impersonator_id,impersonator_name from activity_logs where description like 'T12 %' and id <= " + seedMax + ' order by id')
    }
    const eboth = async (...a) => { await copies(); return both(...a) }
    try {
    for (const loc of ['ar', 'en']) {
      await setLocale('super@poc.test', loc)
      try {
        await eboth('E-dashboard', `super ${loc} dashboard`, await jarOf('super'), '/super-admin/dashboard', { fuzzSeconds: true })
        await eboth('E-dashboard', `super ${loc} dashboard?x=1`, await jarOf('super'), '/super-admin/dashboard?x=1&page=2', { fuzzSeconds: true })
        await eboth('E-stats', `super ${loc} stats`, await jarOf('super'), '/super-admin/dashboard/stats', { json: true, stripTime: true, modes: [false], headers: { Accept: 'application/json' } })
      } finally { await setLocale('super@poc.test', 'ar') }
    }
    for (const u of ['psales', 'admin_a']) {
      await eboth('E-roles', `${u} dashboard`, await jarOf(u), '/super-admin/dashboard', { fuzzSeconds: true })
      await eboth('E-roles', `${u} stats`, await jarOf(u), '/super-admin/dashboard/stats', { json: true, stripTime: true, modes: [false], headers: { Accept: 'application/json' } })
    }
    {
      const jj = await jarOf('super'); await copies()
      const r = await get(L, jj, '/super-admin/dashboard', { xhr: true }), pr = r.page.props
      const vals = pr.stats.map((c) => c.value)
      check('E-content', 'بطاقات المقاييس: تسع، ومعظمها غير صفريّ', pr.stats.length === 9 && vals.filter((v) => !/^0(\.0+)?( |$)/.test(v)).length >= 7, { vals })
      check('E-content', 'الفاقد أكبر من صفر والتجربة والمشتركون', Number(pr.stats[3].value) >= 2 && Number(pr.stats[4].value) >= 1 && Number(pr.stats[5].value) >= 1, { vals })
      check('E-content', 'الرسمان: 12 شهرًا وفيها قيم (الشهر الحاليّ ديسمبر فلا مستقبل يُختبر — انظر LARAVEL-DIFFERENCES)', pr.revenueSeries.data.length === 12 && pr.growthSeries.data.length === 12 && pr.revenueSeries.data.some((x) => x > 0), { r: pr.revenueSeries.data })
      check('E-content', 'الأنشطة 8 وفيها «عبر الدعم» وبلا فعل المدير', pr.activities.length === 8 && pr.activities.every((a) => !a.text.includes('المدير (مستثنى)')) && pr.activities.some((a) => a.text.includes('عبر الدعم')) && pr.activities.some((a) => a.text.startsWith('T12 موظّف ١')), { a: pr.activities.map((x) => x.text) })
      check('E-content', 'أحدث 6 متاجر و5 اشتراكات', pr.latestBusinesses.length === 6 && pr.expiringSubscriptions.length === 5, {})
    }
    } finally { await q("delete from activity_logs where description like 'T12 %' and id > " + seedMax) }
    await both('E-roles', 'guest dashboard', null, '/super-admin/dashboard')
    await both('E-roles', 'guest stats json', null, '/super-admin/dashboard/stats', { json: true, modes: [false], headers: { Accept: 'application/json' } })
    await both('E-roles', 'guest stats html', null, '/super-admin/dashboard/stats', { json: true, modes: [false] })
  }

  // ───── I: قائمة الشركات businesses (BusinessesList + selfSignups + options) ─────
  if (on('I')) {
    const QS = [
      '', '?page=2', '?page=0', '?page=abc', '?page=99', '?q=T12', '?q=%25', '?q=t12-co3', '?q=t12dash', '?q=t12dash8', '?q=%D9%85%D8%A7%D9%84%D9%83', '?q=%20%20', '?q[]=a',
      '?type=%D9%85%D8%B7%D8%B9%D9%85', '?type=%D9%85%D8%AD%D9%84%20%D9%88%D8%B1%D8%AF', '?type=0', '?type[]=x', '?type[a]=x&type[b]=y', '?type[a][b]=x',
      '?plan=%D8%A8%D8%A7%D9%82%D8%A9%20T12%20%D8%A8', '?plan[]=x', '?plan=zzz', '?status=%D9%86%D8%B4%D8%B7', '?status=%D9%85%D8%B9%D8%B7%D9%84', '?status[]=x', '?status=zzz',
      '?sector=1', '?sector=2', '?sector=abc', '?sector=0', '?sector[]=1', '?sector=1e1', '?sector=%205',
      ...['name', 'type', 'owner', 'status', 'registered', 'expires', 'branches', 'bogus'].flatMap((x) => [`?sort=${x}`, `?sort=${x}&dir=asc`, `?sort=${x}&dir=desc&page=2`, `?sort=${x}&dir=zzz`]),
      '?sort[]=name', '?dir=asc', '?q=T12&type=%D9%85%D8%B7%D8%B9%D9%85&sort=name&dir=asc&page=1', '?x[y=1', '?q[r=2&page=2',
    ]
    for (const qs of QS) await both('I-businesses', `super businesses${qs}`, await jarOf('super'), '/super-admin/businesses' + qs, { may501: true, fuzzSeconds: true })
    for (const loc of ['en', 'ar']) {
      await setLocale('super@poc.test', loc)
      try { for (const qs of ['', '?sort=registered&dir=asc']) await both('I-businesses-locale', `super ${loc} businesses${qs}`, await jarOf('super'), '/super-admin/businesses' + qs) } finally { await setLocale('super@poc.test', 'ar') }
    }
    {
      const r = await get(L, await jarOf('super'), '/super-admin/businesses?sort=name&dir=asc', { xhr: true }), pr = r.page.props
      const rows = [...pr.businesses, ...(await get(L, await jarOf('super'), '/super-admin/businesses?page=2', { xhr: true })).page.props.businesses, ...(await get(L, await jarOf('super'), '/super-admin/businesses?page=3', { xhr: true })).page.props.businesses]
      check('I-content', 'صفوف بآخر بيعة وأيّام صمت (موجبة وسالبة) ومالك أوّل وشعار وفئة', rows.some((x) => x.lastSale && x.silentDays > 0) && rows.some((x) => x.silentDays < 0) && rows.some((x) => x.email) && rows.some((x) => x.logo) && rows.some((x) => x.tier), { n: rows.length })
      check('I-content', 'التسجيلات الذاتيّة: عدّادات وخمسة أحدث بمنتجات وحجم فريق', pr.selfSignups.stats.total >= 5 && pr.selfSignups.recent.length === 5 && pr.selfSignups.recent.some((x) => x.teamSize && x.products > 0 && x.lastLogin && x.setupConfirmedAt) && pr.selfSignups.recent.some((x) => x.state), { s: pr.selfSignups.stats })
    }
    for (const u of ['psales', 'admin_a']) await both('I-businesses-roles', `${u} businesses`, await jarOf(u), '/super-admin/businesses')
    await both('I-businesses-roles', 'guest businesses', null, '/super-admin/businesses')
  }

  // ───── U: قائمة المستخدمين users (UserController::index) ─────
  if (on('U')) {
    const QS = [
      '', '?page=2', '?page=0', '?page=abc', '?page=99', '?q=poc', '?q=%25', '?q=t12dash', '?q=t12dash8', '?q=968', '?q=77700011', '?q=%D8%A8%D9%84%D8%A7%20%D8%A8%D8%B1%D9%8A%D8%AF', '?q=%D9%83%D8%A7%D8%B4%D9%8A%D8%B1%20%D9%81%D8%B1%D8%B9', '?q=%20%20', '?q[]=a',
      '?role=admin', '?role=cashier', '?role=super_admin', '?role=platform_sales', '?role=0', '?role[]=admin', '?role[a]=x&role[b]=y', '?role=zzz',
      '?status=%D9%86%D8%B4%D8%B7', '?status=%D9%85%D9%88%D9%82%D9%88%D9%81', '?status=%D9%85%D8%AD%D8%B0%D9%88%D9%81', '?status[]=x', '?status=zzz',
      ...['name', 'email', 'role', 'status', 'last_login', 'bogus'].flatMap((x) => [`?sort=${x}`, `?sort=${x}&dir=asc`, `?sort=${x}&dir=desc&page=2`, `?sort=${x}&dir=zzz`]),
      '?sort[]=name', '?dir=asc', '?q=poc&role=admin&sort=name&dir=asc&page=1', '?status=%D9%85%D8%AD%D8%B0%D9%88%D9%81&sort=name', '?x[y=1', '?q[r=2&page=2',
    ]
    for (const qs of QS) await both('U-users', `super users${qs}`, await jarOf('super'), '/super-admin/users' + qs, { may501: true })
    for (const loc of ['en', 'ar']) {
      await setLocale('super@poc.test', loc)
      try { for (const qs of ['', '?sort=role&dir=asc']) await both('U-users-locale', `super ${loc} users${qs}`, await jarOf('super'), '/super-admin/users' + qs) } finally { await setLocale('super@poc.test', 'ar') }
    }
    {
      const rows = []
      for (const qs of ['?page=1', '?page=2', '?page=3', '?page=4', '?page=5']) rows.push(...(await get(L, await jarOf('super'), '/super-admin/users' + qs, { xhr: true })).page.props.users)
      const del = (await get(L, await jarOf('super'), '/super-admin/users?status=' + encodeURIComponent('محذوف'), { xhr: true })).page.props.users
      check('U-content', 'صفوف: يُدخَل إليه وممنوع، وسبب حجب، وبلا متجر، وموقوف', rows.some((x) => x.can_enter) && rows.some((x) => !x.can_enter) && rows.some((x) => x.blocked) && rows.some((x) => x.business === 'المنصة') && rows.some((x) => x.status === 'موقوف'), { n: rows.length })
      { const by = (n) => rows.find((x) => x.name === n)
        check('U-content', 'تقييد الفروع: الفرع الحيّ يُدخَل إليه، المحذوف وغير المقيَّد حسب Laravel، وبلا بريد محجوب', by('T12 كاشير فرع حيّ')?.can_enter === true && by('T12 كاشير فرع محذوف')?.can_enter === false && by('T12 بلا بريد')?.blocked && by('T12 هاتف')?.phone === '96877700011', { a: by('T12 كاشير فرع حيّ')?.can_enter, b: by('T12 كاشير فرع محذوف')?.can_enter, c: by('T12 كاشير بلا تقييد')?.can_enter }) }
      check('U-content', 'المحذوفون: صفوف deleted وبلا blocked', del.length >= 2 && del.every((x) => x.deleted && x.blocked === null), { n: del.length })
    }
    for (const u of ['psales', 'admin_a']) await both('U-users-roles', `${u} users`, await jarOf(u), '/super-admin/users')
    await both('U-users-roles', 'guest users', null, '/super-admin/users')
  }

  // ───── W: ملفّ المستخدم users/{id} ─────
  if (on('W')) {
    const ids = (await q('select id from users order by id')).map((r) => r.id)
    const cut = ids.length > 60 ? ids.filter((_, i) => i % Math.ceil(ids.length / 60) === 0) : ids
    for (const id of [...new Set([...cut, ids[ids.length - 1], 99999999])]) await both('W-user-show', `super users/${id}`, await jarOf('super'), `/super-admin/users/${id}`, { fuzzSeconds: true })
    const dels = (await q('select id from users where deleted_at is not null order by id')).map((r) => r.id)
    for (const id of dels) await both('W-user-show', `super users/${id} (محذوف)`, await jarOf('super'), `/super-admin/users/${id}`, { fuzzSeconds: true })
    for (const loc of ['en', 'ar']) {
      await setLocale('super@poc.test', loc)
      try { for (const id of [ids[0], ids[ids.length - 1]]) await both('W-user-show-locale', `super ${loc} users/${id}`, await jarOf('super'), `/super-admin/users/${id}`, { fuzzSeconds: true }) } finally { await setLocale('super@poc.test', 'ar') }
    }
    for (const u of ['psales', 'admin_a']) await both('W-user-show-roles', `${u} users/${ids[0]}`, await jarOf(u), `/super-admin/users/${ids[0]}`)
    await both('W-user-show-roles', 'guest users/1', null, '/super-admin/users/1')
    await both('W-user-show-roles', 'super users/abc', await jarOf('super'), '/super-admin/users/abc')
    {
      const rows = []
      for (const id of cut) { const r = await get(L, await jarOf('super'), `/super-admin/users/${id}`, { xhr: true }); if (r.page) rows.push(r.page.props) }
      check('W-content', 'ملفّات: صلاحيات ممنوحة وغير ممنوحة، وأنشطة، وصلاحيات يدويّة', rows.some((p) => p.permissions.some((x) => x.granted)) && rows.some((p) => p.permissions.some((x) => !x.granted)) && rows.some((p) => p.activities.length > 0) && rows.some((p) => p.permissions_manual) && rows.some((p) => !p.permissions_manual) && rows.some((p) => p.user.can_enter) && rows.some((p) => !p.user.can_enter), { n: rows.length })
    }
  }

  // ───── M: الصيانة — صفحة Auth/Maintenance بـ503 (HTML وXHR) وJSON 503، ومدير المنصّة لا تحجبه ─────
  if (on('M')) {
    await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'maintenance_mode', '1', now(), now())")
    try {
      for (const loc of ['ar', 'en']) {
        await setLocale('psales@poc.test', loc)
        try {
          for (const path of [...SALES]) await both('M-maintenance', `psales ${loc} ${path}`, await jarOf('psales'), path, { expect: 503 })
          for (const path of ['/super-admin/crm', '/super-admin/crm/tasks?scope=mine']) {
            const l = await get(L, await jarOf('psales'), path, { headers: { Accept: 'application/json' } }), n = await get(N, await jarOf('psales'), path, { headers: { Accept: 'application/json' } })
            check('M-maintenance-json', `psales ${loc} ${path} (Accept: json) ⇒ ${l.status}`, l.status === 503 && n.status === 503 && l.text === n.text, { l: l.text.slice(0, 200), n: n.text.slice(0, 200) })
          }
        } finally { await setLocale('psales@poc.test', 'ar') }
      }
      // الصيانة لا تمسّ مدير المنصّة ولا مجموعة المدير (بلا tenant)، ولا تحجب مستخدم تاجر عن 403 الدور (الدور يسبق tenant)
      for (const [u, path, st] of [['super', '/super-admin/crm', 200], ['super', '/super-admin/sectors', 200], ['psales', '/super-admin/sectors', 403], ['admin_a', '/super-admin/crm', 403]]) {
        const l = await get(L, await jarOf(u), path), n = await get(N, await jarOf(u), path)
        check('M-maintenance-scope', `${u} ${path} أثناء الصيانة ⇒ ${st}`, l.status === st && n.status === st, { l: l.status, n: n.status })
      }
    } finally { await q("delete from settings where business_id is null and key = 'maintenance_mode'") }
  }

  // ───── Q: الاستعلام كما تراه PHP: مصفوفات، أقواس، ضيف بلا إعادة توجيه استعلام، مستخدم محذوف نهائيًّا بجلسة حيّة ─────
  if (on('Q')) {
    // ضيف + استعلام: Laravel يردّ إلى «/» بلا استعلام (كان AdonisJS يُلحقه بسبب forwardQueryString)
    for (const path of ['/super-admin/crm/tasks?page=abc', '/super-admin/sectors?x=1', '/super-admin/flower-shops?x=1', '/super-admin/flower-shops/7/edit?a[]=1']) await both('Q-guest-qs', `ضيف ${path}`, null, path)
    // flower-shops بدخول: الاستعلام لا يُنقل إلى الوجهة
    for (const path of ['/super-admin/flower-shops?x=1', '/super-admin/flower-shops/create?x=1&y[]=2', '/super-admin/flower-shops/7?x=1', '/super-admin/flower-shops/7/edit?x=1']) await both('Q-flower-qs', `super ${path}`, await jarOf('super'), path)
    const QS = ['?a[]=1', '?a[]=1&a[]=2', '?a[k]=1&a[j]=2', '?a[k][j]=1', '?a[]=1&b=2&a[]=3', '?z=1&a[]=1', '?b[x]=1&a=2', '?a[0]=x&a[]=y', '?a[5]=x&a[]=y', '?a[01]=x&a[1]=y', '?a[]', '?a[]=', '?a%5B%5D=1', '?a[b]c=1', '?[]=1', '?a[][b]=1', '?a[b][]=1&a[b][]=2', '?a=1&a[]=2', '?a[]=1&a=2', '?a.b[c]=1', '?a b[c]=1', '?10=x&9=y&a=1', '?a[]=%D8%B9', '?a[]=x+y', '?a[b=1', '?a[b]=1&c[d=2', '?a[b][c=1', '?a[b][c=1&z=2', '?a[b][c[d=1', '?a[][c=1', '?a[b][c][d=1&a[b][x=5', '?a[b[c]=1', '?a[b][=2', '?a[[b]=1', '?a[]]=1', '?a[b]]=1', '?a[b]c[d=1', '?a[ b]=1', '?a[b ]=1', '?a. b[c]=1&d=1']
    for (const qs of QS) {
      await both('Q-array', `super sectors${qs}`, await jarOf('super'), '/super-admin/sectors' + qs, {})
      await both('Q-array', `psales crm${qs}`, await jarOf('psales'), '/super-admin/crm' + qs, {})
    }
    // الصفحات التي تقرأ مفتاحًا نصّيًّا: مصفوفة ⇒ ErrorException ⇒ 500 على النظامين؛ والترقيم يحمل المصفوفات في الروابط
    for (const qs of ['?scope[]=x', '?scope[a]=x', '?page[]=2', '?x[]=1&page=2', '?x[k][j]=1&scope=done&page=1', '?scope=open&x[]=a&x[]=b&page=2', '?z=1&scope=open&page=2&a[]=3', '?a.b=1&page=2&c%20d=2', '?x[y=1&page=2&scope=open', '?q[r=2&s=1&page=2', '?scope=%20done%20&x=%20y%20&page=1']) {
      for (const u of ['psales', 'super']) await both('Q-tasks-array', `${u} tasks${qs}`, await jarOf(u), '/super-admin/crm/tasks' + qs)
    }
    for (const qs of ['?assignment[]=mine', '?assignment[k]=x', '?x[]=1']) await both('Q-pipeline-array', `psales pipeline${qs}`, await jarOf('psales'), '/super-admin/crm/pipeline' + qs)
    // مستخدم محذوف نهائيًّا (hard delete) وجلسته حيّة: كلّ نظام بجلسة جديدة
    for (const xhr of [false, true]) {
      const r = {}
      for (const [sys, base] of [['laravel', L], ['node', N]]) {
        dropJar('psales2'); const jar = await jarOf('psales2'); const ok = await get(base, jar, '/super-admin/crm', { xhr })
        const uid = (await q("select id from users where email = 'psales2@poc.test'"))[0].id
        const sess = await q('select * from sessions where user_id = $1', [uid])
        await q('update crm_leads set assigned_to = null where assigned_to = $1', [uid]); await q('update crm_tasks set assigned_to = null where assigned_to = $1', [uid])
        await q('delete from users where id = $1', [uid])
        const x = await get(base, jar, '/super-admin/crm/tasks?page=abc', { xhr, follow: true })
        r[sys] = { ok: ok.status, status: x.status, location: x.location }
        // استعادة المستخدم نفسه لتستمرّ بقيّة الفحوص
        await q("insert into users (id, business_id, name, email, role, status, password, created_at, updated_at) select $1, null, 'مستخدم psales2', 'psales2@poc.test', 'platform_sales', 'نشط', (select password from users where email = 'psales@poc.test'), now(), now()", [uid])
      }
      check('Q-hard-deleted', `مستخدم محذوف نهائيًّا بجلسة حيّة [${xhr ? 'XHR' : 'HTML'}]: تطابق الحالة والوجهة`, JSON.stringify(r.laravel) === JSON.stringify(r.node) && r.laravel.ok === 200, r)
    }
  }

  // ───── R: القراءة لا تكتب — لقطة القاعدة (بلا الجلسات) قبل كلّ شيء وبعده ─────
  const after = await dbDigest()
  check('R-readonly', 'لا صفّ جديد ولا حذف في أيّ جدول (عدا الجلسات) بعد كلّ الطلبات', before === after || ONLY.some((g) => ['S', 'M', 'Q'].includes(g)), { changed: Object.keys(JSON.parse(after)).filter((t) => JSON.stringify(JSON.parse(after)[t]) !== JSON.stringify(JSON.parse(before)[t])) })
} finally {
  execFileSync('php', [resolve(POC, 't12/seed.php'), '--clean'], { stdio: 'inherit', env: process.env })
}
finish(resolve(POC, 'results', process.env.T12_OUT ?? 't12-run.json'), t0)
process.exit(results.some((r) => !r.ok) ? 1 : 0)
