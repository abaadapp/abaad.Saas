// C9 — تشخيصٌ: يشغّل عبارةً على أصنافٍ مولَّدة داخل العالم.   node c9/dbg.mjs 'await Storefront.serves(await Business.query().find(5))'
import './ts.mjs'
import { id, q, world } from './world.mjs'
const { R, F } = await import('../server/app/website/front/runtime/index.js')
await import('../server/app/website/front/generated/models.js')
const { withCtx } = await import('../server/app/website/front/runtime/ctx.js'), { Req } = await import('../server/app/website/front/runtime/request.js'), { db } = await import('../server/app/t4/env.js')
const { readdirSync } = await import('node:fs')
const G = import.meta.dirname + '/../server/app/website/front/generated/classes', all = {}
for (const f of readdirSync(G)) { const n = f.slice(0, -3); if (new RegExp(`\\b${n}\\b`).test(process.argv[2])) all[n] = (await import(`${G}/${n}.js`))[n] }
await world([], async () => {
  const c = { db, locale: 'ar', request: new Req(), baseUrl: 'http://127.0.0.1:8000', user: null, wrote: new Set(), after: [] }
  const f = new Function('R', 'F', 'id', 'q', ...Object.keys(all), `return (async () => (${process.argv[2]}))()`)
  try { console.dir(R.toJs(await withCtx(c, () => f(R, F, id, q, ...Object.values(all)))), { depth: 6 }) } catch (e) { console.log(e) }
})
process.exit(0)
