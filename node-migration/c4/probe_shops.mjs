// C4 — صفحاتٌ يقرؤها متجرٌ بإضافةٍ مشتراة، أو بسياسة addons_v1، أو باتفاقٍ موقَّع: Laravel وNode، وما يردّ 501.
//   node c4/probe_shops.mjs /admin/products /admin/inventory …     (بلا وسائط: صفحاتُ T5A المسجَّلة في routes.ts)
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, L, N, q, state, world } from './world.mjs'
import { SHOP_KINDS } from './scenarios.mjs'
const uris = process.argv.length > 2 ? process.argv.slice(2) : ['/admin/products', '/admin/inventory', '/admin/inventory/adjustments', '/admin/inventory/stocktake', '/admin/addons', '/admin/products/create', '/admin/setup'], gp = gaps()
let stopped = 0, differ = 0, n = 0
await world(['admin_a'], async () => {
  for (const [kind, before] of Object.entries(SHOP_KINDS)) {
    await state.restoreBaseline(); for (const sql of before) await q(sql)
    for (const uri of uris) {
      const jar = await actor('admin_a'), l = await fetchPage(L, jar, uri), r = await fetchPage(N, jar, uri); n++
      const diffs = r.status === 501 ? [] : compareResponses(l, r, gp).diffs
      if (r.status === 501) stopped++; else if (diffs.length) differ++
      if (r.status === 501 || diffs.length) console.log(`  ✗ ${kind} ${uri}: Laravel ${l.status}، Node ${r.status} ${r.status === 501 ? r.text.slice(0, 90) : JSON.stringify(diffs[0]).slice(0, 200)}`)
    }
  }
  await state.restoreBaseline()
})
console.log(`${stopped + differ ? 'FAIL' : 'PASS'}  [c4] متاجرُ الإضافات والاتفاق — ${n} صفحة، 501: ${stopped}، مختلفة: ${differ}`)
process.exit(stopped + differ ? 1 : 0)
