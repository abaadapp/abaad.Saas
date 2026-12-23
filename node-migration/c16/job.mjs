// C16 — مهمّةٌ واحدة بعامل C3 ومعالِجات واتساب وإنستقرام.   node c16/job.mjs
import './ts.mjs'
const { HANDLERS } = await import('../server/app/t11/gen/jobs.js'), { processNext } = await import('../server/app/console/queue_worker.js'), { withCtx } = await import('../server/app/console/ctx.js'), { db } = await import('../server/app/t4/env.js')
const core = process.env.C16_MUT ? await import('../server/app/t11/gen/runtime/core.js') : null; core?.setMut(Number(process.env.C16_MUT)) // تشغيلُ الطفرات وحده (c16/mutate.mjs)
await withCtx(async (x) => { const r = await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }); console.log(r ? r.result : 'none'); if (r?.error) console.error(r.error); return 0 })
if (core) (await import('node:fs')).appendFileSync(process.env.C16_HITS, [...core.hits].join(',') + ',')
await db.end(); process.exit(0)
