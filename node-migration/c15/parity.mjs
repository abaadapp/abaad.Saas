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
const { ops, R, F } = await import('./ops.mjs')
const { cases } = await import('./cases.mjs')
const { spawn } = await import('node:child_process')
// أربعُ عمليّاتٍ معًا: كلٌّ تأخذ شريحتها (أوراكلها وNode)، والجمعُ هنا
if (!arg('shard') && !arg('only') && !arg('limit')) {
  const N = 4, t = Date.now(), outs = await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok) => { let o = ''; const p = spawn(process.execPath, ['--no-warnings', import.meta.filename, ...process.argv.slice(2), '--shard', String(i)], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => (o += d)); p.on('close', (c) => ok([c, o])) })))
  let good = 0, total = 0, th = 0, mb = 0; const ops = {}
  for (const [, o] of outs) { console.log(o.split('\n').filter((l) => l && !/^(C15-HTML|يرميان|OPS)/.test(l)).join('\n')); const m = /C15-HTML (\d+)\/(\d+) .*?\(([\d.]+) .*?منها (\d+)/.exec(o); if (m) { good += +m[1]; total += +m[2]; mb += +m[3]; th += +m[4] } const x = /^OPS (.*)$/m.exec(o); if (x) for (const [k, [n, f]] of Object.entries(JSON.parse(x[1]))) { ops[k] ??= [0, 0]; ops[k][0] += n; ops[k][1] += f } }
  const fail = outs.some(([c]) => c !== 0)
  console.log(Object.entries(ops).map(([k, [n, f]]) => `${k} ${n - f}/${n}`).join(' · '))
  console.log(`C15-HTML ${good}/${total} متطابقة بايتًا ببايت (${mb.toFixed(1)} مليون حرف، منها ${th} يرمي فيها النظامان الاستثناءَ نفسه) · ${((Date.now() - t) / 1000).toFixed(0)}ث${fail ? ' · FAIL' : ''}`)
  await db.end(); process.exit(fail ? 1 : 0)
}
let all = await cases(db)
const SH = arg('shard'); if (SH !== undefined) all = all.filter((_, i) => i % 4 === Number(SH))
if (arg('only')) all = all.filter((c) => new RegExp(arg('only')).test(c.name))
if (arg('limit')) all = all.slice(0, Number(arg('limit')))
writeFileSync(`${OUT}/cases${SH ?? ''}.jsonl`, all.map((c) => JSON.stringify(c)).join('\n') + '\n')
const JOBS = SH === undefined ? Math.min(4, Math.ceil(all.length / 40)) : 1, size = Math.ceil(all.length / JOBS), t0 = Date.now()
const want = (await Promise.all(Array.from({ length: JOBS }, async (_, i) => {
  const f = `${OUT}/cases-${SH ?? ''}${i}`; writeFileSync(f + '.jsonl', all.slice(i * size, (i + 1) * size).map((c) => JSON.stringify(c)).join('\n') + '\n')
  await new Promise((ok, no) => spawn('php', [`${POC}/c15/oracle.php`, '--in', f + '.jsonl', '--out', f + '.out'], { stdio: ['ignore', 'inherit', 'inherit'] }).on('close', (c) => (c ? no(new Error('oracle ' + c)) : ok())))
  return readFileSync(f + '.out', 'utf8').trim().split('\n').map((l) => JSON.parse(l))
}))).flat()
const t1 = Date.now(); let bad = 0, bytes = 0, throws = 0; const kinds = {}, by = {}, seen = new Map()
const { setRandom } = await import('../server/app/pdf/runtime/facades.ts')
export async function draw(c) {
  let rnd = 0; F.setRandomBytes((n) => Buffer.alloc(n, 7)); setRandom((n) => `R${++rnd}`.padEnd(n, 'x'))
  const client = await db.connect()
  try {
    await client.query('begin'); for (const q of c.sql ?? []) { await client.query('savepoint q'); try { await client.query(q); await client.query('release savepoint q') } catch { await client.query('rollback to savepoint q') } }
    return await withCtx({ db: client, tx: true, locale: c.locale ?? 'ar', now: c.now ? Carbon.constructor && nowOf(c.now) : null, baseUrl: laravelBase, console: true, request: new Req(R.fromJs(c.query ?? {}) ), session: new Map(Object.entries(c.session ?? {})) }, async () => {
      const { ctx } = await import('../server/app/pdf/runtime/ctx.ts')
      if (c.user) ctx().user = await (await import('../server/app/pdf/generated/classes/User.ts')).User.query().find(c.user)
      return { out: await ops[c.op](c) }
    })
  } catch (e) { return { throws: e.kind ?? e.name, status: e.status, message: String(e.message), stack: String(e.stack).split('\n').slice(0, 9).join('\n').replace(/file:\/\/\S*node-migration/g, '') } } finally { await client.query('rollback'); client.release() }
}
const nowOf = (s) => { const m = s.match(/\d+/g).map(Number); return Date.UTC(m[0], m[1] - 1, m[2], m[3] ?? 0, m[4] ?? 0, m[5] ?? 0) }
/** أوّلُ فرقٍ بمساره في الشكل، وبموضعه في النصّ */
const spot = (x, y, at = '') => {
  if (x === y) return null
  if (typeof x === 'string' && typeof y === 'string') { let p = 0; while (x[p] === y[p]) p++; return `${at} @${p}\n   L: ${JSON.stringify(x.slice(Math.max(0, p - 70), p + 110))}\n   N: ${JSON.stringify(y.slice(Math.max(0, p - 70), p + 110))}` }
  if (x && y && typeof x === 'object' && typeof y === 'object') { if (Array.isArray(x) && !x.length) x = {}; if (Array.isArray(y) && !y.length) y = {}; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const r = spot(x[k], y[k], `${at}.${k}`); if (r) return r } return null }
  return `${at}: L ${JSON.stringify(x)?.slice(0, 200)} ≠ N ${JSON.stringify(y)?.slice(0, 200)}`
}
const canon = (x) => JSON.stringify(x, (_, v) => (Array.isArray(v) && !v.length ? {} : v))
for (const [i, c] of all.entries()) {
  const w = want[i], g = await draw(c), a = w.out === undefined ? null : typeof w.out === 'string' ? w.out : canon(w.out), b = g.out === undefined ? null : typeof g.out === 'string' ? g.out : canon(R.toJs(g.out))
  const k = (by[c.op] ??= [0, 0]); let why = null
  if (w.throws) { throws++; const kind = (w.throws.split('\\').pop() + (w.status ?? '')), got = g.throws && g.throws.split('\\').pop() + (g.status ?? ''); if (arg('throws') && c.locale === 'ar') console.log(`  ⊘ ${c.name}: ${kind}`); kinds[`${kind}: ${w.message.slice(0, 70)}`] = (kinds[`${kind}: ${w.message.slice(0, 70)}`] ?? 0) + 1; if (kind.replace('NotFoundHttpException', 'HttpException') !== got) why = `Laravel يرمي ${kind}: ${w.message} ${w.at}، وNode ${got}: ${g.message}\n${g.stack}` } else if (g.throws) why = `Node يرمي ${g.throws}: ${g.message}\n${g.stack}`
  else if (a !== b) { const d = spot(w.out, R.toJs(g.out)); if (d) why = d }
  bytes += a?.length ?? 0; k[0]++
  if (why) { k[1]++; bad++; const sig = why.replace(/\d+/g, '#').replace(/@#\s*/, '').slice(0, 120); const n = (seen.get(sig) ?? 0) + 1; seen.set(sig, n); if (n === 1 && seen.size <= Number(arg('show', 12))) console.log(`✗ ${c.name}: ${why}`) }
}
if (SH !== undefined) console.log('OPS ' + JSON.stringify(by))
else console.log(Object.entries(by).map(([k, [n, f]]) => `${k} ${n - f}/${n}`).join(' · '))
if (throws) console.log('يرميان معًا: ' + Object.entries(kinds).slice(0, 8).map(([k, n]) => `${n}× ${k}`).join(' | '))
console.log(`C15-HTML ${all.length - bad}/${all.length} متطابقة بايتًا ببايت (${(bytes / 1e6).toFixed(1)} مليون حرف، منها ${throws} يرمي فيها النظامان) · Laravel ${((t1 - t0) / 1000).toFixed(0)}ث · Node ${((Date.now() - t1) / 1000).toFixed(0)}ث`)
await db.end(); process.exit(bad ? 1 : 0)
