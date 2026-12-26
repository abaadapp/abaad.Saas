// C15 — الطفرات: يُقلب كلُّ شرطٍ في القوالب وبُناة الورق واحدًا واحدًا، ويجب أن يتغيّر ناتجُ حالةٍ واحدةٍ على الأقلّ ممّا يمرّ به.
//   php c15/transpile.php --mutants --out server/app/pdf/generated-mut ; node c15/mutate.mjs [--only re] [--cases re] [--views] [--verbose]
// ما بقي حيًّا: إمّا مكافئٌ مسمًّى في mutants-equivalent.json بسببه، وإمّا فشل. وما لا تبلغه حالةٌ يُسرد وحده.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), OUT = `${POC}/results/c15/mut`, GEN = `${POC}/server/app/pdf/generated-mut`, N = 4
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (process.argv[i + 1] ?? true) }
const role = arg('role'), sh = Number(arg('shard', 0)); mkdirSync(OUT, { recursive: true })
const list = JSON.parse(readFileSync(`${GEN}/mutants.json`, 'utf8')), lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
if (!role) {
  const own = await (await import('./clones.mjs')).clones(N), t0 = Date.now(), run = (role, i) => new Promise((ok) => {
    const f = `${OUT}/${role}${i}.jsonl`; let last = Date.now(), size = -1
    const p = spawn(process.execPath, ['--no-warnings', import.meta.filename, '--role', role, '--shard', String(i), ...process.argv.slice(2)], { env: { ...own.env(i), C15_LOAD_MUTANTS: '1' }, stdio: 'inherit' })
    const w = setInterval(() => { const n = existsSync(f) ? readFileSync(f).length : 0; if (n !== size) { size = n; last = Date.now() } else if (role === 'kill' && Date.now() - last > 45000) p.kill('SIGKILL') }, 1000) // قلبُ شرطٍ قد يُديم حلقة: قُتلت بالمهلة
    p.on('close', (c, sig) => { clearInterval(w); if (sig === 'SIGKILL') { const cur = readFileSync(`${OUT}/cur${i}`, 'utf8'); appendFileSync(f, JSON.stringify({ id: Number(cur), by: 'timeout' }) + '\n'); ok(run(role, i)) } else ok(c) })
  })
  for (let i = 0; i < N; i++) { rmSync(`${OUT}/base${i}.jsonl`, { force: true }); rmSync(`${OUT}/kill${i}.jsonl`, { force: true }) }
  const all = async (r) => (await Promise.all([0, 1, 2, 3].map((i) => run(r, i)))).some((c) => c !== 0) && (console.log('C15-MUT فشل ' + r), await own.drop(), process.exit(1))
  await all('base'); console.log(`الأساس: ${((Date.now() - t0) / 1000).toFixed(0)}ث`); await all('kill')
  const done = [0, 1, 2, 3].flatMap((i) => lines(`${OUT}/kill${i}.jsonl`)), eq = JSON.parse(readFileSync(`${POC}/c15/mutants-equivalent.json`, 'utf8'))
  // طفرةٌ لا يبلغها إلّا سباقُ وصلتين: تُشغَّل هنا نفسُها على فحصها، ولا تُحسب مقتولةً إلّا إن سقط الفحصُ بها ومرّ بدونها
  const RACE = { 'App\\Support\\PublicDocument::token:100': 'token_race.mjs' }, test = (f, a = []) => spawnSync(process.execPath, ['--no-warnings', `${POC}/c15/${f}`, ...a], { env: { ...process.env, C15_LOAD_MUTANTS: '1' }, encoding: 'utf8' }).status
  for (const d of done) { const f = RACE[list[d.id]]; if (!d.by && f && test(f) === 0 && test(f, ['--mutant', String(d.id)]) === 1) d.by = f }
  const g = { v: [0, 0, 0, 0], c: [0, 0, 0, 0] }, live = [], un = []
  for (const d of done) { const k = list[d.id].startsWith('view:') ? g.v : g.c, e = eq[list[d.id]]; if (d.by) k[0]++; else if (e) k[1]++; else if (d.tried) { k[2]++; live.push(`${list[d.id]} #${d.id} (${d.tried})`) } else { k[3]++; un.push(`${list[d.id]} #${d.id}`) } }
  writeFileSync(`${OUT}/live.txt`, live.join('\n') + '\n'); writeFileSync(`${OUT}/unreached.txt`, un.join('\n') + '\n')
  for (const [n, k] of [['القوالب', g.v], ['البُناة', g.c]]) console.log(`C15-MUT ${n}: قُتل ${k[0]} · مكافئ ${k[1]} · حيّ ${k[2]} · غيرُ مبلوغ ${k[3]}`)
  console.log(`${done.length} طفرة · ${((Date.now() - t0) / 1000).toFixed(0)}ث`); await own.drop(); process.exit(live.length + un.length ? 1 : 0)
}
await import('./ts.mjs')
const { db } = await import('../server/app/t4/env.ts'), { cases } = await import('./cases.mjs'), { draw } = await import('./draw.mjs'), core = await import('../server/app/pdf/runtime/core.ts')
const all = (await cases(db)).filter((c) => new RegExp(arg('cases', '')).test(c.name)), sig = (g) => createHash('md5').update(JSON.stringify(g.throws ? [g.throws, g.status, g.message] : core.toJs(g.out)) ?? '').digest('hex')
if (role === 'base') {
  const f = `${OUT}/base${sh}.jsonl`
  for (const [i, c] of all.entries()) { if (i % N !== sh) continue; core.hits.clear(); const t = performance.now(), h = sig(await draw(c)); appendFileSync(f, JSON.stringify({ i, op: c.op, ms: Math.round(performance.now() - t), h, hits: [...core.hits] }) + '\n') }
} else {
  const base = [0, 1, 2, 3].flatMap((i) => lines(`${OUT}/base${i}.jsonl`)).sort((a, b) => a.ms - b.ms), f = `${OUT}/kill${sh}.jsonl`, was = new Set(lines(f).map((x) => x.id)), re = new RegExp(arg('only', process.argv.includes('--views') ? '^view:' : ''))
  const by = new Map(); for (const b of base) for (const m of b.hits) (by.get(m) ?? by.set(m, []).get(m)).push(b)
  for (let id = 0; id < list.length; id++) {
    if (id % N !== sh || was.has(id) || !re.test(list[id])) continue
    writeFileSync(`${OUT}/cur${sh}`, String(id)); core.setMut(id)
    // الأرخصُ أوّلًا، وعمليّةٌ مختلفةٌ في كلّ مرّة ما أمكن
    const c = by.get(id) ?? [], seen = new Map(), order = c.map((b) => { const k = seen.get(b.op) ?? 0; seen.set(b.op, k + 1); return [k, b] }).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, list[id].startsWith('view:') ? 1e9 : Number(arg('max', 80)))
    let by_ = null, tried = 0; for (const b of order) { tried++; if (sig(await draw(all[b.i])) !== b.h) { by_ = all[b.i].name; break } }
    appendFileSync(f, JSON.stringify({ id, by: by_, tried }) + '\n')
  }
}
await db.end(); process.exit(0)
