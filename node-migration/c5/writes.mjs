// C5 — كتاباتُ الصندوق سيناريو سيناريو.   node c5/writes.mjs [بادئات الأسماء مفصولةً بفاصلة] [--quiet] [--shard 1/3: ثلثُها، لفتحاتٍ متوازية بقواعد منفصلة]
import { budget } from '../c13/budget.mjs'
import { print, run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios/index.mjs'
import { id, world } from './world.mjs'
const want = (process.argv[2]?.startsWith('--') ? '' : process.argv[2] ?? '').split(','), quiet = process.argv.includes('--quiet')
const at = process.argv.indexOf('--shard'), [part, of] = at > 0 ? process.argv[at + 1].split('/').map(Number) : [1, 1]
const pick = (all) => all.filter((d) => want.some((w) => d.name.startsWith(w))).filter((_, i) => i % of === part - 1)
let failed = 0, n = 0, empty = 0
// قبل البذر لا أرقامَ بعد فعددُ السيناريوهات أقلّ وتقسيمُها غيرُه: فاعلو الأجزاء كلِّها يدخلون قبل اللقطة
await world(actorsOf(of > 1 ? scenarios({}) : pick(scenarios({}))), async () => {
  for (const def of budget(pick(scenarios(id)))) {
    let r
    try { r = await run(def) } catch (e) { r = { name: def.name, ok: false, diffs: [{ what: 'انقطع: ' + (e.stack ?? e).toString().slice(0, 400) }], statuses: [], node: [], wrote: '' } }
    n++; if (!r.ok) failed++; if (!r.ok || !quiet) print(r)
  }
})
console.log(`${failed || !n ? 'FAIL' : 'PASS'}  [c5] الكتابات (${want.join(',') || 'كلّها'}) — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed || !n ? 1 : 0)
