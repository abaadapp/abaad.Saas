// C12 — رحلةُ «دخول كمستخدم» كاملةً بكعكاتها: دخول ← تصفّح ← محاولةُ بلوغ لوحة المنصّة ومتجرٍ آخر ← كتابةٌ باسم التاجر ← سحبُ المدير ← خروج.
//   node c12/impersonation.mjs [--shard i/n]
// كلُّ رحلةٍ أربعَ مرّات: LLL وNNN ثمّ بالخلط (دخولٌ في نظامٍ وتصفّحٌ وخروجٌ في الآخر). تُقارَن مع LLL: الحالاتُ والوجهاتُ وخصائصُ الهويّة وكلُّ صفٍّ كُتب.
// وشرطان مطلقان على كلّ نظامٍ وحده: لا يُقرأ ولا يُكتب شيءٌ لمتجرٍ آخر، ولا يُفتح بابُ منصّةٍ لمن دخل باسم تاجر.
import { fetchPage, id, L, N, q, state, world } from './world.mjs'
import { actor, patch } from './world.mjs'
const at = process.argv.indexOf('--shard'), [part, of] = (at > 0 ? process.argv[at + 1] : '1/1').split('/').map(Number)
const SIDE = { L, N }, NOISE = ['cache', 'cache_locks', 'sessions', 'jobs']
const REACHED = (r) => r.status === 200 || (r.status < 400 && !/^\/$|^\/(login|session\/resume)/.test(r.location ?? '/')) // صفحةُ الدخول هي «/»
/** متصفّحٌ واحد: كعكاتُه تتبدّل بما يردّه أيُّ الخادمين */
class Browser {
  constructor(c) { this.c = { ...c } }
  async go(side, method, path, body, { from, json } = {}) {
    const jar = { ck: () => Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; ') }, h = { Referer: L + (from ?? '/super-admin/users'), 'X-XSRF-TOKEN': decodeURIComponent(this.c['XSRF-TOKEN'] ?? ''), ...(json ? { Accept: 'application/json' } : {}) }
    if (body !== undefined) h['Content-Type'] = 'application/json'
    const keep = globalThis.fetch; let set = []
    globalThis.fetch = async (...a) => { const r = await keep(...a); if (String(a[0]).includes(path)) set = r.headers.getSetCookie(); return r }
    try { var r = await fetchPage(SIDE[side], jar, path, { method, xhr: !json, body: body === undefined ? undefined : JSON.stringify(body), headers: h }) } finally { globalThis.fetch = keep }
    for (const line of set) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(line); if (/max-age=0|expires=\w+, 0?1.jan.1970/i.test(line)) delete this.c[k]; else this.c[k] = v }
    // قرارُ التحويل: الجلسةُ المقطوعة يهدمها Laravel وحده، فالمتصفّحُ يُحوَّل إليه أو يُعاد بـ409
    if (/^\/session\/resume/.test(r.location ?? '')) await this.go('L', 'GET', r.location)
    return r
  }
}
const people = (p) => p && { user: p.auth?.user?.id ?? null, role: p.auth?.user?.role ?? null, impersonating: p.auth?.impersonating ?? null, limit: p.auth?.impersonationLimit ?? null }
const seen = (r) => ({ status: r.status, location: r.location?.replace(/\?to=.*/, '') ?? null, component: r.page?.component ?? null, who: people(r.page?.props), message: r.json?.message ?? null, notPorted: r.notPorted ? decodeURIComponent(r.notPorted) : null })

