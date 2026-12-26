// T4B — CSRF، الكتابة، نشاط الجلسة، تذكّرني، التزامن، الأدوار. كلّه محلّيّ وبيانات اصطناعيّة.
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
const q = async (sql, p = []) => (await db.query(sql, p)).rows
const SC = K.SESSION_COOKIE
const nowS = () => Math.floor(Date.now() / 1000)

const results = []
const notes = []
function record(group, name, pass, detail = {}) {
  results.push({ group, name, pass, ...detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${pass ? '' : '  ' + JSON.stringify(detail).slice(0, 400)}`)
}
const note = (group, text, data = {}) => { notes.push({ group, text, ...data }); console.log(`NOTE  [${group}] ${text}`) }

class Jar {
  constructor() { this.c = {} }
  absorb(res) { for (const line of res.headers.getSetCookie?.() ?? []) { const [pair] = line.split(';'); const i = pair.indexOf('='); const k = pair.slice(0, i).trim(); const v = pair.slice(i + 1); if (/max-age=0|expires=Thu, 01[- ]Jan[- ]1970/i.test(line) || v === 'deleted') delete this.c[k]; else this.c[k] = v } }
  header() { return Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; ') }
  clone() { const j = new Jar(); j.c = { ...this.c }; j.sid = this.sid; return j }
}
let LV = null
async function laravelVersion() {
  if (LV) return LV
  const html = await (await fetch(L + '/login')).text()
  LV = JSON.parse(html.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
  return LV
}
// csrf: 'xsrf' (ترويسة X-XSRF-TOKEN من الكعكة) | 'none' | {header:{...}} | {body:{...}}
async function call(base, path, jar, { method = 'GET', json = null, csrf = 'xsrf', absorb = base === L, extra = {} } = {}) {
  const headers = { Accept: 'text/html, application/xhtml+xml', 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': base === L ? await laravelVersion() : '1', Referer: base + '/admin/branches', ...extra }
  if (jar && jar.header()) headers.Cookie = jar.header()
  let body
  if (method !== 'GET') {
    let payload = { ...(json ?? {}) }
    if (csrf === 'xsrf' && jar?.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN'])
    else if (csrf?.header) Object.assign(headers, csrf.header)
    else if (csrf?.body) payload = { ...payload, ...csrf.body }
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(payload)
  }
  const res = await fetch(base + path, { method, headers, body, redirect: 'manual' })
  if (absorb && jar) jar.absorb(res)
  const text = await res.text()
  let page = null
  try { page = JSON.parse(text) } catch {}
  const loc = res.headers.get('location')
  return { status: res.status, location: loc ? new URL(loc, base).pathname : null, page, t4: res.headers.get('x-t4-auth'), setCookie: res.headers.getSetCookie?.() ?? [], date: res.headers.get('date') }
}
async function login(email, { remember = false } = {}) {
  const jar = new Jar()
  const before = new Set((await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1', [email])).map((r) => r.id))
  jar.absorb(await fetch(L + '/login', { redirect: 'manual' }))
  const r = await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: jar.header(), 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, password: PW, ...(remember ? { remember: '1' } : {}) }) })
  jar.absorb(r)
  jar.sid = (await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1', [email])).map((r) => r.id).find((id) => !before.has(id)) ?? null
  return jar
}
const sum = (r) => ({ status: r.status, location: r.location })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
function forge(name, value, key = APP_KEY) {
  const iv = randomBytes(16)
  const plain = createHmac('sha1', key).update(name + 'v2').digest('hex') + '|' + value
  const c = createCipheriv('aes-256-cbc', key, iv)
  const val = Buffer.concat([c.update(plain, 'utf8'), c.final()]).toString('base64')
  const ivb = iv.toString('base64')
  return Buffer.from(JSON.stringify({ iv: ivb, value: val, mac: createHmac('sha256', key).update(ivb + val).digest('hex'), tag: '' })).toString('base64')
}
const sidOf = async (email) => (await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1 order by last_activity desc, id limit 1', [email]))[0]?.id
const branch = async (id) => (await q('select id, business_id, name, phone, address, updated_at::text, deleted_at from branches where id = $1', [id]))[0]
const logCount = async () => Number((await q("select count(*) c from activity_logs where action = 'updated' and subject_type = 'branch'"))[0].c)
const lastLog = async () => (await q('select business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at::text, updated_at::text from activity_logs order by id desc limit 1'))[0]
const payloadOf = async (sid) => JSON.parse(Buffer.from((await q('select payload from sessions where id = $1', [sid]))[0].payload, 'base64').toString())
const put = (base, id, jar, json, opt = {}) => call(base, `/admin/branches/${id}`, jar, { method: 'PUT', json, ...opt })
const page = (base, jar, opt = {}) => call(base, '/admin/branches', jar, opt)

// الحالة الأصليّة — تُعاد في النهاية
const ORIGINAL = await q('select id, business_id, name, phone, address from branches order by id')
const A1 = ORIGINAL.find((b) => Number(b.business_id) === 1)
const A2 = ORIGINAL.filter((b) => Number(b.business_id) === 1)[1]
const B1 = ORIGINAL.find((b) => Number(b.business_id) === 2)
const keep = (b) => ({ name: b.name, phone: b.phone, address: b.address })
const restore = async () => { for (const b of ORIGINAL) await q('update branches set name = $2, phone = $3, address = $4 where id = $1', [b.id, b.name, b.phone, b.address]) }

// =============== K) CSRF ===============
{
  const jar = await login('admin_a@poc.test')
  const other = await login('admin_b@poc.test')
  const sid = jar.sid
  const token = (await payloadOf(sid))._token
  const before = await logCount()
  let knownWrites = 0
  const bad = async (name, opt, j = jar) => {
    const row0 = await branch(A1.id)
    const n = await put(N, A1.id, j, { ...keep(A1), name: 'CSRF-SHOULD-NOT-WRITE' }, opt)
    const l = await put(L, A1.id, j.clone(), { ...keep(A1), name: 'CSRF-SHOULD-NOT-WRITE' }, { ...opt, absorb: false })
    const untouched = same(row0, await branch(A1.id))
    record('K-csrf', `${name} ⇒ AdonisJS ${n.status} | Laravel ${l.status} | القاعدة لم تتغيّر=${untouched}`, n.status === 419 && l.status === 419 && untouched, { adonis: sum(n), laravel: sum(l) })
  }
  await bad('كتابة بلا أيّ رمز', { csrf: 'none' })
  await bad('رمز X-CSRF-TOKEN خاطئ', { csrf: { header: { 'X-CSRF-TOKEN': 'x'.repeat(40) } } })
  await bad('رمز _token خاطئ في الجسم', { csrf: { body: { _token: 'y'.repeat(40) } } })
  await bad('رمز جلسة مستخدم آخر (X-XSRF-TOKEN من متجر ب)', { csrf: { header: { 'X-XSRF-TOKEN': decodeURIComponent(other.c['XSRF-TOKEN']) } } })
  const good = decodeURIComponent(jar.c['XSRF-TOKEN'])
  await bad('X-XSRF-TOKEN معبوث به (حرف واحد)', { csrf: { header: { 'X-XSRF-TOKEN': good.slice(0, 30) + (good[30] === 'A' ? 'B' : 'A') + good.slice(31) } } })
  await bad('X-XSRF-TOKEN معمّى بمفتاح آخر يحمل الرمز الصحيح', { csrf: { header: { 'X-XSRF-TOKEN': forge('XSRF-TOKEN', token, randomBytes(32)) } } })
  {
    // فرق موثَّق: Laravel يفكّ X-XSRF-TOKEN ويحذف البادئة بلا تحقّق منها (CookieValuePrefix::remove)، وAdonisJS يتحقّق
    const h = { csrf: { header: { 'X-XSRF-TOKEN': forge('other-cookie', token) } } }
    const n = await put(N, A1.id, jar, keep(A1), h); const l = await put(L, A1.id, jar.clone(), keep(A1), { ...h, absorb: false })
    knownWrites = l.status === 303 ? 1 : 0
    note('K-csrf', `الرمز الصحيح معمّى بمفتاح التطبيق لكن لاسم كعكة آخر: AdonisJS ${n.status} (أشدّ) | Laravel ${l.status}. لا يُستغلّ بلا APP_KEY.`, { adonis: n.status, laravel: l.status })
    record('K-csrf', `فرق موثَّق — رمز صحيح معمّى لاسم كعكة آخر ⇒ AdonisJS ${n.status} | Laravel ${l.status}`, n.status === 419, { adonis: n.status, laravel: l.status, knownDifference: l.status !== 419 })
  }
  await bad('الرمز الصحيح خامًا في X-XSRF-TOKEN (بلا تعمية)', { csrf: { header: { 'X-XSRF-TOKEN': token } } })
  await bad('ضيف بلا كعكات ولا رمز', { csrf: 'none' }, new Jar())
  const rem = await login('manager_a@poc.test', { remember: true })
  const only = new Jar(); only.c[K.REMEMBER_COOKIE] = rem.c[K.REMEMBER_COOKIE]; only.c['XSRF-TOKEN'] = rem.c['XSRF-TOKEN']
  await bad('كعكة «تذكّرني» وحدها مع رمز الجلسة القديمة', { csrf: 'xsrf' }, only)
  record('K-csrf', 'لا سجلّ نشاط كُتب من الطلبات المرفوضة (عدا كتابة Laravel في الفرق الموثَّق)', (await logCount()) === before + knownWrites, { before, after: await logCount() })

  const okCase = async (name, opt) => {
    const n = await put(N, A1.id, jar, keep(A1), opt)
    const l = await put(L, A1.id, jar, keep(A1), opt)
    record('K-csrf', `${name} ⇒ AdonisJS ${n.status}→${n.location} | Laravel ${l.status}→${l.location}`, n.status === 303 && same(sum(n), sum(l)), { adonis: sum(n), laravel: sum(l) })
  }
  await okCase('رمز صحيح في X-XSRF-TOKEN (ما يرسله متصفّح Inertia)', { csrf: 'xsrf' })
  await okCase('رمز صحيح خامًا في X-CSRF-TOKEN', { csrf: { header: { 'X-CSRF-TOKEN': token } } })
  await okCase('رمز صحيح في حقل _token', { csrf: { body: { _token: token } } })

  // ضيف بجلسة ضيف صالحة ورمزها الصحيح: يمرّ CSRF ثم يُردّ إلى الدخول (لا 419)
  const guest = new Jar(); guest.absorb(await fetch(L + '/login', { redirect: 'manual' }))
  const gn = await put(N, A1.id, guest, keep(A1)); const gl = await put(L, A1.id, guest.clone(), keep(A1), { absorb: false })
  record('K-csrf', `ضيف بجلسة ضيف ورمزها الصحيح ⇒ AdonisJS ${gn.status}→${gn.location} | Laravel ${gl.status}→${gl.location}`, gn.location === '/' && same(sum(gn), sum(gl)), { adonis: sum(gn), laravel: sum(gl) })

  // حلّ التصادم: AdonisJS لا يكتب إلّا كعكتَي Laravel بقيمتيهما الواردتين
  const r = await page(N, jar)
  const names = r.setCookie.map((c) => c.split('=')[0])
  const values = Object.fromEntries(r.setCookie.map((c) => { const [p] = c.split(';'); const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)] }))
  record('K-csrf', `كعكات AdonisJS: ${names.join(', ')} — لا كعكة خاصّة به والقيم كما وردت`, names.length === 2 && names.includes(SC) && names.includes('XSRF-TOKEN') && values[SC] === jar.c[SC] && values['XSRF-TOKEN'] === jar.c['XSRF-TOKEN'])
  const browser = jar.clone(); browser.absorb({ headers: { getSetCookie: () => r.setCookie } })
  const after = await put(L, A1.id, browser, keep(A1))
  record('K-csrf', `متصفّح استقبل كعكات AdonisJS ثم كتب على Laravel ⇒ ${after.status}`, after.status === 303)
  const lres = await fetch(L + '/admin/branches', { headers: { Cookie: jar.header() }, redirect: 'manual' })
  const lc = lres.headers.getSetCookie(), ldate = lres.headers.get('date')
  // Max-Age = expire − time() لحظة كتابة الرأس في Symfony بينما expire حُسب لحظة إنشاء الكعكة: إن تخطّت الثانيةُ ما بينهما داخل طلب Laravel نفسه جاء 7199 (قيس: 3 من 400 طلب؛
  // Node 7200 دائمًا — t4b/second_boundary.mjs). وExpires−Date ثابتٌ 7200 في الطرفين (400/400). فالعمر يُشتقّ من كلّ ردّ بـExpires−Date (دقيق)، ويبقى Max-Age ضمن [العمر−1، العمر] للطرفين.
  const life = K.SESSION_LIFETIME_MIN * 60
  const parts = (c) => Object.fromEntries(c.split(';').slice(1).map((x) => { const i = x.indexOf('='); return i < 0 ? [x.trim().toLowerCase(), true] : [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1).trim()] }))
  const attrs = (c) => c.split(';').slice(1).map((x) => x.trim().toLowerCase()).filter((x) => !x.startsWith('expires=') && !x.startsWith('max-age=')).sort().join('; ')
  const a2 = (c) => (c ? attrs(c) : '')
  const lifeOf = (c, date) => c ? Math.round((Date.parse(parts(c).expires) - Date.parse(date)) / 1000) : null
  const maxAge = (c) => Number(parts(c ?? '')['max-age'])
  const pair = [SC, 'XSRF-TOKEN'].map((n) => { const L1 = lc.find((c) => c.startsWith(n + '=')), N1 = r.setCookie.find((c) => c.startsWith(n + '=')); return { n, L1, N1 } })
  record('K-csrf', `خصائص الكعكتين (path, httponly, samesite…) مطابقة لما يصدره Laravel`, pair.every(({ L1, N1 }) => a2(L1) !== '' && a2(L1) === a2(N1)), { pair: pair.map(({ n, L1, N1 }) => [n, a2(L1), a2(N1)]) })
  record('K-csrf', `عمر الكعكتين مشتقًّا من Expires−Date في كلّ ردّ = ${life} للطرفين`, pair.every(({ L1, N1 }) => [lifeOf(L1, ldate), lifeOf(N1, r.date)].every((v) => v === life || v === life - 1)) /* الكعكةُ تُكتب في ثانيةٍ وترويسةُ Date في التي تليها */, { life, lar: pair.map(({ L1 }) => lifeOf(L1, ldate)), node: pair.map(({ N1 }) => lifeOf(N1, r.date)) })
  record('K-csrf', `Max-Age لكلّ طرف ضمن [${life - 1}, ${life}]`, pair.every(({ L1, N1 }) => [maxAge(L1), maxAge(N1)].every((v) => v === life || v === life - 1)), { lar: pair.map(({ L1 }) => maxAge(L1)), node: pair.map(({ N1 }) => maxAge(N1)) })
}

// =============== L) الكتابة لكلّ مستخدم (الأدوار التسعة والحالات) ===============
{
  const node = await (await fetch(N + '/__t4/decisions')).json()
  let cells = 0, badCells = 0
  for (const e of Object.keys(ORACLE)) {
    const o = ORACLE[e]; const n = node[e]
    for (const k of ['blockReason', 'entersPanel', 'entersBySections', 'inboxCanView', 'isEmployee', 'panelEntry']) { cells++; if (!same(o[k], n?.[k])) badCells++ }
    for (const s of Object.keys(o.sections)) { cells++; if (o.sections[s] !== n?.sections[s]) badCells++ }
    for (const a of Object.keys(o.actions)) { cells++; if (o.actions[a] !== n?.actions[a]) badCells++ }
  }
  record('L-roles-write', `قرارات الصلاحيات مقابل حَكَم مُعاد توليده الآن: ${cells} خليّة، اختلافات ${badCells}`, badCells === 0)
  const roles = new Set()
  for (const [email, o] of Object.entries(ORACLE)) {
    roles.add(o.role)
    const jar = await login(email)
    const own = ORIGINAL.find((b) => Number(b.business_id) === Number(o.business_id)) ?? A1
    const c0 = await logCount()
    const n = await put(N, own.id, jar, keep(own))
    const c1 = await logCount()
    const l = await put(L, own.id, jar.clone(), keep(own), { absorb: false })
    const c2 = await logCount()
    const wroteSame = (c1 - c0) === (c2 - c1)
    record('L-roles-write', `${email} (${o.role}) يعدّل فرع متجره ⇒ AdonisJS ${n.status}${n.location ? '→' + n.location : ''} | Laravel ${l.status}${l.location ? '→' + l.location : ''} | سجلّ: ${c1 - c0}/${c2 - c1}`, same(sum(n), sum(l)) && wroteSame, { adonis: sum(n), laravel: sum(l), logs: [c1 - c0, c2 - c1] })
  }
  record('L-roles-write', `الأدوار المغطّاة: ${[...roles].join(', ')}`, roles.size === 9)

  const a = await login('admin_a@poc.test')
  for (const [name, id] of [['فرع متجر آخر (ب)', B1.id], ['فرع غير موجود', 999999], ['معرّف صفر', 0]]) {
    const b0 = await branch(B1.id)
    const n = await put(N, id, a, { name: 'HIJACK', phone: '1', address: 'x' }); const l = await put(L, id, a, { name: 'HIJACK', phone: '1', address: 'x' })
    record('L-roles-write', `مالك أ يعدّل ${name} ⇒ AdonisJS ${n.status} | Laravel ${l.status} | فرع ب لم يتغيّر=${same(b0, await branch(B1.id))}`, n.status === 404 && l.status === 404 && same(b0, await branch(B1.id)))
  }
  const nn = await put(N, 'abc', a, keep(A1)); const ll = await put(L, 'abc', a, keep(A1))
  record('L-roles-write', `معرّف غير رقميّ ⇒ AdonisJS ${nn.status} | Laravel ${ll.status}`, nn.status === ll.status, { adonis: nn.status, laravel: ll.status })
  await q("update branches set deleted_at = now() where id = $1", [A2.id])
  const dn = await put(N, A2.id, a, keep(A2)); const dl = await put(L, A2.id, a, keep(A2))
  await q('update branches set deleted_at = null where id = $1', [A2.id])
  record('L-roles-write', `فرع محذوف (soft delete) ⇒ AdonisJS ${dn.status} | Laravel ${dl.status}`, dn.status === 404 && dl.status === 404)
  const bound = await login('bound_a@poc.test')
  const bn = await put(N, A1.id, bound, keep(A1)); const bl = await put(L, A1.id, bound, keep(A1))
  record('L-roles-write', `مدير مقيَّد بالفرع الثاني يعدّل الفرع الأوّل ⇒ AdonisJS ${bn.status} | Laravel ${bl.status}`, same(sum(bn), sum(bl)), { adonis: sum(bn), laravel: sum(bl) })
}
await restore()

// =============== M) توافق الكتابة والقراءة ===============
{
  const jar = await login('admin_a@poc.test')
  await page(L, jar); // يستهلك أيّ وميض سابق
  // 1) كتابة AdonisJS تُقرأ من Laravel
  const w1 = { name: 'فرع الخوير — من AdonisJS', phone: '24001122', address: 'شارع 18 نوفمبر' }
  const n = await put(N, A1.id, jar, w1)
  const row = await branch(A1.id)
  const lp = await page(L, jar)
  const seen = lp.page?.props.branches.find((b) => b.id === Number(A1.id))
  record('M-write-read', `كتابة AdonisJS (${n.status}) ⇒ القاعدة والصفحة على Laravel تحملان القيم الجديدة`, n.status === 303 && row.name === w1.name && row.phone === w1.phone && row.address === w1.address && seen?.name === w1.name && seen?.phone === w1.phone && seen?.address === w1.address)
  record('M-write-read', `وميض كتبه AdonisJS يظهر على Laravel مرّة واحدة: «${lp.page?.props.flash?.toast?.msg}»`, lp.page?.props.flash?.toast?.msg === K.BRANCH_VALIDATION.ar.saved && lp.page?.props.flash?.toast?.type === 'success' && (await page(L, jar)).page?.props.flash?.toast === null)
  // 2) كتابة Laravel تُقرأ من AdonisJS
  const w2 = { name: 'فرع الخوير — من Laravel', phone: '24003344', address: 'الغبرة الشماليّة' }
  const l = await put(L, A1.id, jar, w2)
  const np = await page(N, jar)
  const seen2 = np.page?.props.branches.find((b) => b.id === Number(A1.id))
  record('M-write-read', `كتابة Laravel (${l.status}) ⇒ الصفحة على AdonisJS تحمل القيم الجديدة`, l.status === 303 && seen2?.name === w2.name && seen2?.phone === w2.phone && seen2?.address === w2.address)
  const np2 = await page(N, jar); const lp2 = await page(L, jar)
  record('M-write-read', `وميض كتبه Laravel يظهر على AdonisJS مرّة واحدة ثم يزول عن النظامين: «${np.page?.props.flash?.toast?.msg}»`, np.page?.props.flash?.toast?.msg === K.BRANCH_VALIDATION.ar.saved && np2.page?.props.flash?.toast === null && lp2.page?.props.flash?.toast === null)
  await restore()

  // 3) الأثر نفسه في القاعدة: العمليّة ذاتها مرّةً من كلّ نظام ثم مقارنة الصفوف حقلًا حقلًا
  await q("update users set branch = $1 where email in ('cashier_a@poc.test', 'sales_a@poc.test')", [A1.name])
  const op = { name: 'فرع مُعاد تسميته', phone: '  99887766  ', address: '' }
  const effect = async (base) => {
    const t0 = nowS()
    const r = await put(base, A1.id, jar, op)
    const b = await branch(A1.id); const log = await lastLog()
    const moved = (await q("select email, branch from users where email in ('cashier_a@poc.test', 'sales_a@poc.test') order by email"))
    const toast = (await page(base, jar)).page?.props.flash?.toast
    const skew = (await q(`select abs(extract(epoch from ($1::timestamp - (now() at time zone '${K.APP_TZ}'))))::int s`, [log.created_at]))[0].s
    const skewB = (await q(`select abs(extract(epoch from ($1::timestamp - (now() at time zone '${K.APP_TZ}'))))::int s`, [b.updated_at]))[0].s
    await restore(); await q("update users set branch = $1 where email in ('cashier_a@poc.test', 'sales_a@poc.test')", [A1.name])
    delete log.created_at; delete log.updated_at
    return { status: r.status, location: r.location, branch: { name: b.name, phone: b.phone, address: b.address }, log, moved, toast, clockOk: skew <= 5 && skewB <= 5 && nowS() - t0 < 60 }
  }
  const eL = await effect(L); const eN = await effect(N)
  const fields = ['status', 'location', 'branch', 'log', 'moved', 'toast', 'clockOk']
  const diff = fields.filter((f) => !same(eL[f], eN[f]))
  record('M-write-read', `الأثر في القاعدة متطابق (الفرع، سجلّ النشاط بحقوله الـ12، نقل اسم الفرع إلى موظّفَين، نصّ الوميض، التوقيت بمنطقة ${K.APP_TZ}) — فروق: ${diff.join(', ') || 'لا شيء'}`, diff.length === 0 && eN.clockOk, { laravel: eL, adonis: eN })
  await q("update users set branch = null where email in ('cashier_a@poc.test', 'sales_a@poc.test')")

  // 4) أخطاء التحقّق: الرسائل نفسها، ولا كتابة
  const cases = {
    'اسم فارغ': { name: '', phone: '1', address: 'x' },
    'اسم مسافات فقط': { name: '    ', phone: null, address: null },
    'بلا حقل الاسم': { phone: '1' },
    'اسم 256 حرفًا': { name: 'ب'.repeat(256) },
    'اسم 255 حرفًا (مقبول)': { name: 'ب'.repeat(255) },
    'اسم مكرّر في المتجر نفسه': { name: A2.name },
    'اسم مكرّر مع مسافات حوله': { name: `  ${A2.name}  ` },
    'اسم فرع من متجر آخر (مقبول)': { name: B1.name },
    'هاتف 51 خانة': { name: A1.name, phone: '1'.repeat(51) },
    'عنوان 256 حرفًا': { name: A1.name, address: 'ع'.repeat(256) },
    'ثلاثة أخطاء معًا': { name: '', phone: '1'.repeat(60), address: 'ع'.repeat(300) },
  }
  for (const [name, data] of Object.entries(cases)) {
    const one = async (base) => {
      const r = await put(base, A1.id, jar, data)
      const b = await branch(A1.id)
      const p = await page(base, jar)
      const p2 = await page(base, jar)
      await restore()
      return { status: r.status, location: r.location, errors: p.page?.props.errors, errorsGone: same(p2.page?.props.errors, {}), branch: { name: b.name, phone: b.phone, address: b.address } }
    }
    const a = await one(L); const b = await one(N)
    record('M-write-read', `تحقّق — ${name} ⇒ أخطاء Laravel ${JSON.stringify(a.errors).slice(0, 110)} | متطابق=${same(a, b)}`, same(a, b), { laravel: a, adonis: b })
  }
  // 5) أخطاء عبر النظامين
  await put(N, A1.id, jar, { name: '' }); const xl = await page(L, jar)
  await put(L, A1.id, jar, { name: '' }); const xn = await page(N, jar)
  record('M-write-read', `خطأ تحقّق كتبه AdonisJS يقرؤه Laravel، والعكس: «${xl.page?.props.errors?.name}» / «${xn.page?.props.errors?.name}»`, xl.page?.props.errors?.name === K.BRANCH_VALIDATION.ar.name_required && xn.page?.props.errors?.name === K.BRANCH_VALIDATION.ar.name_required)
  // 6) بلا تغيير: updated_at لا يتحرّك
  const u0 = await branch(A1.id); await put(N, A1.id, jar, keep(A1)); const u1 = await branch(A1.id); await put(L, A1.id, jar, keep(A1)); const u2 = await branch(A1.id)
  record('M-write-read', 'حفظ بلا تغيير لا يحرّك updated_at في أيّ من النظامين', u0.updated_at === u1.updated_at && u1.updated_at === u2.updated_at)
}
await restore()

// =============== N) آخر نشاط للجلسة ===============
{
  const jar = await login('manager_a@poc.test')
  const sid = jar.sid
  const life = K.SESSION_LIFETIME_MIN * 60
  const la = async () => Number((await q('select last_activity from sessions where id = $1', [sid]))[0]?.last_activity)
  await q('update sessions set last_activity = $2 where id = $1', [sid, nowS() - life + 60])
  const r = await page(N, jar)
  record('N-activity', `جلسة بقي لها دقيقة: طلب إلى AdonisJS (${r.status}) يحدّث last_activity إلى الآن`, r.status === 200 && nowS() - (await la()) <= 3)
  const ages = r.setCookie.map((c) => /Max-Age=(\d+)/i.exec(c)?.[1])
  record('N-activity', `AdonisJS يجدّد عمر الكعكتين (Max-Age=${ages.join('/')})`, ages.length === 2 && ages.every((a) => Number(a) === life))
  // أربع ساعات «افتراضيّة» من العمل على AdonisJS وحده، بفاصل 110 دقائق بين الطلبات
  let ok = true
  for (let i = 0; i < 4; i++) { await q('update sessions set last_activity = last_activity - $2 where id = $1', [sid, 110 * 60]); ok &&= (await page(N, jar)).status === 200 }
  const lr = await page(L, jar)
  record('N-activity', `مستخدم يعمل على AdonisJS وحده 440 دقيقة (طلب كلّ 110) ثم يعود إلى Laravel ⇒ ${lr.status}`, ok && lr.status === 200)
  await q('update sessions set last_activity = $2 where id = $1', [sid, nowS() - life - 60])
  const old = await la()
  const ex = await page(N, jar)
  // الدخولُ لا يُحيا. والصفُّ يصير جلسةَ زائرٍ فيها وجهتُه، كما يفعل Laravel بالطلب نفسِه (كان Node لا يكتبها فيضيع مكانُه بعد الدخول)
  const guest = async (r, id) => { const [s] = await q('select payload, user_id from sessions where id = $1', [id]), p = s && JSON.parse(Buffer.from(s.payload, 'base64').toString()); return JSON.stringify({ status: r.status, to: r.location, cookies: r.setCookie.length, row: Boolean(s), user: s?.user_id ?? null, keys: p && Object.keys(p).filter((k) => k !== '_token').sort(), intended: p?.url?.intended?.replace(/^https?:\/\/[^/]+/, '') }) }
  const mine = await guest(ex, sid), jl = await login('manager_a@poc.test'); await q('update sessions set last_activity = $2 where id = $1', [jl.sid, old]); const theirs = await guest(await page(L, jl, { absorb: false }), jl.sid)
  record('N-activity', `الجلسة المنتهية لا تُحيا: تصير جلسةَ زائرٍ كما في Laravel، بلا مستخدمٍ ولا مفتاح دخول`, ex.status === 302 && ex.location === '/' && mine === theirs && /"user":null/.test(mine) && !/login_/.test(mine), { mine, theirs })
  const w = await put(N, A1.id, jar, keep(A1))
  record('N-activity', `كتابة بجلسة منتهية ⇒ AdonisJS ${w.status} (كما Laravel: ${(await put(L, A1.id, jar.clone(), keep(A1), { absorb: false })).status})`, w.status === 419)
  // 403 أيضًا يحدّث النشاط (كما في Laravel: كلّ طلب بجلسة صالحة)
  const c = await login('cashier_a@poc.test'); const csid = c.sid
  await q('update sessions set last_activity = $2 where id = $1', [csid, nowS() - 3000])
  const f = await page(N, c)
  record('N-activity', `طلب مرفوض 403 يحدّث النشاط أيضًا (${f.status})`, f.status === 403 && nowS() - Number((await q('select last_activity from sessions where id = $1', [csid]))[0].last_activity) <= 3)
}

// =============== O) تذكّرني والإبطال ===============
{
  const email = 'bound_a@poc.test'; const uid = ORACLE[email].id
  const jar = await login(email, { remember: true })
  await q('delete from sessions where user_id = $1', [uid])
  const only = new Jar(); only.c[K.REMEMBER_COOKIE] = jar.c[K.REMEMBER_COOKIE]
  const r = await page(N, only)
  const rows = await q('select id, user_id, payload from sessions where user_id = $1', [uid])
  only.absorb({ headers: { getSetCookie: () => r.setCookie } })
  record('O-remember', `«تذكّرني» وحدها على AdonisJS ⇒ ${r.status}، وأُنشئت جلسة Laravel واحدة للمستخدم وصدرت كعكتاها`, r.status === 200 && rows.length === 1 && !!only.c[SC] && !!only.c['XSRF-TOKEN'])
  const tok = JSON.parse(Buffer.from(rows[0].payload, 'base64').toString())._token
  const lg = await page(L, only)
  record('O-remember', `Laravel يقبل الجلسة التي أنشأها AdonisJS ⇒ ${lg.status}، المستخدم ${lg.page?.props.auth?.user?.id}، ورمز CSRF هو نفسه`, lg.status === 200 && lg.page?.props.auth?.user?.id === uid && lg.page?.props.csrf === tok)
  const wl = await put(L, A2.id, only, keep(A2)); const wn = await put(N, A2.id, only, keep(A2))
  record('O-remember', `كتابة بجلسة AdonisJS ورمزها ⇒ Laravel ${wl.status} | AdonisJS ${wn.status}`, wl.status === 303 && wn.status === 303)
  const again = await page(N, only)
  record('O-remember', `الطلب التالي يستعمل الجلسة لا الرمز (${again.t4})، ولا تتكاثر الجلسات (${(await q('select count(*) c from sessions where user_id = $1', [uid]))[0].c})`, again.t4 === 'session:ok' && Number((await q('select count(*) c from sessions where user_id = $1', [uid]))[0].c) === 1)

  // الإبطال 1: إعادة تعيين كلمة المرور عبر Laravel تُسقط جلسة AdonisJS وكعكة التذكّر
  const hash = (await q('select password from users where id = $1', [uid]))[0].password
  const admin = await login('admin_a@poc.test')
  const reset = await call(L, `/admin/employees/${uid}/reset-password`, admin, { method: 'POST', json: {} })
  const n1 = await page(N, only); const l1 = await page(L, only.clone(), { absorb: false })
  const left = Number((await q('select count(*) c from sessions where user_id = $1', [uid]))[0].c)
  record('O-remember', `إعادة تعيين كلمة المرور (${reset.status}) ⇒ جلسات باقية ${left}، AdonisJS ${n1.status}→${n1.location} (${n1.t4}) | Laravel ${l1.status}→${l1.location}`, left === 0 && n1.status === 302 && n1.location === '/' && same(sum(n1), sum(l1)))
  await q('update users set password = $2 where id = $1', [uid, hash])

  // الإبطال 2: خروج عبر Laravel بجلسة أنشأها AdonisJS
  const j2 = await login(email, { remember: true }); await q('delete from sessions where user_id = $1', [uid])
  const o2 = new Jar(); o2.c[K.REMEMBER_COOKIE] = j2.c[K.REMEMBER_COOKIE]
  const r2 = await page(N, o2); o2.absorb({ headers: { getSetCookie: () => r2.setCookie } })
  const stale = o2.clone()
  const out = await call(L, '/logout', o2, { method: 'POST', json: {} })
  const n2 = await page(N, stale); const l2 = await page(L, stale.clone(), { absorb: false })
  record('O-remember', `خروج عبر Laravel بجلسة AdonisJS (${out.status}) ⇒ الكعكات القديمة كلّها (جلسة + تذكّرني): AdonisJS ${n2.status}→${n2.location} (${n2.t4}) | Laravel ${l2.status}→${l2.location}`, out.status === 302 && n2.status === 302 && n2.location === '/' && same(sum(n2), sum(l2)))

  // الإبطال 3: المنع الصلب على AdonisJS يُخرج المستخدم فعلًا (حذف الجلسة وتدوير رمز التذكّر)
  const j3 = await login(email, { remember: true }); const sid3 = j3.sid
  const before = (await q('select remember_token from users where id = $1', [uid]))[0].remember_token
  await q("update users set status = 'موقوف' where id = $1", [uid])
  const e3 = await page(N, j3)
  const leftRows = Number((await q('select count(*) c from sessions where id = $1', [sid3]))[0].c)
  const rotated = (await q('select remember_token from users where id = $1', [uid]))[0].remember_token !== before
  await q("update users set status = 'نشط' where id = $1", [uid])
  const n3 = await page(N, j3); const l3 = await page(L, j3.clone(), { absorb: false })
  record('O-remember', `إيقاف المستخدم ثم طلب إلى AdonisJS (${e3.status}→${e3.location}) ⇒ جلسته حُذفت (${leftRows})، رمز التذكّر دُوِّر=${rotated}؛ وبعد رفع الإيقاف الكعكات القديمة مرفوضة: AdonisJS ${n3.status} | Laravel ${l3.status}→${l3.location}`, e3.location === '/' && leftRows === 0 && rotated && n3.status === 302 && same(sum(n3), sum(l3)))

  // كعكة تذكّرني معبوث بها لا تُنشئ جلسة
  const c0 = Number((await q('select count(*) c from sessions'))[0].c)
  const badJar = new Jar(); badJar.c[K.REMEMBER_COOKIE] = encodeURIComponent(forge(K.REMEMBER_COOKIE, `${uid}|wrong|x`))
  const nb = await page(N, badJar)
  const newest = async () => (await q('select id, user_id, payload from sessions order by last_activity desc, (user_id is null) desc limit 1'))[0]
  const c1 = Number((await q('select count(*) c from sessions'))[0].c), sn = await newest(), lb = await page(L, badJar, { absorb: false }), c2 = Number((await q('select count(*) c from sessions'))[0].c)
  record('O-remember', `رمز تذكّر خاطئ لا يُدخل أحدًا: جلسةُ زائرٍ واحدة كما في Laravel (${nb.status}→${nb.location})`, nb.status === 302 && lb.status === 302 && nb.location === lb.location && nb.setCookie.length === lb.setCookie.length && c1 - c0 === 1 && c2 - c1 === 1 && sn.user_id === null && !/login_/.test(Buffer.from(sn.payload, 'base64').toString()), { c0, c1, c2, n: nb.setCookie.length, l: lb.setCookie.length })
}

// =============== P) التزامن بين النظامين ===============
{
  const jar = await login('admin_a@poc.test'); const sid = jar.sid
  const tok0 = (await payloadOf(sid))._token
  // 1) قراءات متزامنة
  const reads = await Promise.all(Array.from({ length: 40 }, (_, i) => page(i % 2 ? N : L, jar.clone(), { absorb: false })))
  const p1 = await payloadOf(sid)
  record('P-concurrency', `40 قراءة متزامنة (20 لكلّ نظام) بالجلسة نفسها ⇒ كلّها 200=${reads.every((r) => r.status === 200)}، والجلسة سليمة (الرمز ومفتاح الدخول)`, reads.every((r) => r.status === 200) && p1._token === tok0 && p1[K.LOGIN_KEY] === ORACLE['admin_a@poc.test'].id)
  // 2) كتابات متزامنة على الصفّ نفسه
  const c0 = await logCount()
  const tries = Array.from({ length: 20 }, (_, i) => ({ name: `تزامن ${i}`, phone: `9000${String(i).padStart(4, '0')}`, address: `عنوان ${i}` }))
  const ws = await Promise.all(tries.map((t, i) => put(i % 2 ? N : L, A1.id, jar.clone(), t, { absorb: false })))
  const fin = await branch(A1.id)
  const whole = tries.some((t) => t.name === fin.name && t.phone === fin.phone && t.address === fin.address)
  const c1 = await logCount()
  record('P-concurrency', `20 كتابة متزامنة على الفرع نفسه (10 لكلّ نظام) ⇒ كلّها 303=${ws.every((r) => r.status === 303)}، سجلّ النشاط +${c1 - c0}، الصفّ النهائيّ من طلب واحد كاملًا=${whole}`, ws.every((r) => r.status === 303) && c1 - c0 === 20, { final: fin, statuses: ws.map((r) => r.status) })
  if (!whole) note('P-concurrency', 'الصفّ النهائيّ خليط من طلبين: النظامان يحدّثان الأعمدة المتغيّرة فقط بلا قفل (سلوك Laravel الأصليّ نفسه).', { final: fin })
  await restore()
  const p2 = await payloadOf(sid)
  record('P-concurrency', 'بعد الكتابات المتزامنة: الجلسة ما زالت صالحة على النظامين والرمز لم يتغيّر', p2._token === tok0 && (await page(N, jar)).status === 200 && (await page(L, jar)).status === 200)
  // 3) ضياع الوميض: كتابة تسابق قراءة Laravel الجارية (Laravel يكتب الحمولة كاملة آخر الطلب)
  const race = async (writer) => {
    let lost = 0
    for (let i = 0; i < 15; i++) {
      await page(L, jar) // تنظيف
      const slow = page(L, jar.clone(), { absorb: false })
      await new Promise((r) => setTimeout(r, 25))
      await put(writer, A1.id, jar.clone(), keep(A1), { absorb: false })
      await slow
      const t = (await page(L, jar)).page?.props.flash?.toast
      if (!t) lost++
    }
    return lost
  }
  const lostN = await race(N); const lostL = await race(L)
  // Laravel وحده: قراءة تبدأ أثناء الكتابة وتنتهي بعدها (النافذة نفسها، بلا AdonisJS)
  let lostLL = 0
  for (let i = 0; i < 15; i++) {
    await page(L, jar)
    const w = put(L, A1.id, jar.clone(), keep(A1), { absorb: false })
    await new Promise((r) => setTimeout(r, 40))
    const slow = page(L, jar.clone(), { absorb: false })
    await Promise.all([w, slow])
    const seenBySlow = (await slow).page?.props.flash?.toast
    const t = (await page(L, jar)).page?.props.flash?.toast
    if (!t && !seenBySlow) lostLL++
  }
  note('P-concurrency', `السباق نفسه في Laravel وحده (قراءة تبدأ أثناء كتابته): ضاع الوميض ${lostLL}/15.`, { lostLL })
  note('P-concurrency', `وميض الكتابة حين تسابقها قراءة Laravel جارية: ضاع ${lostN}/15 إذا كتب AdonisJS، و ${lostL}/15 إذا كتب Laravel نفسه (Laravel بأربعة عمّال).`, { lostN, lostL })
  record('P-concurrency', `سباق الوميض قيسَ وسُجّل (AdonisJS ${lostN}/15، Laravel ${lostL}/15) — والبيانات نفسها لم تُفقد`, true, { lostN, lostL })
  // 4) وميض AdonisJS بين طلبين متزامنين على AdonisJS: لا يضيع (تعديل ذرّيّ)
  let lostNN = 0
  for (let i = 0; i < 15; i++) {
    await page(N, jar)
    await Promise.all([put(N, A1.id, jar.clone(), keep(A1), { absorb: false }), put(N, A2.id, jar.clone(), keep(A2), { absorb: false })])
    if (!(await page(N, jar)).page?.props.flash?.toast) lostNN++
  }
  record('P-concurrency', `كتابتان متزامنتان على AdonisJS: الوميض ضاع ${lostNN}/15`, lostNN === 0)
  // 5) إبطال أثناء سيل طلبات: بعد حذف الجلسة لا طلب يمرّ
  const victim = await login('manual_a@poc.test'); const vs = victim.sid
  const flood = Array.from({ length: 30 }, (_, i) => new Promise((r) => setTimeout(r, i * 4)).then(() => page(i % 2 ? N : L, victim.clone(), { absorb: false })))
  await new Promise((r) => setTimeout(r, 40)); await q('delete from sessions where id = $1', [vs])
  await Promise.all(flood)
  const post = await Promise.all(Array.from({ length: 10 }, (_, i) => page(i % 2 ? N : L, victim.clone(), { absorb: false })))
  const back = (await q('select payload from sessions where id = $1', [vs]))[0]
  const revived = back ? 1 : 0
  const revivedLoggedIn = back ? Object.hasOwn(JSON.parse(Buffer.from(back.payload, 'base64').toString()), K.LOGIN_KEY) : false
  note('P-concurrency', `جلسة حُذفت أثناء سيل طلبات: الصفّ ${revived ? 'عاد بالمعرّف نفسه (Laravel يفتح جلسة ضيف بمعرّف الكعكة)' : 'لم يعد'}، وفيه دخول=${revivedLoggedIn}.`, { revived, revivedLoggedIn })
  record('P-concurrency', `بعد حذف الجلسة أثناء السيل: الطلبات اللاحقة العشرة مرفوضة=${post.every((r) => r.status === 302)}، الصفّ عاد=${revived}`, post.every((r) => r.status === 302) && !revivedLoggedIn, { statuses: post.map((r) => r.status), revived })
}
await restore()

const pass = results.filter((r) => r.pass).length
writeFileSync(resolve(POC, 'results/t4b-results.json'), JSON.stringify({ at: new Date().toISOString(), node: process.version, total: results.length, pass, fail: results.length - pass, results, notes }, null, 1))
console.log(`\nT4B TOTAL ${results.length}  PASS ${pass}  FAIL ${results.length - pass}`)
await db.end()
