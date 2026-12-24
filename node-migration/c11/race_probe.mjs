// C11 — C11-12: سدادٌ (الصيغةُ القديمة) يسبق إلغاءَ السند إلى الفحص ويلحقه إلى القفل ⇒ سندٌ ملغًى خرج مقابله مال. يُثبَت على Laravel نفسه.   node c11/race_probe.mjs [عدد]
import { side } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, L, N, world } from './world.mjs'
const times = Number(process.argv[2] ?? 30), pick = (d) => d.name === 'either/سدادٌ وإلغاءٌ وسداد'
await world(actorsOf(scenarios({}).filter(pick)), async () => {
  const def = { ...scenarios(id).find(pick), either: false }
  for (const [name, base] of [['Laravel', L], ['Node', N]]) {
    const seen = {}
    for (let i = 0; i < times; i++) {
      const r = await side(base, def), bill = r.rows.supplier_invoices?.updated[0]?.after, key = `${bill?.approval_status ?? 'لم يتبدّل'} والمدفوع ${bill?.paid ?? 0}${r.broken.length ? ' ' + r.broken : ''}`
      seen[key] = (seen[key] ?? 0) + 1
    }
    console.log(name, JSON.stringify(seen))
  }
})
process.exit(0)
