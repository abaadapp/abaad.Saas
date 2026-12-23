// ط0 — مقارنة دالّة بدالّة: متّجهات معاملات (مولَّدة في JS بذرةً ثابتة أو من ملفّ) → أوراكل PHP (fn-oracle.php) → الدالّة المنقولة بـTypeScript → مقارنة.
//   node auto/fn-parity.mjs [spec…]        (الافتراضيّ: كلّ auto/fn-specs/*.mjs)     --mutant: يحقن فرقًا في ناتج TS ويتوقّع أن يُكتشف
// ملفّ المواصفة (auto/fn-specs/<اسم>.mjs):  export default { name, php:'App\\Support\\Baisa::of', ts:['../server/app/t3/money.ts','baisa'], vectors(rng)=>iterable of args[], actAs?, locale?, toTs?(out), cmp?(php,ts) }
// الأعداد العائمة تُرمَّز f(x) = {"$f":"%.17g"} في المتّجهات. قيد معلَن: TypeScript لا يميّز 5 من 5.0؛ فالمقارنة بالقيمة العدديّة (الفرق بين int وfloat لا يُكشف هنا).
import { writeFileSync, readFileSync, readdirSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { RES, POC } from './lib.mjs'
import { f, mulberry32 } from './fn-lib.mjs'
export { f, mulberry32 }

const dec = (v) => (Array.isArray(v) ? v.map(dec) : v && typeof v === 'object' ? ('$f' in v ? (v.$f === 'NaN' ? NaN : v.$f === 'Infinity' ? Infinity : v.$f === '-Infinity' ? -Infinity : v.$f === '-0' ? -0 : Number(v.$f)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v)
const same = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Object.is(a, b) || (a === b) || (Number.isNaN(a) && Number.isNaN(b)) : JSON.stringify(a) === JSON.stringify(b))

export async function runSpec(spec, { mutant = false } = {}) {
  const t0 = Date.now(); const dir = resolve(RES, 'fn'); mkdirSync(dir, { recursive: true })
  const inF = resolve(dir, `${spec.name}.in.jsonl`), outF = resolve(dir, `${spec.name}.out.jsonl`)
  const vecs = [...spec.vectors(mulberry32(spec.seed ?? 20261223))]
  writeFileSync(inF, vecs.map((v) => JSON.stringify(v)).join('\n') + '\n')
  const args = [resolve(import.meta.dirname, 'fn-oracle.php'), '--fn', spec.php, '--in', inF, '--out', outF]
  if (spec.actAs) args.push(`--act-as=${spec.actAs}`); if (spec.locale) args.push(`--locale=${spec.locale}`)
  const p = spawnSync('php', args, { encoding: 'utf8', env: process.env }); if (p.status !== 0) throw new Error('fn-oracle failed: ' + p.stderr.slice(0, 500))
  const tOracle = Date.now() - t0
  const want = readFileSync(outF, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
  const mod = await import(resolve(import.meta.dirname, spec.ts[0])); const fn = mod[spec.ts[1]]
  if (typeof fn !== 'function') throw new Error(`${spec.ts.join('#')} ليست دالّة`)
  let bad = 0, thrownBoth = 0; const examples = []
  vecs.forEach((v, i) => {
    const w = want[i]; const a = dec(v)
    let got, threw = null
    try { got = fn(...a) } catch (e) { threw = `${e?.name}: ${e?.message}` }
    if (mutant && i % 97 === 0) { if (typeof got === 'number') got = got + 0.001; else if (Array.isArray(got) && typeof got[0] === 'number') got = [got[0] + 1, ...got.slice(1)] }
    let ok
    if (w.throws !== undefined) { ok = threw !== null; if (ok) thrownBoth++ }
    else if (threw !== null) ok = false
    else { const exp = dec(w.out); ok = spec.cmp ? spec.cmp(exp, got) : same(exp, spec.toTs ? spec.toTs(got) : got) }
    if (!ok) { bad++; if (examples.length < 6) examples.push({ args: v, php: w.out ?? w.throws, ts: threw ?? got }) }
  })
  return { name: spec.name, php: spec.php, ts: spec.ts.join('#'), vectors: vecs.length, mismatches: bad, bothThrow: thrownBoth, examples, ms: Date.now() - t0, oracleMs: tOracle }
}
if (process.argv[1] === import.meta.filename) {
  const A = process.argv.slice(2); const mutant = A.includes('--mutant'); const names = A.filter((x) => !x.startsWith('--'))
  const dir = resolve(import.meta.dirname, 'fn-specs'); const files = readdirSync(dir).filter((x) => x.endsWith('.mjs') && (!names.length || names.some((n) => x.startsWith(n))))
  let bad = 0; const all = []
  for (const file of files) for (const spec of [].concat((await import(resolve(dir, file))).default)) {
    const r = await runSpec(spec, { mutant }); all.push(r)
    const ok = mutant ? r.mismatches > 0 : r.mismatches === 0
    console.log(`${ok ? (mutant ? 'CAUGHT' : 'PASS') : (mutant ? 'MISSED' : 'FAIL')}  [fn] ${r.name} ← ${r.php} ≡ ${r.ts} — ${r.vectors} متّجهًا، ${r.mismatches} فروق${r.bothThrow ? `، ${r.bothThrow} رميًا مشتركًا` : ''} (${r.ms} ms)`)
    if (!ok || mutant) for (const e of r.examples.slice(0, 3)) console.log('   ✗', JSON.stringify(e).slice(0, 300))
    if (!ok) bad++
  }
  writeFileSync(resolve(RES, mutant ? 'fn-parity-mutant.json' : 'fn-parity.json'), JSON.stringify({ at: new Date().toISOString(), results: all }, null, 1))
  console.log(`\nFN-PARITY ${mutant ? 'mutant' : ''} specs=${all.length} vectors=${all.reduce((a, r) => a + r.vectors, 0)} failed=${bad}`)
  process.exit(bad ? 1 : 0)
}
