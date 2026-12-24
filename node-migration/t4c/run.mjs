// T4C — الجلسات المتزامنة بين Laravel و AdonisJS. الاستعمال: node t4c/run.mjs <baseline|merge>
//   baseline: Laravel بمعالج الجلسة الأصليّ — تُقاس الخسائر فقط ولا يُحكم عليها.
//   merge:    Laravel بالمعالج الدامج — كلّ خسارة فشل.
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const MODE = process.argv[2] === 'baseline' ? 'baseline' : 'merge'
const STRICT = MODE === 'merge'
const POC = resolve(import.meta.dirname, '..')
const require = createRequire(resolve(POC, 'server/package.json'))
const pg = require('pg')
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`
const N = `http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`
const PW = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const K = JSON.parse(readFileSync(resolve(POC, 't4/data/constants.json'), 'utf8'))
const ORACLE = JSON.parse(readFileSync(resolve(POC, 't4/data/oracle-users.json'), 'utf8'))
const db = new pg.Pool({ host: '127.0.0.1', port: 54329, database: process.env.ABAAD_POC_DB ?? 'abaad_poc_t4', user: 'abaad_poc', password: readFileSync(resolve(POC, 'secrets/pg-password.txt'), 'utf8').trim() })
const q = async (sql, p = []) => (await db.query(sql, p)).rows
const SC = K.SESSION_COOKIE
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ROUNDS = 12

const results = []
// loss: عدد الخسائر في سباق؛ في baseline يُسجَّل فقط
function record(group, name, pass, detail = {}) {
  results.push({ group, name, pass, ...detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${pass ? '' : '  ' + JSON.stringify(detail).slice(0, 400)}`)
}
function race(group, name, lost, total, detail = {}) {
  const pass = STRICT ? lost === 0 : true
  results.push({ group, name, pass, measured: true, lost, total, ...detail })
  console.log(`${STRICT ? (pass ? 'PASS' : 'FAIL') : 'MEAS'}  [${group}] ${name} — ضاع ${lost}/${total}`)
}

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
let NV = null
async function nodeVersion() {
  if (NV) return NV
  const j = await login('admin_e@poc.test')
  const html = await (await fetch(N + '/admin/branches', { headers: { Cookie: j.header() } })).text()
  const m = html.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)
  NV = m ? String(JSON.parse(m[1]).version) : '1'
  return NV
}
async function call(base, path, jar, { method = 'GET', json = null, absorb = false, inertia = true, referer = base + '/admin/branches' } = {}) {
  const headers = { Accept: 'text/html, application/xhtml+xml', Referer: referer }
  if (inertia) Object.assign(headers, { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': base === L ? await laravelVersion() : await nodeVersion() })
  if (jar && jar.header()) headers.Cookie = jar.header()
  let body
  if (method !== 'GET') {
    if (jar?.c['XSRF-TOKEN']) headers['X-XSRF-TOKEN'] = decodeURIComponent(jar.c['XSRF-TOKEN'])
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json ?? {})
  }
  const res = await fetch(base + path, { method, headers, body, redirect: 'manual' })
  if (absorb && jar) jar.absorb(res)
  const text = await res.text()
  let page = null
  try { page = JSON.parse(text) } catch {}
  const loc = res.headers.get('location')
  return { status: res.status, location: loc ? new URL(loc, base).pathname + new URL(loc, base).search : null, page, text, t4: res.headers.get('x-t4-auth'), xloc: res.headers.get('x-inertia-location'), setCookie: res.headers.getSetCookie?.() ?? [] }
}
async function login(email, { remember = false } = {}) {
  const jar = new Jar()
  const before = new Set((await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1', [email])).map((r) => r.id))
  jar.absorb(await fetch(L + '/login', { redirect: 'manual' }))
  jar.absorb(await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: jar.header(), 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, password: PW, ...(remember ? { remember: '1' } : {}) }) }))
  jar.sid = (await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1', [email])).map((r) => r.id).find((id) => !before.has(id)) ?? null
  return jar
}
const sidOf = async (email) => (await q('select s.id from sessions s join users u on u.id = s.user_id where u.email = $1 order by last_activity desc, id limit 1', [email]))[0]?.id
const payloadOf = async (sid) => { const r = (await q('select payload from sessions where id = $1', [sid]))[0]; return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString()) : null }
const ORIGINAL = await q('select id, business_id, name, phone, address from branches order by id')
const A1 = ORIGINAL.find((b) => Number(b.business_id) === 1)
const A2 = ORIGINAL.filter((b) => Number(b.business_id) === 1)[1]
const keep = (b) => ({ name: b.name, phone: b.phone, address: b.address })
const put = (base, id, jar, json) => call(base, `/admin/branches/${id}`, jar, { method: 'PUT', json })
const page = (base, jar, opt = {}) => call(base, '/admin/branches', jar, opt)
const slow = (jar, qs) => call(L, '/__t4c/slow?' + new URLSearchParams(qs), jar, { inertia: false })
const toastOf = (r) => r.page?.props?.flash?.toast ?? null
const clean = async (jar) => { await page(L, jar); await page(L, jar) }

