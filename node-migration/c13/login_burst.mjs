// C13 — أبوابُ الدخول والاستعادة والتسجيل تحت دفعةٍ في لحظةٍ واحدة: لا يمرّ من Node أكثرُ من الحدّ، ومن يعرف كلمتَه لا يُردّ.   node c13/login_burst.mjs
import { q, db, L, N } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const word = readFileSync(resolve(import.meta.dirname, '../secrets/test-user-password.txt'), 'utf8').trim()
const wipe = () => q("delete from cache where key like '%login%' or key like '%signup:%' or key like '%recovery%' or key ~ '[0-9a-f]{40}(:timer)?$'")
async function door(base, path) { const r = await fetch(base + path, { redirect: 'manual' }), c = Object.fromEntries(r.headers.getSetCookie().map((x) => { const [k, ...v] = x.split(';')[0].split('='); return [k, v.join('=')] })); return { Cookie: Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN'] ?? ''), Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Referer: base + path } }
async function burst(base, page, path, body, n) { const doors = []; for (let i = 0; i < n; i++) doors.push(await door(base, page)); return Promise.all(doors.map(async (headers, i) => { const r = await fetch(base + path, { method: 'POST', redirect: 'manual', headers, body: JSON.stringify(typeof body === 'function' ? body(i) : body) }), t = await r.text(); return { status: r.status, many: r.status === 429 || /محاولات كثيرة|Too many|too many/i.test(JSON.stringify((() => { try { return JSON.parse(t) } catch { return t } })())) } })) }
let bad = 0; const ok = (yes, what) => { if (!yes) bad++; console.log(`${yes ? 'PASS' : 'FAIL'}  ${what}`) }
await state.createBaseline()
try {
  const through = (all) => all.filter((r) => !r.many).length, got = {}
  for (const [k, base] of [['Laravel', L], ['Node', N]]) { await wipe(); got[k] = through(await burst(base, '/login', '/login', { email: 'admin_b@poc.test', password: 'wrong' }, 40)) }
  ok(got.Node === 5, `الدخول: 40 كلمةً خاطئةً في لحظة — بلغت الفحصَ في Node ‏${got.Node} (الحدّ 5)، وفي Laravel ‏${got.Laravel}`)
  { await wipe(); const all = await burst(N, '/login', '/login', { email: 'admin_b@poc.test', password: word }, 8); ok(all.every((r) => !r.many && r.status < 400), `ثمانيةُ أجهزةٍ تدخل معًا بكلمةٍ صحيحة: ${all.map((r) => r.status)}`) }
  { await wipe(); const all = await burst(N, '/login', '/login', (i) => ({ email: `nobody${i}@poc.test`, password: 'wrong' }), 20); ok(all.every((r) => !r.many), 'عشرون حسابًا مختلفًا: لا ينتظر أحدٌ حدَّ غيره') }
  { const count = async (base) => { await wipe(); const before = Number((await q('select count(*) n from businesses'))[0].n); const all = await burst(base, '/register', '/register', { email: 'x' }, 20); return [through(all), Number((await q('select count(*) n from businesses'))[0].n) - before, all[0].status] }; const n = await count(N); ok(n[2] === 404 || (n[0] <= 5 && n[1] === 0), `التسجيل: عشرون في لحظة — مرّ ${n[0]} (الحدّ 5)${n[2] === 404 ? '، والبابُ مغلق' : ''}`) }
} finally { await wipe(); await state.restoreBaseline(); await state.dropBaseline() }
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] دفعةٌ على أبواب الدخول — ${bad} ساقط`); await db.end(); process.exit(bad ? 1 : 0)
