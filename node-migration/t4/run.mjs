// T4 — مشغِّل اختبارات توافق الجلسات والصلاحيات بين Laravel المرجعيّ و AdonisJS.
// كلّ شيء محلّيّ (127.0.0.1) وبيانات اصطناعيّة. يكتب النتائج إلى results/t4-results.json.
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { createCipheriv, createHmac, randomBytes } from 'node:crypto'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const require = createRequire(resolve(POC, 'server/package.json'))
const pg = require('pg')
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`
const N = `http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`
const PW = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const K = JSON.parse(readFileSync(resolve(POC, 't4/data/constants.json'), 'utf8'))
const ORACLE = JSON.parse(readFileSync(resolve(POC, 't4/data/oracle-users.json'), 'utf8'))
const envText = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8')
const APP_KEY = Buffer.from([...envText.matchAll(/^APP_KEY=(.*)$/gm)].pop()[1].trim().replace(/^base64:/, ''), 'base64')
const db = new pg.Pool({ host: '127.0.0.1', port: 54329, database: process.env.ABAAD_POC_DB ?? 'abaad_poc_t4', user: 'abaad_poc', password: readFileSync(resolve(POC, 'secrets/pg-password.txt'), 'utf8').trim() })
const q = (sql, p = []) => db.query(sql, p)

const results = []
const diffs = []
function record(group, name, pass, detail = {}) {
  results.push({ group, name, pass, ...detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${pass ? '' : '  ' + JSON.stringify(detail).slice(0, 300)}`)
}

