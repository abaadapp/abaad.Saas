/** C3 — عاملُ Node للاختبار وحده: يعالج الطابورَ حتّى تنقضي مهلتُه ثمّ يخرج (c3/two-owners.mjs) */
import { withCtx, db } from '../server/app/console/ctx.js'
import { HANDLERS } from '../server/app/console/job_handlers.js'
import { processNext } from '../server/app/console/queue_worker.js'
while (Date.now() < Number(process.env.C3_UNTIL)) {
  let r: unknown = null
  await withCtx(async (x) => { r = await processNext(x, HANDLERS, { queues: ['whatsapp', 'default'], tries: 3 }); return 0 })
  if (!r) await new Promise((ok) => setTimeout(ok, 50))
}
await db.end()