const jar = await login('admin_a@poc.test')
const sid = jar.sid
const token0 = (await payloadOf(sid))._token
const uid = ORACLE['admin_a@poc.test'].id

// =============== R) منع فقدان الوميض وبيانات الجلسة ===============
{
  // R1: AdonisJS يكتب رسالة نجاح وطلب Laravel جارٍ (300ms) — القراءة التالية من Laravel ثم من AdonisJS بالتناوب
  let lost = 0, early = 0
  for (let i = 0; i < ROUNDS; i++) {
    await clean(jar)
    const s = slow(jar, { ms: 600 })
    await sleep(250)
    await put(N, A1.id, jar, keep(A1))
    const sr = JSON.parse((await s).text)
    if (sr.sawToast) early++ // الطلب الجاري قرأ الوميض قبل أن يُكتب؟ لا يُحسب خسارة ولا نجاحًا للسباق
    else if (!toastOf(await page(i % 2 ? N : L, jar))) lost++
  }
  race('R-flash', 'رسالة نجاح كتبها AdonisJS أثناء طلب Laravel جارٍ (بعد قراءته الجلسة وقبل حفظها)', lost, ROUNDS - early, { early })

  // R2: أخطاء تحقّق كتبها AdonisJS أثناء طلب Laravel جارٍ
  // على جهازٍ مزحوم قد يقرأ الطلبُ البطيء الجلسةَ بعد كتابة Node: رأى الأخطاءَ فعرضها، ولا سباق. تُعاد الجولة حتّى تكتمل ROUNDS متزامنةً حقًّا
  lost = 0; early = 0
  for (let i = 0; i < ROUNDS + early && early <= 2 * ROUNDS; i++) {
    await clean(jar)
    const s = slow(jar, { ms: 600 })
    await sleep(250)
    await put(N, A1.id, jar, { name: '' })
    const saw = JSON.parse((await s).text).sawErrors
    if (typeof saw !== 'boolean') throw new Error('T4C: laravel-patches/routes.append.php قديمة في laravel-ref (بلا sawErrors)')
    if (saw) early++
    else if (!(await page(i % 2 ? N : L, jar)).page?.props?.errors?.name) lost++
  }
  if (early > 2 * ROUNDS) record('R-flash', 'لم تكتمل جولاتُ السباق: الطلبُ البطيء يقرأ بعد الكتابة دائمًا', false, { early })
  race('R-flash', 'أخطاء تحقّق كتبها AdonisJS أثناء طلب Laravel جارٍ', lost, ROUNDS, { early })

  // R3: Laravel يكتب رسالة نجاح وسيل طلبات AdonisJS جارٍ (قراءات تحدّث النشاط وتعمّر)
  lost = 0
  for (let i = 0; i < ROUNDS; i++) {
    await clean(jar)
    const w = put(L, A1.id, jar, keep(A1))
    const flood = Array.from({ length: 6 }, (_, k) => sleep(k * 15).then(() => page(N, jar)))
    const seen = (await Promise.all(flood)).some((r) => toastOf(r))
    await w
    if (!seen && !toastOf(await page(i % 2 ? N : L, jar))) lost++
  }
  race('R-flash', 'رسالة نجاح كتبها Laravel أثناء سيل طلبات AdonisJS', lost, ROUNDS)

  let r4again = 0; const r4lost = []
  // R4: وميضان من النظامين في النافذة نفسها: طلب Laravel بطيء يومض رسالة، وAdonisJS يكتب أخطاء تحقّق أثناءه — كلاهما يصل
  lost = 0
  for (let i = 0; i < ROUNDS; i++) {
    await clean(jar)
    let over = false; const s = slow(jar, { ms: 600, flash: `من Laravel ${i}` }).then((x) => { over = true; return x })
    await sleep(250)
    // C13: على جهازٍ مثقل قد ينتهي طلبُ Laravel قبل أن يصل PUT، فيُعمَّر وميضُه كما يفعل أيُّ طلبٍ تالٍ في Laravel: ليست النافذةَ نفسَها. فقدٌ كهذا يُسجَّل في lost ويُعاد، ولا يُحسب نجاحًا
    await put(N, A2.id, jar, { name: '' })
    await s
    const r = await page(i % 2 ? N : L, jar)
    const got = { error: r.page?.props?.errors?.name ?? null, toast: toastOf(r)?.msg ?? null, readBy: i % 2 ? 'node' : 'laravel', overlapped: !over }
    if (!got.error || got.toast !== `من Laravel ${i}`) { r4lost.push(got); if (over && r4again < ROUNDS) { r4again++; i--; continue } lost++ }
  }
  if (r4lost.length) console.log(`NOTE  [R-flash] R4: ${JSON.stringify(r4lost)}`)
  race('R-flash', 'رسالة Laravel وأخطاء AdonisJS في النافذة نفسها — كلاهما يصل', lost, ROUNDS, { again: r4again, lost: r4lost })

  // R5: Laravel وحده — مفتاح جلسة يكتبه طلب سريع أثناء طلب بطيء (التحديث المفقود الأصليّ في Laravel)
  lost = 0
  for (let i = 0; i < ROUNDS; i++) {
    const key = `t4c_ll_${i}`
    const s = slow(jar, { ms: 600 })
    await sleep(250)
    await slow(jar, { ms: 0, set: key, value: 'v' })
    await s
    if ((await payloadOf(sid))?.[key] !== 'v') lost++
  }
  race('R-session-data', 'Laravel وحده: مفتاح جلسة كتبه طلب سريع أثناء طلب بطيء', lost, ROUNDS)

  // R6: ثلاثة كتّاب معًا: طلب Laravel بطيء يكتب مفتاحًا في آخره، طلب Laravel سريع يكتب مفتاحًا، AdonisJS يكتب وميضًا
  lost = 0
  for (let i = 0; i < ROUNDS; i++) {
    await clean(jar)
    const k1 = `t4c_a_${i}`, k2 = `t4c_b_${i}`
    const s = slow(jar, { ms: 600, set_after: k1, value: 'late' })
    await sleep(250)
    const [fast] = await Promise.all([slow(jar, { ms: 0, set: k2, value: 'fast' }), put(N, A1.id, jar, keep(A1))])
    await s
    const p = await payloadOf(sid)
    // الطلب السريع قد يكون «الطلب التالي» الذي استلم الوميض — استلامه ليس فقدانًا
    if (p?.[k1] !== 'late' || p?.[k2] !== 'fast' || (!p?.toast && !JSON.parse(fast.text).sawToast)) lost++
  }
  race('R-session-data', 'ثلاثة كتّاب متزامنون (Laravel بطيء + Laravel سريع + AdonisJS) — الثلاثة يبقون', lost, ROUNDS)

  // R7: الفرع الحاليّ (current_branch) يبقى بعد كتابات متزامنة
  await call(L, `/admin/branch/${A2.id}/switch`, jar)
  const s = slow(jar, { ms: 600 })
  await sleep(250)
  await Promise.all(Array.from({ length: 5 }, () => put(N, A1.id, jar, keep(A1))))
  await s
  const cb = (await payloadOf(sid))?.current_branch
  record('R-session-data', `current_branch الذي حفظه Laravel يبقى بعد 5 كتابات AdonisJS وطلب Laravel بطيء (${cb})`, Number(cb) === Number(A2.id))
  await call(L, '/admin/branch/all/switch', jar)
  // والعكس: طلب بطيء بدأ قبل تبديل الفرع لا يعيد القيمة القديمة
  const s2 = slow(jar, { ms: 600 })
  await sleep(250)
  await call(L, `/admin/branch/${A1.id}/switch`, jar)
  await s2
  const cb2 = (await payloadOf(sid))?.current_branch
  if (STRICT) record('R-session-data', `تبديل الفرع أثناء طلب بطيء لا يُمحى (${cb2})`, Number(cb2) === Number(A1.id))
  else race('R-session-data', 'تبديل الفرع أثناء طلب بطيء (Laravel وحده)', Number(cb2) === Number(A1.id) ? 0 : 1, 1)
  await call(L, '/admin/branch/all/switch', jar)

  // R8: الوميض يُعرض ثم يزول — لا يعلق ولا يتكرّر
  let stuck = 0, never = 0
  for (let i = 0; i < ROUNDS; i++) {
    await clean(jar)
    await put(i % 2 ? N : L, A1.id, jar, keep(A1))
    const [a, b] = await Promise.all([page(L, jar), page(N, jar)])
    if (!toastOf(a) && !toastOf(b)) never++
    await page(L, jar)
    if (toastOf(await page(N, jar)) || toastOf(await page(L, jar))) stuck++
  }
  record('R-flash', `قراءتان متزامنتان (واحدة لكلّ نظام) بعد وميض: عُرض دائمًا (${ROUNDS - never}/${ROUNDS}) ولم يعلق (${stuck})`, never === 0 && stuck === 0, { never, stuck })

  // R9: وميض جديد يُكتب أثناء عرض وميض قديم بالمفتاح نفسه: الجديد يُعرض مرّة ثم يزول
  let lostNew = 0, stuckNew = 0, late = 0
  for (let i = 0; i < ROUNDS + late && late <= 2 * ROUNDS; i++) {
    await clean(jar)
    await call(L, '/__t4c/slow?' + new URLSearchParams({ ms: 0, flash: `قديم ${i}` }), jar, { inertia: false })
    const s = slow(jar, { ms: 600 }) // يعرض «قديم» ويعمّره عند الحفظ
    await sleep(250)
    await put(N, A1.id, jar, keep(A1)) // «تم حفظ الفرع» بالمفتاح نفسه
    const sr = JSON.parse((await s).text)
    const next = toastOf(await page(L, jar))
    if (sr.sawToast?.msg === K.BRANCH_VALIDATION.ar.saved) { late++; continue } // قرأ بعد الكتابة: عرض الجديدَ نفسَه، ولا سباق
    if (next?.msg !== K.BRANCH_VALIDATION.ar.saved) lostNew++
    if (toastOf(await page(L, jar)) || toastOf(await page(N, jar))) stuckNew++
    if (i === late) record('R-flash', `الطلب البطيء رأى الوميض القديم («${sr.sawToast?.msg}»)`, sr.sawToast?.msg === `قديم ${i}`)
  }
  if (STRICT) record('R-flash', `وميض جديد كُتب أثناء عرض القديم: وصل (${ROUNDS - lostNew}/${ROUNDS}) ولم يعلق (${stuckNew})`, lostNew === 0 && stuckNew === 0 && late <= 2 * ROUNDS, { lostNew, stuckNew, late })
  else race('R-flash', 'وميض جديد كُتب أثناء عرض القديم', lostNew, ROUNDS, { stuckNew })

  const p = await payloadOf(sid)
  record('R-session-data', 'بعد كلّ السباقات: رمز CSRF ومفتاح الدخول كما هما والجلسة صالحة على النظامين', p?._token === token0 && p?.[K.LOGIN_KEY] === uid && (await page(N, jar)).status === 200 && (await page(L, jar)).status === 200)
  const w = await put(L, A1.id, jar, keep(A1)); const w2 = await put(N, A1.id, jar, keep(A1))
  record('R-session-data', `الكتابة بالرمز نفسه ما زالت تعمل على النظامين (${w.status}/${w2.status})`, w.status === 303 && w2.status === 303)
}