// ---------- HTTP ----------
class Jar {
  constructor() { this.c = {} }
  absorb(res) { for (const line of res.headers.getSetCookie?.() ?? []) { const [pair] = line.split(';'); const i = pair.indexOf('='); const k = pair.slice(0, i).trim(); const v = pair.slice(i + 1); if (/max-age=0|expires=Thu, 01[- ]Jan[- ]1970/i.test(line) || v === 'deleted') delete this.c[k]; else this.c[k] = v } }
  header() { return Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; ') }
  clone() { const j = new Jar(); j.c = { ...this.c }; return j }
}
let LV = null
async function laravelVersion() {
  if (LV) return LV
  const html = await (await fetch(L + '/login')).text()
  LV = JSON.parse(html.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
  return LV
}
async function call(base, path, jar, { method = 'GET', form = null, inertia = true, absorb = true, extra = {} } = {}) {
  const headers = { Accept: 'text/html, application/xhtml+xml', ...extra }
  if (jar) headers.Cookie = jar.header()
  if (inertia) { headers['X-Inertia'] = 'true'; headers['X-Requested-With'] = 'XMLHttpRequest'; headers['X-Inertia-Version'] = base === L ? await laravelVersion() : '1' }
  let body
  if (form) { headers['Content-Type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(form).toString(); if (jar?.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN']) }
  const res = await fetch(base + path, { method, headers, body, redirect: 'manual' })
  if (absorb && jar && base === L) jar.absorb(res)
  const text = await res.text()
  let page = null
  try { page = JSON.parse(text) } catch {}
  const loc = res.headers.get('location')
  return { status: res.status, location: loc ? new URL(loc, base).pathname : null, page, t4: res.headers.get('x-t4-auth'), block: res.headers.get('x-t4-block'), setCookies: (res.headers.getSetCookie?.() ?? []).length }
}
async function login(email, { remember = false, password = PW } = {}) {
  const jar = new Jar()
  jar.absorb(await fetch(L + '/login', { redirect: 'manual' }))
  const form = { email, password }
  if (remember) form.remember = '1'
  const r = await call(L, '/login', jar, { method: 'POST', form })
  return { jar, r }
}
const sum = (r) => ({ status: r.status, location: r.location })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const both = async (path, jar, opt = {}) => { const n = await call(N, path, jar, opt); const l = await call(L, path, jar, opt); return { l, n } }

// الخصائص المنقولة التي تُقارَن حرفيًّا
const PORTED = ['errors', 'csrf', 'locale', 'dir', 'flash', 'translations']
function comparePage(l, n) {
  const out = []
  for (const k of ['component', 'url', 'encryptHistory']) if (!same(l.page?.[k], n.page?.[k])) out.push({ key: k, laravel: l.page?.[k], adonis: n.page?.[k] })
  const lp = l.page?.props ?? {}; const np = n.page?.props ?? {}
  for (const k of PORTED) if (!same(lp[k] ?? null, np[k] ?? null)) out.push({ key: 'props.' + k, laravel: lp[k], adonis: np[k] })
  if (!same(lp.branches, np.branches)) out.push({ key: 'props.branches', laravel: lp.branches, adonis: np.branches })
  const la = { ...(lp.auth ?? {}) } // planFeatures وtranslations صارتا منقولتين في /admin/branches (T5B) فتُقارَنان
  for (const k of new Set([...Object.keys(la), ...Object.keys(np.auth ?? {})])) if (!same(la[k], np.auth?.[k])) out.push({ key: 'props.auth.' + k, laravel: la[k], adonis: np.auth?.[k] })
  return out
}

// ---------- صياغة كعكات (للاختبارات السلبيّة) ----------
function forgeCookie(name, value, key = APP_KEY) {
  const iv = randomBytes(16)
  const plain = createHmac('sha1', key).update(name + 'v2').digest('hex') + '|' + value
  const c = createCipheriv('aes-256-cbc', key, iv)
  const val = Buffer.concat([c.update(plain, 'utf8'), c.final()]).toString('base64')
  const ivb = iv.toString('base64')
  const mac = createHmac('sha256', key).update(ivb + val).digest('hex')
  return encodeURIComponent(Buffer.from(JSON.stringify({ iv: ivb, value: val, mac, tag: '' })).toString('base64'))
}
const jarWith = (name, value) => { const j = new Jar(); j.c[name] = value; return j }
const sidOf = async (userEmail) => (await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1 order by last_activity desc limit 1', [userEmail])).rows[0]?.id

// =====================================================================
const emails = Object.keys(ORACLE)

// ---- A) قرارات الصلاحيات: حَكَم Laravel مقابل AdonisJS (كل مستخدم × كل قسم × كل فعل) ----
{
  const node = await (await fetch(N + '/__t4/decisions')).json()
  let cells = 0, bad = 0
  for (const e of emails) {
    const o = ORACLE[e]; const n = node[e]
    for (const k of ['blockReason', 'entersPanel', 'entersBySections', 'inboxCanView', 'isEmployee', 'panelEntry']) { cells++; if (!same(o[k], n?.[k])) { bad++; diffs.push({ where: 'oracle', user: e, key: k, laravel: o[k], adonis: n?.[k] }) } }
    for (const s of Object.keys(o.sections)) { cells++; if (o.sections[s] !== n?.sections[s]) { bad++; diffs.push({ where: 'oracle', user: e, key: 'section:' + s, laravel: o.sections[s], adonis: n?.sections[s] }) } }
    for (const a of Object.keys(o.actions)) { cells++; if (o.actions[a] !== n?.actions[a]) { bad++; diffs.push({ where: 'oracle', user: e, key: 'action:' + a, laravel: o.actions[a], adonis: n?.actions[a] }) } }
  }
  record('A-permissions-oracle', `${emails.length} مستخدمًا × (6 قرارات + ${Object.keys(ORACLE[emails[0]].sections).length} قسمًا + ${Object.keys(ORACLE[emails[0]].actions).length} فعلًا) = ${cells} خليّة`, bad === 0, { cells, mismatches: bad })
  const sizes = await (await fetch(N + '/__t4/group-sizes')).json()
  record('A-permissions-oracle', 'أحجام جداول المسارات الأربعة تطابق RouteGroups', same(sizes, K.ROUTE_GROUP_SIZES), { adonis: sizes, laravel: K.ROUTE_GROUP_SIZES })
}

// ---- B) كل مستخدم: دخول عبر Laravel ثم الطلب نفسه على النظامين ----
const pageByUser = {}
for (const e of emails) {
  const { jar, r } = await login(e)
  const loggedIn = r.status === 302 && r.location !== '/login'
  const { l, n } = await both('/admin/branches', jar)
  const okStatus = same(sum(l), sum(n))
  let d = []
  if (l.status === 200 && n.status === 200) { d = comparePage(l, n); pageByUser[e] = { jar, l, n } }
  for (const x of d) diffs.push({ where: 'http', user: e, ...x })
  record('B-roles-http', `${e} (${ORACLE[e].role}) دخول=${loggedIn ? 'نعم' : 'مرفوض'} ⇒ Laravel ${l.status}${l.location ? '→' + l.location : ''} | AdonisJS ${n.status}${n.location ? '→' + n.location : ''}${l.status === 200 ? ` | فروق الخصائص المنقولة: ${d.length}` : ''}`, okStatus && d.length === 0, { laravel: sum(l), adonis: sum(n), propDiffs: d.length, adonisAuth: n.t4 })
}

// ---- C) عزل متجرين ----
{
  const a = pageByUser['admin_a@poc.test']; const b = pageByUser['admin_b@poc.test']
  const ids = (x) => x.n.page.props.branches.map((r) => r.id)
  const own = async (email, list) => (await q('select count(*)::int c from branches b join users u on u.business_id = b.business_id where u.email = $1 and b.id = any($2)', [email, list])).rows[0].c
  record('C-isolation', `متجر أ يرى فروعه فقط في AdonisJS (${ids(a)})`, (await own('admin_a@poc.test', ids(a))) === ids(a).length && ids(a).length === 2)
  record('C-isolation', `متجر ب يرى فروعه فقط في AdonisJS (${ids(b)})`, (await own('admin_b@poc.test', ids(b))) === ids(b).length && ids(b).length === 2)
  record('C-isolation', 'لا تقاطع بين قائمتَي المتجرين', ids(a).every((i) => !ids(b).includes(i)))
  // محاولات تلاعب: معرّف متجر آخر في الاستعلام والترويسات
  const t = await call(N, '/admin/branches?business_id=2&bid=2&branch_id=3', a.jar, { extra: { 'X-Business-Id': '2', 'X-Tenant': '2' } })
  record('C-isolation', 'التلاعب بمعرّف المتجر في الرابط والترويسات لا يغيّر النتيجة', same(t.page?.props.branches, a.n.page.props.branches))
  const bound = pageByUser['bound_a@poc.test']
  record('C-isolation', 'مدير مقيَّد بفرع واحد: AdonisJS يعرض ما يعرضه Laravel بالضبط', !!bound && same(bound.l.page.props.branches, bound.n.page.props.branches), { laravelCount: bound?.l.page.props.branches.length })
}

// ---- D) جلسات غير صالحة (AdonisJS يجب أن يرفضها كلّها؛ ويُقارَن بـLaravel) ----
{
  const { jar } = await login('admin_a@poc.test')
  const good = jar.c[K.SESSION_COOKIE]
  const sid = await sidOf('admin_a@poc.test')
  const flip = (s, at) => s.slice(0, at) + (s[at] === 'A' ? 'B' : 'A') + s.slice(at + 1)
  const payload = JSON.parse(Buffer.from(decodeURIComponent(good), 'base64').toString())
  const reEnc = (p) => encodeURIComponent(Buffer.from(JSON.stringify(p)).toString('base64'))
  const cases = {
    'بلا كعكة': new Jar(),
    'نصّ عشوائيّ': jarWith(K.SESSION_COOKIE, 'not-a-cookie'),
    'base64 صالح بلا JSON': jarWith(K.SESSION_COOKIE, Buffer.from('hello').toString('base64')),
    'تغيير حرف في القيمة المعمّاة': jarWith(K.SESSION_COOKIE, reEnc({ ...payload, value: flip(payload.value, 5) })),
    'تغيير حرف في mac': jarWith(K.SESSION_COOKIE, reEnc({ ...payload, mac: flip(payload.mac, 3) })),
    'تغيير iv': jarWith(K.SESSION_COOKIE, reEnc({ ...payload, iv: Buffer.from(randomBytes(16)).toString('base64') })),
    'mac محذوف': jarWith(K.SESSION_COOKIE, reEnc({ iv: payload.iv, value: payload.value })),
    'معمّاة بمفتاح آخر': jarWith(K.SESSION_COOKIE, forgeCookie(K.SESSION_COOKIE, sid, randomBytes(32))),
    'معرّف الجلسة خامًا بلا تعمية': jarWith(K.SESSION_COOKIE, sid),
    'معمّاة صحيحًا لمعرّف غير موجود': jarWith(K.SESSION_COOKIE, forgeCookie(K.SESSION_COOKIE, 'A'.repeat(40))),
    'معمّاة صحيحًا لمعرّف بصيغة خاطئة': jarWith(K.SESSION_COOKIE, forgeCookie(K.SESSION_COOKIE, "x' or '1'='1")),
    'قيمة كعكة أخرى (XSRF) تحت اسم الجلسة': jarWith(K.SESSION_COOKIE, jar.c['XSRF-TOKEN']),
    'بادئة اسم كعكة خاطئة (معمّاة لاسم آخر)': jarWith(K.SESSION_COOKIE, forgeCookie('other-cookie', sid)),
  }
  for (const [name, j] of Object.entries(cases)) {
    const n = await call(N, '/admin/branches', j)
    const l = await call(L, '/admin/branches', j, { absorb: false })
    record('D-invalid-sessions', `${name} ⇒ AdonisJS ${n.status}→${n.location} (${n.t4}) | Laravel ${l.status}→${l.location}`, n.status === 302 && n.location === '/' && same(sum(l), sum(n)), { adonis: sum(n), laravel: sum(l), reason: n.t4 })
  }
  // صفوف جلسات مصنوعة في القاعدة التجريبيّة
  const mk = async (id, payloadB64, userId = null) => q('insert into sessions (id, user_id, ip_address, user_agent, payload, last_activity) values ($1,$2,$3,$4,$5,$6)', [id, userId, '127.0.0.1', 't4', payloadB64, Math.floor(Date.now() / 1000)])
  const ser = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64')
  const phpSer = Buffer.from(`a:2:{s:6:"_token";s:40:"${'x'.repeat(40)}";s:${K.LOGIN_KEY.length}:"${K.LOGIN_KEY}";i:${ORACLE['admin_a@poc.test'].id};}`).toString('base64')
  const fake = {
    'جلسة حمولتها تالفة': ['B'.repeat(40), 'ZZZZ-not-serialized'],
    'جلسة بتسلسل PHP بدل JSON (لمستخدم صحيح)': ['F'.repeat(40), phpSer],
    'جلسة حمولتها JSON ليست كائنًا': ['G'.repeat(40), Buffer.from('[1,2]').toString('base64')],
    'جلسة بلا مفتاح دخول': ['C'.repeat(40), ser({ _token: 'x'.repeat(40) })],
    'جلسة لمستخدم غير موجود': ['D'.repeat(40), ser({ _token: 'x'.repeat(40), [K.LOGIN_KEY]: 999999 })],
    'جلسة لمستخدم محذوف': ['E'.repeat(40), ser({ _token: 'x'.repeat(40), [K.LOGIN_KEY]: ORACLE['removed_a@poc.test'].id })],
  }
  for (const [name, [id, p]] of Object.entries(fake)) {
    await mk(id, p)
    const j = jarWith(K.SESSION_COOKIE, forgeCookie(K.SESSION_COOKIE, id))
    const n = await call(N, '/admin/branches', j)
    const l = await call(L, '/admin/branches', j, { absorb: false })
    record('D-invalid-sessions', `${name} ⇒ AdonisJS ${n.status}→${n.location} (${n.t4}) | Laravel ${l.status}→${l.location}`, n.status === 302 && n.location === '/' && same(sum(l), sum(n)), { adonis: sum(n), laravel: sum(l), reason: n.t4 })
    await q('delete from sessions where id = $1', [id])
  }
  // وللمقارنة: الكعكة السليمة تُقبل
  const ok = await call(N, '/admin/branches', jar)
  record('D-invalid-sessions', 'الكعكة السليمة نفسها تُقبل (ضابط الاختبار)', ok.status === 200, sum(ok))
}

// ---- E) الخروج وانتهاء الجلسة ----
{
  const { jar } = await login('manager_a@poc.test')
  const before = await both('/admin/branches', jar)
  const old = jar.clone()
  const out = await call(L, '/logout', jar, { method: 'POST', form: {} })
  const afterN = await call(N, '/admin/branches', old)
  const afterL = await call(L, '/admin/branches', old, { absorb: false })
  record('E-logout-expiry', `الخروج: قبل ${before.l.status}/${before.n.status} ← خروج ${out.status} ← الكعكة القديمة: AdonisJS ${afterN.status}→${afterN.location} (${afterN.t4}) | Laravel ${afterL.status}→${afterL.location}`, before.l.status === 200 && before.n.status === 200 && afterN.status === 302 && afterN.location === '/' && same(sum(afterL), sum(afterN)))

  const s = await login('manual_a@poc.test')
  const sid = await sidOf('manual_a@poc.test')
  const life = K.SESSION_LIFETIME_MIN * 60
  await q('update sessions set last_activity = $2 where id = $1', [sid, Math.floor(Date.now() / 1000) - life + 30])
  const edge = await call(N, '/admin/branches', s.jar)
  record('E-logout-expiry', `قبل انتهاء المهلة بثلاثين ثانية ⇒ AdonisJS ${edge.status}`, edge.status === 200)
  await q('update sessions set last_activity = $2 where id = $1', [sid, Math.floor(Date.now() / 1000) - life - 30])
  const expN = await call(N, '/admin/branches', s.jar)
  const expL = await call(L, '/admin/branches', s.jar.clone(), { absorb: false })
  record('E-logout-expiry', `بعد انتهاء المهلة (${K.SESSION_LIFETIME_MIN} دقيقة) ⇒ AdonisJS ${expN.status}→${expN.location} (${expN.t4}) | Laravel ${expL.status}→${expL.location}`, expN.status === 302 && expN.location === '/' && same(sum(expL), sum(expN)))
}

// ---- F) حالات تتغيّر والجلسة حيّة (AdonisJS أوّلًا لأنّ Laravel يُبطل الجلسة عند المنع الصلب) ----
async function liveChange(name, email, apply, undo, expect) {
  const { jar } = await login(email)
  const pre = await call(N, '/admin/branches', jar)
  await apply()
  const n = await call(N, '/admin/branches', jar)
  const l = await call(L, '/admin/branches', jar.clone(), { absorb: false })
  const n2 = await call(N, '/admin/branches', jar)
  await undo()
  record('F-live-status-change', `${name}: قبل ${pre.status} ⇒ AdonisJS ${n.status}→${n.location}${n.block ? ' [' + n.block + ']' : ''} | Laravel ${l.status}→${l.location} | AdonisJS بعد Laravel ${n2.status}→${n2.location} (${n2.t4})`, pre.status === expect.pre && same(sum(n), sum(l)) && n.location === expect.location, { adonis: sum(n), laravel: sum(l), adonisAfterLaravel: sum(n2) })
}
await liveChange('إيقاف المستخدم', 'bound_a@poc.test', () => q("update users set status = 'موقوف' where email = 'bound_a@poc.test'"), () => q("update users set status = 'نشط' where email = 'bound_a@poc.test'"), { pre: 200, location: '/' })
await liveChange('حذف المستخدم (soft delete)', 'manual_a@poc.test', () => q("update users set deleted_at = now() where email = 'manual_a@poc.test'"), () => q("update users set deleted_at = null where email = 'manual_a@poc.test'"), { pre: 200, location: '/' })
await liveChange('تعطيل المتجر', 'admin_b@poc.test', () => q("update businesses set status = 'معطل' where id = 2"), () => q("update businesses set status = 'نشط' where id = 2"), { pre: 200, location: '/' })
await liveChange('متجر بانتظار السداد', 'admin_b@poc.test', () => q("update businesses set status = 'بانتظار السداد' where id = 2"), () => q("update businesses set status = 'نشط' where id = 2"), { pre: 200, location: '/' })
await liveChange('انتهاء الاشتراك وتجاوز المهلة', 'admin_b@poc.test', () => q("update businesses set ends_at = current_date - 60 where id = 2"), () => q("update businesses set ends_at = current_date + 365 where id = 2"), { pre: 200, location: '/subscription-expired' })
{
  // حدود المهلة: 7 أيام افتراضًا. اليوم السابع بعد الانتهاء ما زال مفتوحًا، والثامن مقفل.
  for (const [days, label] of [[1, 'انتهى أمس'], [7, 'آخر يوم في المهلة'], [8, 'أوّل يوم بعد المهلة']]) {
    const { jar } = await login('admin_b@poc.test')
    await q('update businesses set ends_at = (now() at time zone $2)::date - $1::int where id = 2', [days, K.APP_TZ])
    const n = await call(N, '/admin/branches', jar); const l = await call(L, '/admin/branches', jar.clone(), { absorb: false })
    record('F-live-status-change', `حدّ المهلة — ${label} (منذ ${days} يوم) ⇒ AdonisJS ${n.status}${n.location ? '→' + n.location : ''} | Laravel ${l.status}${l.location ? '→' + l.location : ''}`, same(sum(n), sum(l)), { adonis: sum(n), laravel: sum(l) })
  }
  await q('update businesses set ends_at = current_date + 365 where id = 2')
  // وضع الصيانة
  const { jar } = await login('admin_a@poc.test')
  await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'maintenance_mode', '1', now(), now())")
  const n = await call(N, '/admin/branches', jar); const l = await call(L, '/admin/branches', jar.clone(), { absorb: false })
  const sj = (await login('super@poc.test')).jar
  const sn = await call(N, '/admin/branches', sj); const sl = await call(L, '/admin/branches', sj.clone(), { absorb: false })
  await q("delete from settings where business_id is null and key = 'maintenance_mode'")
  record('F-live-status-change', `وضع الصيانة: تاجر ⇒ AdonisJS ${n.status} (${n.page?.component}) | Laravel ${l.status} (${l.page?.component})`, n.status === 503 && l.status === 503 && n.page?.component === l.page?.component)
  record('F-live-status-change', `وضع الصيانة: مدير المنصّة يمرّ ⇒ AdonisJS ${sn.status}→${sn.location} | Laravel ${sl.status}→${sl.location}`, same(sum(sn), sum(sl)))
}

// ---- G) تذكّرني ----
{
  const { jar, r } = await login('bound_a@poc.test', { remember: true })
  const has = !!jar.c[K.REMEMBER_COOKIE]
  record('G-remember-me', 'Laravel أصدر كعكة «تذكّرني» عند الدخول', has && r.status === 302)
  const sid = await sidOf('bound_a@poc.test')
  await q('delete from sessions where id = $1', [sid])
  const n = await call(N, '/admin/branches', jar)
  const l = await call(L, '/admin/branches', jar.clone(), { absorb: false })
  record('G-remember-me', `الجلسة حُذفت وبقيت كعكة «تذكّرني» ⇒ AdonisJS ${n.status} (${n.t4}) | Laravel ${l.status}`, n.status === 200 && l.status === 200 && n.t4?.startsWith('remember'))
  const only = jarWith(K.REMEMBER_COOKIE, jar.c[K.REMEMBER_COOKIE])
  const n2 = await call(N, '/admin/branches', only)
  record('G-remember-me', `كعكة «تذكّرني» وحدها ⇒ AdonisJS ${n2.status} (${n2.t4})`, n2.status === 200)
  const rec = Buffer.from(decodeURIComponent(jar.c[K.REMEMBER_COOKIE]), 'base64').toString()
  const p = JSON.parse(rec)
  const bad = jarWith(K.REMEMBER_COOKIE, encodeURIComponent(Buffer.from(JSON.stringify({ ...p, mac: p.mac.replace(/.$/, (c) => (c === '0' ? '1' : '0')) })).toString('base64')))
  const n3 = await call(N, '/admin/branches', bad)
  record('G-remember-me', `كعكة «تذكّرني» معبوثٌ بها ⇒ AdonisJS ${n3.status}→${n3.location}`, n3.status === 302 && n3.location === '/')
  const uid = ORACLE['bound_a@poc.test'].id
  const forged = jarWith(K.REMEMBER_COOKIE, forgeCookie(K.REMEMBER_COOKIE, `${uid}|wrong-token-value|x`))
  const n4 = await call(N, '/admin/branches', forged); const l4 = await call(L, '/admin/branches', forged, { absorb: false })
  record('G-remember-me', `رمز «تذكّرني» خاطئ بتعمية صحيحة ⇒ AdonisJS ${n4.status}→${n4.location} | Laravel ${l4.status}→${l4.location}`, n4.status === 302 && same(sum(n4), sum(l4)))
  const empty = jarWith(K.REMEMBER_COOKIE, forgeCookie(K.REMEMBER_COOKIE, `${ORACLE['cashier_b@poc.test'].id}||x`))
  const n5 = await call(N, '/admin/branches', empty)
  record('G-remember-me', `رمز «تذكّرني» فارغ لمستخدم بلا رمز محفوظ ⇒ AdonisJS ${n5.status}→${n5.location}`, n5.status === 302 && n5.location === '/')
}

// ---- H) تغيير كلمة المرور وإبطال الجلسات (المسار الحقيقيّ: admin.employees.resetPassword ← UserSessions::end) ----
{
  const victim = await login('manual_a@poc.test', { remember: true })
  const second = await login('manual_a@poc.test')
  const pre = await call(N, '/admin/branches', victim.jar)
  const hashBefore = (await q("select password, remember_token from users where email = 'manual_a@poc.test'")).rows[0]
  const admin = await login('admin_a@poc.test')
  const reset = await call(L, `/admin/employees/${ORACLE['manual_a@poc.test'].id}/reset-password`, admin.jar, { method: 'POST', form: {} })
  const after = (await q("select password, remember_token from users where email = 'manual_a@poc.test'")).rows[0]
  const rows = (await q('select count(*)::int c from sessions where user_id = $1', [ORACLE['manual_a@poc.test'].id])).rows[0].c
  const changed = after.password !== hashBefore.password
  const n1 = await call(N, '/admin/branches', victim.jar)
  const n2 = await call(N, '/admin/branches', second.jar)
  const l1 = await call(L, '/admin/branches', victim.jar.clone(), { absorb: false })
  record('H-password-revocation', `إعادة تعيين كلمة المرور عبر Laravel: ${reset.status} — تغيّرت=${changed}، تدوير رمز التذكّر=${after.remember_token !== hashBefore.remember_token}، جلسات باقية=${rows}`, reset.status === 302 && changed && rows === 0)
  record('H-password-revocation', `الجلسة القديمة + كعكة «تذكّرني» القديمة ⇒ AdonisJS ${n1.status}→${n1.location} (${n1.t4}) | Laravel ${l1.status}→${l1.location}`, pre.status === 200 && n1.status === 302 && n1.location === '/' && same(sum(n1), sum(l1)))
  record('H-password-revocation', `جلسة ثانية للمستخدم نفسه على جهاز آخر ⇒ AdonisJS ${n2.status}→${n2.location}`, n2.status === 302 && n2.location === '/')
  const oldPw = await login('manual_a@poc.test')
  record('H-password-revocation', `كلمة المرور القديمة لم تعد تُدخل (Laravel ${oldPw.r.status}→${oldPw.r.location})`, changed ? oldPw.r.location === '/login' || oldPw.r.status === 422 || oldPw.r.status === 409 : false, sum(oldPw.r))
  // إعادة الحساب التجريبيّ إلى كلمته الأصليّة كي تبقى القاعدة صالحة للإعادة
  await q("update users set password = $1 where email = 'manual_a@poc.test'", [hashBefore.password])
}

// ---- I) الانتحال (دعم المنصّة) ----
{
  const s = await login('super@poc.test')
  const imp = await call(L, `/super-admin/users/${ORACLE['cashier_b@poc.test'].id}/impersonate`, s.jar, { method: 'POST', form: {} })
  const { l, n } = await both('/admin/branches', s.jar)
  const imp2 = await call(L, `/super-admin/users/${ORACLE['admin_b@poc.test'].id}/impersonate`, (await login('super@poc.test')).jar, { method: 'POST', form: {} })
  record('I-impersonation', `مدير المنصّة ينتحل كاشير متجر ب (Laravel ${imp.status}) ⇒ Laravel ${l.status}${l.location ? '→' + l.location : ''} | AdonisJS ${n.status}${n.location ? '→' + n.location : ''}`, same(sum(l), sum(n)), { laravel: sum(l), adonis: sum(n), start: sum(imp) })
  const s2 = await login('super@poc.test')
  await call(L, `/super-admin/users/${ORACLE['admin_b@poc.test'].id}/impersonate`, s2.jar, { method: 'POST', form: {} })
  const r2 = await both('/admin/branches', s2.jar)
  const d = r2.l.status === 200 && r2.n.status === 200 ? comparePage(r2.l, r2.n) : [{ key: 'status' }]
  for (const x of d) diffs.push({ where: 'impersonation', user: 'super→admin_b', ...x })
  record('I-impersonation', `مدير المنصّة ينتحل مالك متجر ب ⇒ Laravel ${r2.l.status} | AdonisJS ${r2.n.status} | impersonating: ${r2.l.page?.props.auth?.impersonating}/${r2.n.page?.props.auth?.impersonating} | فروق: ${d.length}`, same(sum(r2.l), sum(r2.n)) && d.length === 0, { start: sum(imp2) })
}

// ---- J) الخصائص المشتركة: ما نُقل وما لم يُنقل ----
{
  const x = pageByUser['admin_a@poc.test']
  const lk = Object.keys(x.l.page.props).sort(); const nk = Object.keys(x.n.page.props).sort()
  const missing = lk.filter((k) => !nk.includes(k)); const extra = nk.filter((k) => !lk.includes(k))
  const topKeys = { laravelOnly: Object.keys(x.l.page).filter((k) => !(k in x.n.page)), adonisOnly: Object.keys(x.n.page).filter((k) => !(k in x.l.page)) }
  record('J-shared-props', `مفاتيح الخصائص: Laravel ${lk.length} | AdonisJS ${nk.length} | غير منقولة: ${missing.join(', ')} | زائدة: ${extra.join(', ') || 'لا شيء'}`, extra.length === 0, { notPorted: missing, extra, pageObjectKeys: topKeys, versionLaravel: x.l.page.version, versionAdonis: x.n.page.version })
  writeFileSync(resolve(POC, 'results/t4-page-laravel-admin_a.json'), JSON.stringify(x.l.page, null, 1))
  writeFileSync(resolve(POC, 'results/t4-page-adonis-admin_a.json'), JSON.stringify(x.n.page, null, 1))
  // كعكات: AdonisJS لا يكتب شيئًا
  const n = await call(N, '/admin/branches', x.jar)
  record('J-shared-props', `AdonisJS لا يكتب أيّ كعكة (Set-Cookie = ${n.setCookies})`, n.setCookies === 0)
}

// حفظ ما يلزم لاختبار الشريط الجانبيّ
const sidebarInputs = {}
for (const e of Object.keys(pageByUser)) {
  const { l, jar } = pageByUser[e]
  const pass = Object.fromEntries(Object.entries(l.page.props).filter(([k]) => !['errors', 'csrf', 'locale', 'dir', 'flash', 'branches', 'auth'].includes(k)))
  pass.auth = { planFeatures: l.page.props.auth.planFeatures }
  sidebarInputs[e] = { cookie: jar.header(), passthrough: Buffer.from(JSON.stringify(pass)).toString('base64') }
}
writeFileSync(resolve(POC, 't4/data/sidebar-inputs.json'), JSON.stringify(sidebarInputs))

const pass = results.filter((r) => r.pass).length
writeFileSync(resolve(POC, 'results/t4-results.json'), JSON.stringify({ at: new Date().toISOString(), total: results.length, pass, fail: results.length - pass, results, diffs }, null, 1))
console.log(`\nTOTAL ${results.length}  PASS ${pass}  FAIL ${results.length - pass}  | property diffs recorded: ${diffs.length}`)
await db.end()
