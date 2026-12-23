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
  return { status: res.status, location: loc ? new URL(loc, base).pathname + new URL(loc, base).search : null, page, text, t4: res.headers.get('x-t4-auth'), setCookie: res.headers.getSetCookie?.() ?? [] }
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
// حلقة تكرار لمقطع V (رسائل التحقّق بالإنجليزيّة) لتحرّي الفشل المتقطّع
const ITER = Number(process.argv[3] ?? 30)
const B = ORIGINAL.find((b) => Number(b.business_id) === 2)
let bad = 0
for (let k = 0; k < ITER; k++) {
  const j = await login('admin_b@poc.test')
  await call(L, '/admin/branches', j, { inertia: false }); await page(L, j); await call(N, '/admin/branches?from=node', j, { inertia: false }); await call(N, '/admin/branches?xhr=1', j)
  await q("update users set locale = 'en' where email = 'admin_b@poc.test'")
  for (const data of [{ name: '' }, { name: 'x'.repeat(256) }, { name: B.name, phone: '1'.repeat(51) }, { name: B.name, address: 'x'.repeat(256) }]) {
    const pr = await put(L, B.id, j, data); const pg1 = await page(L, j); const el = pg1.page?.props?.errors
    await put(N, B.id, j, data); const en = (await page(N, j)).page?.props?.errors
    if (!el || Object.keys(el).length === 0 || JSON.stringify(el) !== JSON.stringify(en)) { bad++; console.log('FAIL iter', k, Object.keys(data), 'putStatus', pr.status, pr.location, 'pageStatus', pg1.status, 'el', JSON.stringify(el), 'en', JSON.stringify(en), 'sess', JSON.stringify(Object.keys((await payloadOf(j.sid)) ?? {}))) }
  }
  await q("update users set locale = null where email = 'admin_b@poc.test'")
}
console.log('done bad=', bad, 'of', ITER * 4)
await db.end()
