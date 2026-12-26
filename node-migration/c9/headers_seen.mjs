// C9 — مقارنُ الكتابة يرى الترويسات في الردود الناجحة أيضًا (كان يتجاهلها دون 400): تُنزع ترويسةٌ من ردود اللوحة ومن ردود المتجر، ويجب أن يسقط كلُّ سيناريو ناجحٍ منها.   node c9/headers_seen.mjs
import { live } from './mutlive.mjs'
import { run } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { id, world } from './world.mjs'
const PICK = { لوحة: ['loyalty/حفظ', 'review/', 'store/', 'site/نشر'], متجر: ['checkout/سعر: سطران', 'checkout/طلب: عند الاستلام'] }, pick = (i, k) => PICK[k].map((p) => scenarios(i).find((d) => d.name.startsWith(p))).filter(Boolean)
const EDITS = { لوحة: ['settings/headers.ts', "'Referrer-Policy': 'strict-origin-when-cross-origin',", "'Referrer-Policy': 'origin',"], متجر: ['website/front/serve.ts', "['Referrer-Policy', 'strict-origin-when-cross-origin']", "['Referrer-Policy', 'origin']"] }
let bad = 0
await world(actorsOf(Object.keys(PICK).flatMap((k) => pick({ sched: '{}' }, k))), async () => {
  for (const k of Object.keys(PICK)) await live([], async () => { const S = pick(id, k); let seen = 0; for (const d of S) { const r = await run(d); if (!r.ok) seen++; else console.log('  ✗ لم يُرَ: ' + d.name) } if (seen !== S.length) bad++; console.log(`${seen === S.length ? 'PASS' : 'FAIL'}  [c9] ترويسةٌ تبدّلت في ردود ${k}: رآها المقارن في ${seen} من ${S.length}`) }, [EDITS[k]])
})
process.exit(bad ? 1 : 0)
