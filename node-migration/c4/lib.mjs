// C4 — مشترك: تحميل وحدات server/app/settings كما هي (أو نسخةٍ مطفَّرة منها: C4_SRC)، وتشغيل أوراكل PHP، والمقارنة.
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
export const POC = resolve(import.meta.dirname, '..')
export const OUT = resolve(POC, 'c4/results'); mkdirSync(OUT, { recursive: true })
export const SRC = process.env.C4_SRC ?? resolve(POC, 'server/app/settings')
await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
export const M = (file) => import(pathToFileURL(resolve(SRC, file.replace(/\.ts$/, '.js'))).href)
/** cases ⇒ c4/oracle.php --kind ⇒ نواتج. ‎--replay‎ يعيد نواتج التشغيل السابق (للطفرات) */
export const REPLAY = process.argv.includes('--replay')
export function php(kind, cases) {
  const inF = resolve(OUT, `${kind}.in.jsonl`), outF = resolve(OUT, `${kind}.out.jsonl`)
  if (!REPLAY) {
    writeFileSync(inF, cases.map((c) => JSON.stringify(c)).join('\n') + '\n')
    const p = spawnSync('php', [resolve(POC, 'c4/oracle.php'), kind, inF, outF], { encoding: 'utf8', maxBuffer: 1 << 26 })
    if (p.status !== 0) throw new Error(`oracle ${kind}: ${p.stderr}${p.stdout}`.slice(0, 2000))
  }
  return readFileSync(outF, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l))
}
/** مصفوفةُ PHP الفارغة [] وكائنُ JS الفارغ {} سواء */
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? (Object.keys(v).length ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, canon(x)])) : []) : v)
export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b))
export function report(name, total, bad) {
  for (const b of bad.slice(0, 8)) console.log('  ✗', JSON.stringify(b).slice(0, 700))
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c4] ${name} — ${total} مقارنة، ${bad.length} فرق`)
  return bad.length
}