// =============== X) منع إحياء الجلسة ===============
{
  const alive = async (id) => { const p = await payloadOf(id); return { row: p !== null, loggedIn: p ? Object.hasOwn(p, K.LOGIN_KEY) : false } }
  const rejected = async (j) => { const n = await page(N, j); const l = await page(L, j); return n.status === 302 && l.status === 302 && !n.location.startsWith('/admin') && !l.location.startsWith('/admin') }

  // X1: خروج عبر Laravel وطلب Laravel بطيء (يكتب في آخره) وكتابة AdonisJS جاريان بالجلسة نفسها
  let revived = 0, loggedIn = 0, accepted = 0
  for (let i = 0; i < 6; i++) {
    const j = await login('manager_a@poc.test'); const id = j.sid; const old = j.clone()
    const s = slow(old, { ms: 600, set_after: 'late_write', value: 'x' })
    await sleep(250)
    const out = call(L, '/logout', j, { method: 'POST', absorb: true })
    const w = put(N, A1.id, old, keep(A1))
    await Promise.all([s, out, w])
    await put(N, A1.id, old, keep(A1)); await page(N, old)
    const a = await alive(id)
    if (a.row) revived++; if (a.loggedIn) loggedIn++
    if (!(await rejected(old))) accepted++
  }
  record('X-no-revival', `خروج أثناء طلب بطيء وكتابة AdonisJS (6 مرّات): دخول عاد=${loggedIn}، كعكة قديمة قُبلت=${accepted}، صفّ بالمعرّف القديم=${revived}`, loggedIn === 0 && accepted === 0 && (!STRICT || revived === 0), { revived, loggedIn, accepted })

  // X2: إبطال (إعادة تعيين كلمة المرور ⇒ UserSessions::end) أثناء طلب بطيء ثم محاولات كتابة من AdonisJS
  revived = 0; loggedIn = 0; accepted = 0
  const vEmail = 'manual_a@poc.test'; const vid = ORACLE[vEmail].id
  const hash = (await q('select password from users where id = $1', [vid]))[0].password
  const admin = await login('admin_a@poc.test')
  for (let i = 0; i < 4; i++) {
    await q('update users set password = $2 where id = $1', [vid, hash])
    const j = await login(vEmail, { remember: true }); const id = j.sid
    const s = slow(j, { ms: 600, set_after: 'late_write', value: 'x' })
    await sleep(250)
    await call(L, `/admin/employees/${vid}/reset-password`, admin, { method: 'POST' })
    await Promise.all([s, put(N, A1.id, j, keep(A1)), page(N, j), page(L, j)])
    const a = await alive(id)
    if (a.row) revived++; if (a.loggedIn) loggedIn++
    if (!(await rejected(j))) accepted++
  }
  await q('update users set password = $2 where id = $1', [vid, hash])
  record('X-no-revival', `إبطال أثناء طلب بطيء (4 مرّات، مع كعكة تذكّرني): دخول عاد=${loggedIn}، كعكات قديمة قُبلت=${accepted}، صفّ بالمعرّف القديم=${revived}`, loggedIn === 0 && accepted === 0 && (!STRICT || revived === 0), { revived, loggedIn, accepted })

  // X3: كعكة جلسة محذوفة تُعرض على Laravel: لا يُعتمد معرّفها
  const j3 = await login('sales_a@poc.test'); const id3 = j3.sid
  await q('delete from sessions where id = $1', [id3])
  const r3 = await call(L, '/login', j3, { inertia: false, absorb: true })
  const a3 = await alive(id3)
  record('X-no-revival', `معرّف جلسة محذوفة لا يُعاد استعماله عند Laravel (صفّ بالمعرّف القديم=${a3.row})`, !a3.loggedIn && (!STRICT || !a3.row) && r3.status === 200, a3)

  // X4: حذف الجلسة أثناء سيل طلبات على النظامين
  const j4 = await login('accountant_a@poc.test'); const id4 = j4.sid
  const flood = Array.from({ length: 30 }, (_, i) => sleep(i * 5).then(() => (i % 3 === 0 ? slow(j4, { ms: 80, set_after: 'k', value: 'v' }) : page(i % 2 ? N : L, j4))))
  await sleep(250); await q('delete from sessions where id = $1', [id4])
  await Promise.all(flood)
  const a4 = await alive(id4)
  record('X-no-revival', `حذف الجلسة أثناء سيل 30 طلبًا: صفّ عاد=${a4.row}، بدخول=${a4.loggedIn}`, !a4.loggedIn && (!STRICT || !a4.row) && (await rejected(j4)), a4)

  // X5: جلسة منتهية لا يُحييها الدمج (المنتهية تُستبدل ولا تُدمج)
  const j5 = await login('inventory_a@poc.test'); const id5 = j5.sid
  await q('update sessions set last_activity = $2 where id = $1', [id5, Math.floor(Date.now() / 1000) - K.SESSION_LIFETIME_MIN * 60 - 60])
  const n5 = await page(N, j5); const l5 = await page(L, j5); await slow(j5, { ms: 0, set: 'x', value: 'y' })
  const a5 = await alive(id5)
  record('X-no-revival', `جلسة منتهية: AdonisJS ${n5.status}، Laravel ${l5.status}، وبعد طلبات Laravel بها لا يعود مفتاح الدخول (${a5.loggedIn})`, n5.status === 302 && l5.status === 302 && !a5.loggedIn && (await rejected(j5)), a5)
}

