// إثبات مستقلّ على Laravel وحده (لا طلب واحد إلى AdonisJS): هل تعود جلسة أُبطلت أثناء طلب جارٍ؟
// الخطوات: دخول ← طلب بطيء جارٍ ← إبطال حقيقيّ (إعادة تعيين كلمة المرور من المالك) ← طلب عاديّ بالكعكة القديمة ← ينتهي البطيء ← هل تُقبل الكعكة القديمة؟
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'); const require = createRequire(resolve(POC, 'server/package.json')); const pg = require('pg')
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`; const PW = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const K = JSON.parse(readFileSync(resolve(POC, 't4/data/constants.json'), 'utf8')); const O = JSON.parse(readFileSync(resolve(POC, 't4/data/oracle-users.json'), 'utf8'))
const db = new pg.Pool({ host: '127.0.0.1', port: 54329, database: process.env.ABAAD_POC_DB ?? 'abaad_poc_t4', user: 'abaad_poc', password: readFileSync(resolve(POC, 'secrets/pg-password.txt'), 'utf8').trim() })
const q = async (s, p = []) => (await db.query(s, p)).rows; const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const html = await (await fetch(L + '/login')).text(); const ver = JSON.parse(html.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
async function login(email) { const c = {}; const ab = (r) => { for (const l of r.headers.getSetCookie()) { const [p] = l.split(';'); const i = p.indexOf('='); c[p.slice(0, i).trim()] = p.slice(i + 1) } }; const ck = () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; ')
  const before = new Set((await q('select s.id from sessions s join users u on u.id=s.user_id where u.email=$1', [email])).map((r) => r.id))
  ab(await fetch(L + '/login', { redirect: 'manual' })); ab(await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: ck(), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, password: PW }) }))
  const sid = (await q('select s.id from sessions s join users u on u.id=s.user_id where u.email=$1', [email])).map((r) => r.id).find((i) => !before.has(i))
  return { ck, c, sid } }
const get = (path, j, inertia = true) => fetch(L + path, { redirect: 'manual', headers: { Cookie: j.ck(), ...(inertia ? { 'X-Inertia': 'true', 'X-Inertia-Version': ver, 'X-Requested-With': 'XMLHttpRequest' } : {}) } })
const email = 'manual_a@poc.test'; const vid = O[email].id; const hash = (await q('select password from users where id=$1', [vid]))[0].password
const admin = await login('admin_a@poc.test'); let revived = 0; const T = Number(process.argv[2] ?? 5)
for (let i = 0; i < T; i++) {
  await q('update users set password=$2 where id=$1', [vid, hash])
  const v = await login(email)
  const slow = get('/__t4c/slow?ms=900', v, false)                       // طلب جارٍ (صفحة ثقيلة أو استطلاع)
  await sleep(250)
  const reset = await fetch(L + `/admin/employees/${vid}/reset-password`, { method: 'POST', redirect: 'manual', headers: { Cookie: admin.ck(), 'X-XSRF-TOKEN': decodeURIComponent(admin.c['XSRF-TOKEN']), 'X-Inertia': 'true', 'Content-Type': 'application/json' }, body: '{}' })
  const rowsAfterReset = (await q('select count(*)::int c from sessions where user_id=$1', [vid]))[0].c
  const poke = await get('/login', v, false)                              // أيّ طلب بالكعكة القديمة قبل أن ينتهي البطيء
  await slow
  const r = await get('/admin/branches', v); const page = r.status === 200 ? await r.json() : null
  const ok = r.status === 200 && page?.props?.auth?.user?.id === vid
  if (ok) revived++
  console.log(`جولة ${i + 1}: إعادة التعيين ${reset.status}، جلسات المستخدم بعدها ${rowsAfterReset}، طلب بالكعكة القديمة ${poke.status} ⇒ /admin/branches بالكعكة القديمة بعد الإبطال: ${r.status}${ok ? ' — دخل باسم ' + page.props.auth.user.name : ''}`)
}
await q('update users set password=$2 where id=$1', [vid, hash]); await q('delete from sessions where user_id=$1', [vid])
console.log(`النتيجة: عادت الجلسة المُبطَلة ${revived}/${T}`); await db.end()
