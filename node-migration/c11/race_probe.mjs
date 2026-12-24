// C11 — سباقاتُ السند حرّةً على الجانبين: كم مرّةً خرج مالٌ على سندٍ ملغًى، أو بقي قيدٌ بلا سند؟ (الترتيبُ المقرَّر في held/)   node c11/race_probe.mjs [عدد]
import { side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, L, N, world } from './world.mjs'
const times = Number(process.argv[2] ?? 30), names = ['either/سدادٌ وإلغاءٌ وسداد', 'either/سدادٌ شهريٌّ وإلغاءٌ وسداد', 'either/سدادٌ مباشرٌ وإلغاءٌ وسداد', 'gone/سندٌ يُعتمد ويُحذف'], pick = (d) => names.includes(d.name)
let bad = 0
await world(actorsOf(scenarios({}).filter(pick)), async () => {
  for (const def of scenarios(id).filter(pick)) for (const [name, base] of [['Laravel', L], ['Node', N]]) {
    const seen = {}
    for (let i = 0; i < times; i++) {
      const r = await side(base, { ...def, either: false }), rows = r.rows.supplier_invoices, bill = rows?.updated[0]?.after, wrong = r.broken.length || (bill?.approval_status === 'ملغاة' && Number(bill.paid) > 0)
      if (wrong) bad++
      const key = `${rows?.deleted.length ? 'حُذف' : (bill?.approval_status ?? 'لم يتبدّل')} والمدفوع ${bill?.paid ?? 0}${wrong ? ' ✗ ' + r.broken : ''}`
      seen[key] = (seen[key] ?? 0) + 1
    }
    console.log(def.name, name, JSON.stringify(seen))
  }
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c11] سباقاتُ السند — ${bad} خلل`)
process.exit(bad ? 1 : 0)