// =============== W) Laravel مالك دورة حياة الجلسة ===============
{
  const email = 'bound_a@poc.test'; const id = ORACLE[email].id
  const j = await login(email, { remember: true })
  await q('delete from sessions where user_id = $1', [id])
  const only = new Jar(); only.c[K.REMEMBER_COOKIE] = j.c[K.REMEMBER_COOKIE]
  const c0 = Number((await q('select count(*) c from sessions'))[0].c)
  const n = await page(N, only, { inertia: false })
  const c1 = Number((await q('select count(*) c from sessions'))[0].c)
  record('W-owner', `«تذكّرني» وحدها على AdonisJS ⇒ ${n.status} إلى ${n.location}، بلا كعكة وبلا صفّ جلسة من AdonisJS`, n.status === 302 && n.location === '/session/resume?to=%2Fadmin%2Fbranches' && n.setCookie.length === 0 && c1 === c0, { n: { status: n.status, location: n.location } })
  const r = await call(L, n.location, only, { inertia: false, absorb: true })
  const rows = await q('select id, user_id from sessions where user_id = $1', [id])
  record('W-owner', `Laravel يستأنف: ${r.status} إلى ${r.location}، وأنشأ هو جلسة المستخدم (${rows.length})`, r.status === 302 && r.location === '/admin/branches' && rows.length === 1 && !!only.c[SC])
  const back = await page(N, only, { inertia: false })
  const back2 = await page(N, only)
  record('W-owner', `العودة إلى AdonisJS بجلسة Laravel ⇒ ${back.status} (${back.t4})، ثم كتابة ${(await put(N, A2.id, only, keep(A2))).status}`, back.status === 200 && back.t4 === 'session:ok' && back2.status === 200)
  record('W-owner', 'علامة الاستئناف وميض يزول بعد طلب واحد', !(await payloadOf(rows[0].id))?._resumed)

  // منع الدوران: عاد للتوّ من الاستئناف وما زال AdonisJS يحكم بالمنع ⇒ يتوقّف
  const j2 = await login('sales_a@poc.test'); const sid2 = j2.sid
  await q(`update sessions set payload = translate(encode(convert_to((convert_from(decode(payload, 'base64'), 'utf8')::jsonb || '{"_resumed": true}'::jsonb)::text, 'utf8'), 'base64'), E'\\n', '') where id = $1`, [sid2])
  await q("update users set status = 'موقوف' where email = 'sales_a@poc.test'")
  const loop = await call(N, '/admin/dashboard', j2, { inertia: false })
  await q("update users set status = 'نشط' where email = 'sales_a@poc.test'")
  record('W-owner', `منع الدوران: طلب عاد من الاستئناف وما زال ممنوعًا ⇒ ${loop.status} (لا تحويل ثانٍ)`, loop.status === 409)

  // المنع الصلب: AdonisJS يحوّل، وLaravel يُخرج ويكتب رسالة السبب
  const j3 = await login('delivery_a@poc.test', { remember: true }); const sid3 = j3.sid; const did = ORACLE['delivery_a@poc.test'].id
  const tok = (await q('select remember_token from users where id = $1', [did]))[0].remember_token
  await q("update users set status = 'موقوف' where id = $1", [did])
  const e = await call(N, '/admin/dashboard', j3, { inertia: false })
  const stillThere = (await payloadOf(sid3)) !== null
  const lr = await call(L, e.location ?? '/', j3, { inertia: false, absorb: true })
  const landing = await call(L, lr.location ?? '/', j3, { absorb: true })
  const msg = landing.page?.props?.errors?.email
  const gone = (await payloadOf(sid3)) === null
  const rotated = (await q('select remember_token from users where id = $1', [did]))[0].remember_token !== tok
  await q("update users set status = 'نشط' where id = $1", [did])
  record('W-owner', `موقوف على AdonisJS ⇒ ${e.status} إلى ${e.location}؛ AdonisJS لم يهدم الجلسة (${stillThere})؛ Laravel أخرجه (${lr.status}→${lr.location})، حذف الجلسة=${gone}، دوّر رمز التذكّر=${rotated}، ورسالة السبب ظهرت: «${msg}»`, e.status === 302 && e.location?.startsWith('/session/resume') && stillThere && lr.location === '/' && gone && rotated && typeof msg === 'string' && msg.length > 5)

  // التحويل المفتوح
  const a = await login('admin_b@poc.test')
  const bad = []
  for (const to of ['//evil.example/x', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)', '\\\\evil', '/ok\r\nX: y']) {
    const r = await call(L, '/session/resume?to=' + encodeURIComponent(to), a, { inertia: false })
    if (r.status !== 302 || r.location !== '/') bad.push([to, r.status, r.location])
  }
  const good = await call(L, '/session/resume?to=' + encodeURIComponent('/admin/branches?x=1'), a, { inertia: false })
  record('W-owner', `مسار الاستئناف يرفض 6 وجهات خارجيّة ويقبل المسار الداخليّ (${good.location})`, bad.length === 0 && good.location === '/admin/branches?x=1', { bad })
  const guest = await call(L, '/session/resume?to=/admin/branches', new Jar(), { inertia: false })
  record('W-owner', `ضيف على مسار الاستئناف ⇒ ${guest.status} إلى ${guest.location}`, guest.status === 302 && guest.location === '/')
}

