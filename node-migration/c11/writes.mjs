// C11 — كتاباتُ القسم سيناريو سيناريو.   node c11/writes.mjs [بادئةُ الاسم، …] [--quiet] [--times n: يعيد Node وحده على كلّ سيناريو]
import { budget } from '../c13/budget.mjs'
import { compare, print, SHARED_SEEN, side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, L, N, world } from './world.mjs'
const want = (process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '').split(','), quiet = process.argv.includes('--quiet')
const at = process.argv.indexOf('--times'), times = at > 0 ? Number(process.argv[at + 1]) : 1
let failed = 0, n = 0
// structuredClone يردّ Buffer مصفوفةَ بايتاتٍ بلا readUInt32LE، فيُعاد Buffer لملفّ Excel
const copy = (l) => { const c = structuredClone(l); for (const r of (c.alts ?? [c]).flatMap((a) => a.replies.flat())) if (r.sheet) r.sheet = Buffer.from(r.sheet); return c }
const chosen = (d) => want.some((w) => d.name.startsWith(w))
await world(actorsOf(scenarios({})), async () => {
  for (const def of budget(scenarios(id).filter(chosen))) { const l = await side(L, def); for (let i = 0; i < times; i++) { const r = compare(def, copy(l), await side(N, def)); n++; if (!r.ok) failed++; if (!r.ok || !quiet) print(r) } }
})
for (const [why, k] of SHARED_SEEN) console.log(`NOTE  ترويسةٌ من الطبقة المشتركة — ${why}: ${k} ردًّا`)
console.log(`${failed || !n ? 'FAIL' : 'PASS'}  [c11] الكتابات — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed || !n ? 1 : 0)
