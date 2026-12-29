// C14 — كتاباتُ القسم سيناريو سيناريو.   node c14/writes.mjs [بادئة الاسم] [--quiet]
import { budget } from '../c13/budget.mjs'
import { print, run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
import { restoreDisk } from './disk.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet')
let failed = 0, n = 0
const chosen = (d) => want.split(',').some((w) => d.name.startsWith(w))
await world(actorsOf(scenarios({}).filter(chosen)), async () => {
  try { for (const def of budget(scenarios(id).filter(chosen))) { n++; const r = await run(def).catch((e) => ({ name: def.name, ok: false, diffs: [{ what: 'تهيئةُ السيناريو', laravel: `${e.message} ${e.detail ?? ''}`, node: null }], statuses: [], node: [], wrote: '' })); if (!r.ok) failed++; if (!r.ok || !quiet) print(r) } } finally { restoreDisk() }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c14] الكتابات — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
