// C9 — ‎store:fulfil-paid-intents‎ على Node: PaidIntents المولَّدة في سياقها. مثالٌ لـC3 (PROGRESS §7)
import './ts.mjs'
const F = '../server/app/website/front', { R } = await import(`${F}/runtime/index.js`), { withCtx } = await import(`${F}/runtime/ctx.js`), { classOf } = await import(`${F}/runtime/eloquent.js`)
const { Req } = await import(`${F}/runtime/request.js`), { boot, stamp } = await import(`${F}/serve.js`), { db, laravelBase } = await import('../server/app/t4/env.js')
boot()
// طفرةُ الخادم الحيّ تبلغ الأمرَ أيضًا (c9/mutlive.mjs)
if (process.env.C9_MUT_GEN) { const C = await import('../server/app/runtime/core.js'), { appendFileSync } = await import('node:fs'); C.hits.clear(); C.setMut(Number(process.env.C9_MUT ?? -1)); process.on('exit', () => appendFileSync(process.env.C9_HITS, [...C.hits].join(' ') + ' ')) }
const c = { db, locale: 'en' /* config('app.locale'): لغةُ الأوامر عند Laravel */, user: null, request: new Req() /* request()->ip() في الأوامر 127.0.0.1 */, console: true, baseUrl: laravelBase, wrote: new Set(), after: [], session: new Map() }
let made = 0, left = 0
await withCtx(c, async () => { const P = classOf('App\\Support\\Store\\PaidIntents'); for (const [, x] of R.each(await R.call(R.call(P.retryable(), 'orderBy', ['id']), 'get', []))) (await P.fulfil(x)) ? made++ : left++ })
await stamp(c.wrote, 0)
console.log(`أُنشئ ${made}، وبقي ${left}`)
await db.end(); process.exit(0)
