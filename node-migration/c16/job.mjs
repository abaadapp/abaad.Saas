// C16 — مهمّةٌ واحدة بعامل C3 ومعالِجات واتساب وإنستقرام.   node c16/job.mjs
import './ts.mjs'
const { HANDLERS } = await import('../server/app/t11/gen/jobs.js'), { processNext } = await import('../server/app/console/queue_worker.js'), { withCtx } = await import('../server/app/console/ctx.js'), { db } = await import('../server/app/t4/env.js')
await withCtx(async (x) => { const r = await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }); console.log(r ? r.result : 'none'); if (r?.error) console.error(r.error); return 0 })
await db.end(); process.exit(0)
