// C16 — مهمّةٌ واحدة بعامل C3 ومعالِجات واتساب وإنستقرام.   node c16/job.mjs
import './ts.mjs'
import { existsSync } from 'node:fs'
import { hand } from './mut_global.mjs' // لا يفعل شيئًا بلا C16_HAND
const S = process.env.C16_SERVER ?? '../server' // أو النسخةُ المبنيّة بمسارها الكامل
if (process.env.C16_HAND) hand.id = Number(process.env.C16_MUT)
// ورقةُ «وصلت دفعتُك» بمحرّك C15 حين يكون في الشجرة؛ وفي هذا الفرع وحدَه بلا ملفّاته يقوم مقامَه ملفٌّ فارغ في الاختبار وحده (c16/pdf.mjs يقيس الحقيقيّ)
const real = existsSync(new URL(`${S}/app/pdf/draw.${process.env.C16_SERVER ? 'js' : 'ts'}`, import.meta.url)) && !process.env.C16_NO_PDF
const { HANDLERS } = await import(`${S}/app/t11/gen/jobs.js`), { processNext } = await import(`${S}/app/console/queue_worker.js`), { withCtx } = await import(`${S}/app/console/ctx.js`), { db } = await import(`${S}/app/t4/env.js`)
if (!real) (await import(`${S}/app/t11/gen/native/pdf.js`)).setEngine(async () => Buffer.from('%PDF-'))
const core = process.env.C16_MUT && !process.env.C16_HAND ? await import(`${S}/app/t11/gen/runtime/core.js`) : null; core?.setMut(Number(process.env.C16_MUT)) // تشغيلُ الطفرات وحده (c16/mutate.mjs)
await withCtx(async (x) => { const r = await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }); console.log(r ? r.result : 'none'); if (r?.error) console.error(r.error); return 0 })
if (process.env.C16_MUT) (await import('node:fs')).appendFileSync(process.env.C16_HITS, [...(core?.hits ?? hand.hits)].join(',') + ',')
await db.end(); process.exit(0)
