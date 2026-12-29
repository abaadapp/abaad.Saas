// C16 — كتاباتُ القسم سيناريو سيناريو.   node c16/writes.mjs [بادئةٌ،بادئة] [--quiet]
import { budget } from '../c13/budget.mjs'
import { print, run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet'), chosen = (d) => want.split(',').some((w) => d.name.startsWith(w))
let failed = 0, n = 0
const all = (i) => scenarios(i).filter(chosen)
await world(actorsOf(all({})), async () => { for (const def of budget(all(id))) { const r = await run(def).catch((e) => ({ name: def.name, ok: false, diffs: [{ what: 'عطبُ السيناريو', laravel: String(e?.message ?? e).slice(0, 400), node: '' }], statuses: [], node: [], wrote: '' })); n++; if (!r.ok) failed++; if (!r.ok || !quiet) print(r) } })
console.log(`${failed ? 'FAIL' : 'PASS'}  [c16] الكتابات ${want} — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