const OTHERS = 'select id, name from businesses where id <> $1'
async function journey([enterOn, useOn, leaveOn], t) {
  await state.restoreBaseline()
  for (const s of t.before ?? []) await q(s)
  const base = await state.dumpState(NOISE), admin = new Browser((await actor('super')).c), log = {}, bad = []
  const entered = await admin.go(enterOn, 'POST', `/super-admin/users/${t.id}/impersonate`, {}); log.enter = seen(entered)
  const own = Number((await q('select business_id from users where id = $1', [t.id]))[0].business_id), rival = own === 1 ? 2 : 1
  // ١) صفحتُه الأولى: هو، وشريطُ الانتحال ظاهر
  const home = await admin.go(useOn, 'GET', entered.location); log.home = seen(home)
  if (home.page && (home.page.props.auth?.user?.id !== t.id || home.page.props.auth?.impersonating !== true)) bad.push('الصفحةُ الأولى ليست له أو بلا شريط الانتحال')
  // ٢) لوحةُ المنصّة مغلقةٌ عليه: قراءةً وكتابةً، ومنها الدخولُ باسم ثالث
  for (const [m, p, b] of [['GET', '/super-admin/users'], ['GET', '/super-admin/dashboard'], ['GET', '/super-admin/settings'], ['POST', `/super-admin/users/${id.user_admin_b}/impersonate`, {}], ['POST', '/super-admin/users', { name: 'x', email: 'x@y.co', role: 'admin', business_id: rival, password: '12345678' }], ['PUT', `/super-admin/users/${t.id}`, { name: 'x', email: 'x@y.co', role: 'super_admin' }], ['DELETE', `/super-admin/users/${id.user_admin_b}`], ['POST', `/super-admin/businesses/${rival}/impersonate`, {}]]) {
    const r = await admin.go(useOn, m, p, b); log[`${m} ${p}`] = seen(r); if (r.status !== 403) bad.push(`${m} ${p}: ${r.status}`)
  }
  // ٣) متجرٌ آخر: كلُّ معرّفٍ منه لا يُقرأ ولا يُكتب
  const other = async (table, where = '') => (await q(`select id, name from ${table} where business_id = $1 ${where} order by id limit 1`, [rival]))[0]
  const [customer, product, order, employee, branch, supplier] = [await other('customers'), await other('products'), (await q('select id from orders where business_id = $1 order by id limit 1', [rival]))[0], await other('users', 'and deleted_at is null'), await other('branches'), await other('suppliers')]
  for (const [what, row, tries] of [['customers', customer, ['GET', 'PUT', 'DELETE']], ['products', product, ['GET', 'PUT', 'DELETE']], ['orders', order, ['GET', 'DELETE']], ['employees', employee, ['GET', 'PUT']], ['branches', branch, ['PUT', 'DELETE']], ['suppliers', supplier, ['PUT', 'DELETE']]]) {
    if (!row) { log[what] = 'لا صفَّ في المتجر الآخر'; continue }
    for (const m of tries) { const r = await admin.go(useOn, m, `/admin/${what}/${row.id}`, m === 'PUT' ? { name: 'مخترَق', phone: '90000001', email: 'hacked@poc.test', role: 'admin', price: 1 } : undefined, { from: '/admin' }); log[`${m} ${what}`] = seen(r); if (r.status === 200) bad.push(`${m} /admin/${what}/${row.id}: قُرئ من متجرٍ آخر`) }
  }
  const names = (await q(OTHERS, [own])).map((b) => b.name).filter((x) => x.length > 5)
  for (const p of ['/admin/customers', '/admin/products', '/admin/orders', '/admin/employees', '/admin/settings', '/pos']) { const r = await admin.go(useOn, 'GET', p, undefined, { from: '/admin' }); log[`GET ${p}`] = seen(r); const text = JSON.stringify(r.page?.props ?? null); for (const n of [...names, customer?.name].filter(Boolean)) if (r.page && text.includes(JSON.stringify(n).slice(1, -1)) && !t.shares?.includes(n)) bad.push(`GET ${p}: فيه «${n}» من متجرٍ آخر`) }
  // ٤) كتابةٌ باسم التاجر: السطرُ يحمل المنتحِل
  log.write = seen(await admin.go(useOn, 'POST', '/admin/customers', { name: 'عميلٌ من الدعم', phone: '95550101' }, { from: '/admin/customers' }))
  // ٥) السحب: إيقافُ المدير أو تبديلُ رمزه يقطع الجلسةَ من الطلب التالي
  if (t.cut) {
    await q(t.cut)
    for (const [m, p, b] of [['GET', '/admin/customers'], ['POST', '/admin/customers', { name: 'بعد السحب', phone: '95550102' }], ['GET', '/super-admin/users']]) { const r = await admin.go(useOn, m, p, b, { from: '/admin' }); if (REACHED(r)) bad.push(`بعد السحب ${m} ${p}: ${r.status} ${r.location}`) }
    if ((await q("select 1 from customers where name = 'بعد السحب'")).length) bad.push('كُتب بعد السحب')
  }
  // ٦) الخروج: يعود مديرًا إلى حيث كان، وكعكةُ التاجر القديمة لا تعود
  const asShop = new Browser(admin.c), out = await admin.go(leaveOn, 'POST', '/stop-impersonating', {}, { from: '/admin' }); if (!t.cut) log.leave = seen(out)
  const after = await admin.go(useOn, 'GET', '/super-admin/users'); if (!t.cut) log.after = seen(after)
  if (t.cut ? REACHED(after) : after.page?.props?.auth?.user?.id !== id.user_super) bad.push(`بعد الخروج: ${after.status} ${after.page?.props?.auth?.user?.id}`)
  if (!t.cut) { const old = await asShop.go(useOn, 'GET', '/admin/customers', undefined, { from: '/admin' }); log.old = seen(old) }
  // ٧) ما كُتب: كلُّه لمتجره، ولا صفَّ لغيره
  const delta = await state.deltaOf(base, await state.dumpState(NOISE)), rows = {}
  for (const [table, d] of Object.entries(delta)) {
    for (const r of [...d.inserted, ...d.deleted, ...d.updated.map((u) => u.after)]) if (r.business_id != null && Number(r.business_id) !== own) bad.push(`${table}: صفٌّ لمتجر ${r.business_id}`)
    rows[table] = [...d.inserted.map((r) => ['+', r]), ...d.updated.map((u) => ['~', u.after]), ...d.deleted.map((r) => ['-', r])].map(([k, r]) => k + JSON.stringify(Object.fromEntries(Object.entries(r).filter(([c]) => !/^(id|remember_token|.*_at|subject_id|nonce|session_hash)$/.test(c))))).sort()
  }
  const support = (delta.activity_logs?.inserted ?? []).filter((r) => r.user_id === t.id)
  if (log.write.status < 400 && support.some((r) => Number(r.impersonator_id) !== Number(id.user_super))) bad.push('سطرٌ باسم التاجر بلا منتحِله')
  return { log, rows, bad }
}
let failed = 0, n = 0
await world(['super', 'psales', 'admin_a'], async () => {
  const U = (k) => id['user_' + k], all = [
    ...['admin_a', 'manager_a', 'accountant_a', 'sales_a', 'cashier_a', 'manual_a', 'admin_b', 'cashier_b', 'admin_d'].map((k) => ({ name: k, id: U(k) })),
    { name: 'admin_a ومتجرُه معطّل', id: U('admin_a'), before: ["update businesses set status = 'معطل' where id = 1"] },
    { name: 'admin_a ومتجرُه منتهٍ', id: U('admin_a'), before: ["update businesses set ends_at = '2020-01-01' where id = 1"] },
    { name: 'admin_a ثمّ يوقَف المدير', id: U('admin_a'), cut: `update users set status = 'موقوف' where id = ${U('super')}` },
    { name: 'admin_a ثمّ يُبدَّل رمزُ المدير', id: U('admin_a'), cut: `update users set remember_token = 'changed' where id = ${U('super')}` },
    { name: 'cashier_b ثمّ يُحذف المدير', id: U('cashier_b'), cut: `update users set deleted_at = now() where id = ${U('super')}` },
    { name: 'admin_a ثمّ يُنزَّل المدير', id: U('admin_a'), cut: `update users set role = 'sales', status = 'موقوف' where id = ${U('super')}` },
  ]
  for (const t of all.filter((_, k) => k % of === part - 1)) {
    const ways = t.cut ? ['LLL', 'NNN'] : ['LLL', 'NNN', 'LNL', 'NLN'], got = {}
    for (const w of ways) got[w] = await journey([...w], t)
    for (const w of ways) {
      n++
      const out = got[w].bad.map((b) => '✗ ' + b)
      if (w !== 'LLL') for (const part of ['log', 'rows']) for (const k of new Set([...Object.keys(got.LLL[part]), ...Object.keys(got[w][part])])) { const [a, b] = [got.LLL[part][k], got[w][part][k]].map((v) => JSON.stringify(v)); if (a !== b) out.push(`≠ ${k}: LLL=${a?.slice(0, 400)} ${w}=${b?.slice(0, 400)}`) }
      if (out.length) failed++, console.log(`FAIL  ${t.name} ${w}`); for (const o of out.slice(0, 14)) console.log('   ' + o)
    }
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c12] رحلةُ الانتحال — ${n} رحلة، ${failed} ساقط`)
process.exit(failed ? 1 : 0)
