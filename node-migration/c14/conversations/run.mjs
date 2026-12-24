// C14 — محادثاتُ المنصّة أمام Laravel، بعالم C16 ومشغّله (واتساب بديلٌ على 127.0.0.1).   node c14/conversations/run.mjs [بادئةٌ،بادئة] [--quiet]
//   يلزمه: c9/hooks.py ثمّ c16/hooks.py ثمّ c14/conversations/hooks.py ثمّ bash c16/up.sh start
import { print, run } from '../../c16/runner.mjs'
import { world } from '../../c16/world.mjs'
import scenarios, { plant, uproot } from './scenarios.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet')
const list = scenarios().filter((d) => want.split(',').some((w) => d.name.startsWith('conv ' + w))), actors = [...new Set(list.map((d) => d.as).filter(Boolean))]
let failed = 0, known = 0
plant()
try {
  await world(actors, async () => { for (const def of list) { const r = await run(def).catch((e) => ({ name: def.name, ok: false, diffs: [{ what: 'عطبُ السيناريو', laravel: String(e?.message ?? e).slice(0, 400), node: '' }], statuses: [], node: [], wrote: '' })); if (def.known) { if (r.ok) { r.ok = false; r.diffs = [{ what: 'فرقٌ معلَنٌ زال: احذف known', laravel: '', node: '' }] } else { known++; console.log(`معلَن  ${r.name} — ${def.known}`); continue } } if (!r.ok) failed++; if (!r.ok || !quiet) print(r) } })
} finally { uproot() }
console.log(`${failed ? 'FAIL' : 'PASS'}  [c14] محادثاتُ المنصّة ${want} — ${list.length} سيناريو، ${failed} مختلف${known ? `، ${known} معلَن` : ''}`)
process.exit(failed ? 1 : 0)
