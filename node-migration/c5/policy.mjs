// C5 — السيناريوهاتُ والسياسةُ مشغّلة (scenarios/policy.mjs).   node c5/policy.mjs [--verbose]     على شجرةٍ فيها أبوابُ C8 وC14
// ويفشل إن لم تفرّق السياسةُ شيئًا: ورقةُ «on» يجب أن تخالف ورقةَ «off» في Laravel نفسه، وإلّا فالمقارنةُ على فراغ.
import { print, side, judge } from './runner.mjs'
import scenarios from './scenarios/policy.mjs'
import { actorsOf } from './scenarios/index.mjs'
import { L, N, world } from './world.mjs'
const want = process.argv[2]?.startsWith('--') ? '' : process.argv[2] ?? '', all = scenarios().filter((d) => d.name.includes(want)), verbose = process.argv.includes('--verbose')
let failed = 0; const sheets = {}
await world(actorsOf(all), async () => {
  for (const d of all) {
    let r; try { const l = await side(L, d); r = judge(d, l, await side(N, d)); sheets[d.name] = (l.rows.boutique_settlements?.inserted ?? []).map((s) => `${s.rounding} ${s.commission} ${s.net}`).join(' | ') } catch (e) { r = { name: d.name, ok: false, diffs: [{ what: 'انقطع: ' + String(e.stack).slice(0, 300) }], statuses: [], node: [], wrote: '' } }
    if (!r.ok) failed++; if (!r.ok || verbose) print(r); if (verbose) console.log('   ورقة:', sheets[d.name])
  }
})
const same = Object.keys(sheets).filter((k) => k.endsWith('/on') && /settle\/on$/.test(k) && sheets[k] && sheets[k].replaceAll('line', '') === (sheets[k.replace(/on$/, 'off')] ?? '').replaceAll('null', ''))
if (same.length && !want) { failed++; console.log('✗ السياسةُ لا تفرّق: ' + same.join('، ')) }
console.log(`${failed ? 'FAIL' : 'PASS'}  [c5] السياسة مشغّلة — ${all.length} سيناريو، ${failed} مختلف`); process.exit(failed ? 1 : 0)
