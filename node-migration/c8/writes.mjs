// C8 — كتاباتُ القسم سيناريو سيناريو.   node c8/writes.mjs [بادئة الاسم] [--quiet] [--shard=1/3]
import { budget } from '../c13/budget.mjs'
import { print, run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet')
const [part, parts] = (process.argv.find((a) => a.startsWith('--shard='))?.slice(8) ?? '1/1').split('/').map(Number)
let failed = 0, n = 0
const pick = (id) => scenarios(id).filter((d) => want.split(',').some((w) => d.name.startsWith(w))).filter((_, i) => i % parts === part - 1)
await world(actorsOf(pick({})), async () => {
  for (const def of budget(pick(id))) { const r = await run(def); n++; if (!r.ok) failed++; if (!r.ok || !quiet) print(r) }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c8] الكتابات — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