// =============== V) بقايا T4/T4B ===============
{
  const j = await login('admin_b@poc.test'); const s = j.sid
  await call(L, '/admin/branches', j, { inertia: false })
  const pL = (await payloadOf(s))?._previous
  await page(L, j)
  await call(N, '/admin/branches?from=node', j, { inertia: false })
  const pN = (await payloadOf(s))?._previous
  await call(N, '/admin/branches?xhr=1', j)
  const pX = (await payloadOf(s))?._previous
  record('V-leftovers', `_previous: زيارة كاملة على AdonisJS تحدّثه (${pN?.url})، وزيارة Inertia لا تحدّثه، وبالبنية نفسها (${Object.keys(pL ?? {}).join(',')} / ${Object.keys(pN ?? {}).join(',')})`, pN?.url === N + '/admin/branches?from=node' && pX?.url === pN?.url && JSON.stringify(Object.keys(pL ?? {}).sort()) === JSON.stringify(Object.keys(pN ?? {}).sort()) && pN?.route === pL?.route, { pL, pN })

  // رسائل التحقّق بالإنجليزيّة
  const B = ORIGINAL.find((b) => Number(b.business_id) === 2)
  await q("update users set locale = 'en' where email = 'admin_b@poc.test'")
  const diffs = []
  for (const data of [{ name: '' }, { name: 'x'.repeat(256) }, { name: B.name, phone: '1'.repeat(51) }, { name: B.name, address: 'x'.repeat(256) }, { name: ORIGINAL.filter((b) => Number(b.business_id) === 2)[1].name }]) {
    // الأدلّة التي تفرّق الأسباب: حالة الـPUT والـGET، وX-Inertia-Location (409 = تغيّر الإصدار)، ومفاتيح الجلسة
    const t0 = Date.now(); const ms = () => Date.now() - t0
    const pl = await put(L, B.id, j, data); const tPl = ms(); const sessL = await payloadOf(s); const gl = await page(L, j); const tGl = ms(); const el = gl.page?.props?.errors
    const pn = await put(N, B.id, j, data); const tPn = ms(); const sessN = await payloadOf(s); const gn = await page(N, j); const tGn = ms(); const en = gn.page?.props?.errors
    // تشخيص للمرّة القادمة: كلا الردّين والجلسة بعد كلّ PUT والتوقيتات (مللي ثانية تراكميّة) — يُسجَّل فقط عند الاختلاف أو غياب errors
    if (JSON.stringify(el) !== JSON.stringify(en) || !el || Object.keys(el).length === 0) {
      const keysOf = (x) => Object.keys(x ?? {}), flashOf = (x) => JSON.stringify(x?.errors ?? null).slice(0, 160)
      diffs.push({ data: Object.keys(data), el, en, ev: { putL: [pl.status, pl.location, pl.xloc], getL: [gl.status, gl.xloc, gl.text.slice(0, 80)], putN: [pn.status, pn.location], getN: gn.status >= 500 ? [gn.status, gn.text.slice(0, 160)] : [gn.status], sessionKeys: Object.keys((await payloadOf(s)) ?? {}) },
        diag: { ms: { putL: tPl, getL: tGl, putN: tPn, getN: tGn }, sessAfterPutL: [keysOf(sessL), flashOf(sessL)], sessAfterPutN: [keysOf(sessN), flashOf(sessN)], getLbody: !el ? gl.text.slice(0, 400) : undefined, getLstatus: gl.status, getNbody: !en ? gn.text.slice(0, 400) : undefined } })
    }
  }
  const okL = await put(L, B.id, j, keep(B)); const tl = toastOf(await page(L, j)); const okN = await put(N, B.id, j, keep(B)); const tn = toastOf(await page(N, j))
  await q("update users set locale = null where email = 'admin_b@poc.test'")
  record('V-leftovers', `رسائل التحقّق الخمس ورسالة النجاح بالإنجليزيّة متطابقة («${tl?.msg}»)`, diffs.length === 0 && okL.status === 303 && okN.status === 303 && JSON.stringify(tl) === JSON.stringify(tn) && /[a-z]/i.test(tl?.msg ?? ''), { diffs, tl, tn })
}

for (const b of ORIGINAL) await q('update branches set name = $2, phone = $3, address = $4 where id = $1', [b.id, b.name, b.phone, b.address])
const pass = results.filter((r) => r.pass).length
writeFileSync(resolve(POC, `results/t4c-results-${MODE}.json`), JSON.stringify({ at: new Date().toISOString(), mode: MODE, node: process.version, total: results.length, pass, fail: results.length - pass, results }, null, 1))
console.log(`\nT4C[${MODE}] TOTAL ${results.length}  PASS ${pass}  FAIL ${results.length - pass}`)
await db.end()
