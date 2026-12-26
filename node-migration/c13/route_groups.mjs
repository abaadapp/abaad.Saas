// C13 — ‎GET /route-groups/{group}‎: جدولُ المسارات الذي يضمّه المتصفّح حين ينتقل بين الواجهات. كلُّ مجموعةٍ لكلّ فاعل، بصيغتين، وعدّادُه، أمام Laravel الحيّ.
//   node c13/route_groups.mjs [--mutants: كلُّ شرطٍ في shell/route_groups.ts يُنزع؛ في نسخة اختبار وحدها]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { jarOf, L, N, q } from '../auto/lib.mjs'
import { differ, raw } from '../c9/front.mjs'
const POC = resolve(import.meta.dirname, '..'), GROUPS = ['all', 'merchant', 'pos', 'guest', 'abc', 'ALL', 'guest2', 'constructor'], FORMS = [{}, { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }]
const ACTORS = [null, 'admin_a', 'cashier_a', 'super'], reset = () => q("delete from cache where key not like '%live-stamp%' and key not like '%bell%'")
const cookie = async (who) => (who ? { Cookie: Object.entries((await jarOf(who)).c).map(([k, v]) => `${k}=${v}`).join('; ') } : {})
/** جلسةُ دعم: مديرُ المنصّة داخلٌ باسم تاجر. تُكتب في صفّ الجلسة وتُعاد كما كانت */
async function support(work) {
  const jar = await jarOf('admin_b'), [row] = await q('select id, payload from sessions where user_id = $1 order by last_activity desc limit 1', [jar.id]), p = JSON.parse(Buffer.from(row.payload, 'base64').toString('utf8'))
  await q('update sessions set payload = $2 where id = $1', [row.id, Buffer.from(JSON.stringify({ ...p, impersonator_id: 1 })).toString('base64')])
  try { return await work(await cookie('admin_b')) } finally { await q('update sessions set payload = $2 where id = $1', [row.id, row.payload]) }
}
async function run(show = true) {
  let n = 0; const bad = [], seen = {}
  const pair = async (who, path, headers) => {
    const [a, b] = [await raw(L, { path, headers }), await raw(N, { path, headers })]; n++; seen[a.status] = (seen[a.status] ?? 0) + 1
    const left = [a, b].map((r) => r.headers['x-ratelimit-remaining'] !== undefined) // العدّادُ واحدٌ للنظامين: يُقارَن حضورُه، وقيمتُه أدناه
    const same = (() => { try { return differ(a, b) } catch { return [`الردّ ${a.status} «${a.body.toString().slice(0, 90)}» ≠ ${b.status} «${b.body.toString().slice(0, 90)}»`] } })() // ما ليس JSON حيث يقول Laravel إنّه JSON
    const d = [...same, ...(left[0] === left[1] ? [] : [`x-ratelimit-remaining ${left}`])]; if (d.length) bad.push(`${who ?? 'زائر'} ${path} ${headers.Accept ?? ''}: ${d.join(' · ').slice(0, 500)}`)
  }
  await reset()
  for (const who of ACTORS) for (const f of FORMS) for (const g of GROUPS) await pair(who, '/route-groups/' + g, { ...(await cookie(who)), ...f })
  await support(async (c) => { for (const g of GROUPS) await pair('دعم', '/route-groups/' + g, c) })
  // السقف: 60 في الدقيقة لكلّ نظامٍ وحده، ولكلّ مستخدمٍ عدّادُه
  const flood = async (base) => { await reset(); const c = await cookie('admin_a'), out = []; for (let i = 0; i < 62; i++) out.push(await raw(base, { path: '/route-groups/guest', headers: c })); const other = await raw(base, { path: '/route-groups/guest' }); return { first: out.findIndex((r) => r.status === 429), left: out.slice(0, 3).map((r) => r.headers['x-ratelimit-remaining']), other: other.status, last: out.at(-1) } }
  const [a, b] = [await flood(L), await flood(N)]; n++
  for (const r of [a, b]) { const left = Number(r.last.headers['retry-after']); if (!(left > 30 && left <= 60)) bad.push('retry-after ' + left); r.last.headers['retry-after'] = '«≤60»' } // ثوانٍ تنقص بين النظامين
  if (a.first !== b.first || a.first !== 60 || String(a.left) !== String(b.left) || a.other !== b.other) bad.push(`السقف: ${JSON.stringify({ ...a, last: 0 })} ≠ ${JSON.stringify({ ...b, last: 0 })}`)
  const d = (() => { try { return differ(a.last, b.last) } catch (e) { return [String(e)] } })(); if (d.length) bad.push('ردُّ السقف: ' + d.join(' · ').slice(0, 400))
  await reset(); if (show) for (const x of bad) console.log('  ✗ ' + x)
  return { n, bad, seen }
}
if (!process.argv.includes('--mutants')) {
  const { n, bad, seen } = await run()
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c13] مجموعاتُ المسارات — ${n} مقارنة، ${bad.length} مختلفة · ${JSON.stringify(seen)}`); process.exit(bad.length ? 1 : 0)
}
const FILE = resolve(POC, 'server/app/shell/route_groups.ts'); if (POC.startsWith('/home/user')) throw new Error('نسخةُ العمل لا نسخةُ الاختبار')
const src = readFileSync(FILE, 'utf8'), restart = () => execFileSync('bash', ['servers.sh', 'restart-node'], { cwd: POC, env: { ...process.env, T4_SESSION_OWNER: 'laravel' }, stdio: 'ignore' })
const M = [
  ['if (!COVERS.includes(group)) abort(404)', ''], ["group !== 'guest' && !w.user", '!w.user'], ["group !== 'guest' && !w.user", 'false as boolean'], ["if (group === 'all' && ", 'if ('],
  ["w.user!.role !== 'super_admin' && !w", '!w'], [" && !w.session.has('impersonator_id')", ''], ["if (group === 'all' && w.user!.role", "if ((false as boolean) && w.user!.role"], ["'no-store, private'", "'private'"], ["'all', 'merchant', 'pos', 'guest'", "'all', 'merchant', 'pos'"],
]
let alive = 0
try {
  for (const [i, [from, to]] of M.entries()) {
    if (src.split(from).length !== 2) { console.log(`ذهب نصُّها: ${from.slice(0, 80)}`); alive++; continue }
    writeFileSync(FILE, src.replace(from, () => to)); restart()
    const { bad } = await run(false); if (!bad.length) { alive++; console.log(`نجت  «${from.slice(0, 90)}» ⇒ ${to.slice(0, 60)}`) } else console.log(`قُتلت ${i + 1} ${bad[0].slice(0, 140)}`)
  }
} finally { writeFileSync(FILE, src); restart() }
console.log(`${alive ? 'FAIL' : 'PASS'}  [c13] طفراتُ مجموعات المسارات — ${M.length}، نجت ${alive}`); process.exit(alive ? 1 : 0)
