// C15 الطبقة A — كلُّ حالةٍ تُرسم في Laravel (c15/oracle.php) وفي Node، وتُقارَن بايتًا ببايت.
//   node c15/parity.mjs [--only regex] [--limit n] [--verbose]
import './ts.mjs'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), OUT = `${POC}/results/c15`; mkdirSync(OUT, { recursive: true })
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (process.argv[i + 1] ?? true) }
const { db, laravelBase } = await import('../server/app/t4/env.ts')
const { withCtx } = await import('../server/app/pdf/runtime/ctx.ts')
const { Carbon } = await import('../server/app/pdf/runtime/carbon.ts')
const { Req } = await import('../server/app/pdf/runtime/index.ts')
const { ops, R } = await import('./ops.mjs')
const { cases } = await import('./cases.mjs')
let all = await cases(db)
if (arg('only')) all = all.filter((c) => new RegExp(arg('only')).test(c.name))
if (arg('limit')) all = all.slice(0, Number(arg('limit')))
writeFileSync(`${OUT}/cases.jsonl`, all.map((c) => JSON.stringify(c)).join('\n') + '\n')
const JOBS = Math.min(4, Math.ceil(all.length / 40)), size = Math.ceil(all.length / JOBS), t0 = Date.now()
const { spawn } = await import('node:child_process')
const want = (await Promise.all(Array.from({ length: JOBS }, async (_, i) => {
  const f = `${OUT}/cases-${i}`; writeFileSync(f + '.jsonl', all.slice(i * size, (i + 1) * size).map((c) => JSON.stringify(c)).join('\n') + '\n')
  await new Promise((ok, no) => spawn('php', [`${POC}/c15/oracle.php`, '--in', f + '.jsonl', '--out', f + '.out'], { stdio: ['ignore', 'inherit', 'inherit'] }).on('close', (c) => (c ? no(new Error('oracle ' + c)) : ok())))
  return readFileSync(f + '.out', 'utf8').trim().split('\n').map((l) => JSON.parse(l))
}))).flat()
const t1 = Date.now(); let bad = 0, bytes = 0, throws = 0; const by = {}, seen = new Map()
const { setRandom } = await import('../server/app/pdf/runtime/facades.ts')
export async function draw(c) {
  let rnd = 0; setRandom((n) => `R${++rnd}`.padEnd(n, 'x'))
  const client = await db.connect()
  try {
    await client.query('begin'); for (const q of c.sql ?? []) await client.query(q)
    return await withCtx({ db: client, tx: true, locale: c.locale ?? 'ar', now: c.now ? Carbon.constructor && nowOf(c.now) : null, baseUrl: laravelBase, console: true, request: new Req(R.fromJs(c.query ?? {}) ), session: new Map(Object.entries(c.session ?? {})) }, async () => {
      const { ctx } = await import('../server/app/pdf/runtime/ctx.ts')
      if (c.user) ctx().user = await (await import('../server/app/pdf/generated/classes/User.ts')).User.query().find(c.user)
      return { out: await ops[c.op](c) }
    })
  } catch (e) { return { throws: e.kind ?? e.name, message: String(e.message), stack: String(e.stack).split('\n').slice(0, 9).join('\n').replace(/file:\/\/\S*node-migration/g, '') } } finally { await client.query('rollback'); client.release() }
}
const nowOf = (s) => { const m = s.match(/\d+/g).map(Number); return Date.UTC(m[0], m[1] - 1, m[2], m[3] ?? 0, m[4] ?? 0, m[5] ?? 0) }
const norm = (x) => JSON.stringify(R.toJs(x))
for (const [i, c] of all.entries()) {
  const w = want[i], g = await draw(c), a = w.out === undefined ? null : typeof w.out === 'string' ? w.out : JSON.stringify(w.out), b = g.out === undefined ? null : typeof g.out === 'string' ? g.out : norm(g.out)
  const k = (by[c.op] ??= [0, 0]); let why = null
  if (w.throws) { throws++; if (!g.throws) why = `Laravel يرمي ${w.throws}: ${w.message} ${w.at}` } else if (g.throws) why = `Node يرمي ${g.throws}: ${g.message}\n${g.stack}`
  else if (a !== b) { let p = 0; while (a[p] === b[p]) p++; why = `أوّلُ فرقٍ @${p}\n   L: ${JSON.stringify(a.slice(Math.max(0, p - 60), p + 120))}\n   N: ${JSON.stringify(b.slice(Math.max(0, p - 60), p + 120))}` }
  bytes += a?.length ?? 0; k[0]++
  if (why) { k[1]++; bad++; const sig = why.replace(/\d+/g, '#').replace(/^[^@]*@#\s*/, '').slice(0, 130); const n = (seen.get(sig) ?? 0) + 1; seen.set(sig, n); if (n === 1 && seen.size <= Number(arg('show', 12))) console.log(`✗ ${c.name}: ${why}`) }
}
console.log(Object.entries(by).map(([k, [n, f]]) => `${k} ${n - f}/${n}`).join(' · '))
console.log(`C15-HTML ${all.length - bad}/${all.length} متطابقة بايتًا ببايت (${(bytes / 1e6).toFixed(1)} مليون حرف، منها ${throws} يرمي فيها النظامان) · Laravel ${((t1 - t0) / 1000).toFixed(0)}ث · Node ${((Date.now() - t1) / 1000).toFixed(0)}ث`)
await db.end(); process.exit(bad ? 1 : 0)
