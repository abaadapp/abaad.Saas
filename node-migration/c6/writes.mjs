// C6 — كتاباتُ القسم سيناريو سيناريو أمام Laravel.   node c6/writes.mjs [بادئات مفصولة بفاصلة] [--quiet]
import { budget } from '../c13/budget.mjs'
import { print, run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet')
let failed = 0, n = 0
const chosen = (d) => want.split(',').some((w) => d.name.startsWith(w))
await world(actorsOf(chosen), async () => {
  for (const def of budget(scenarios(id).filter(chosen))) {
    const r = await run(def)
    n++
    if (!r.ok) failed++
    if (!r.ok || !quiet) print(r)
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c6] الكتابات — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
