/** C3 — `queue:work --once` من Node للاختبار وحده. C3_THROW=<اسم>: معالجٌ يرمي دائمًا (نظيرُ بريدٍ تعذّر رسمُه عند Laravel) */
import { freeze } from './clock.js'
import { withCtx, db } from './ctx.js'
import { HANDLERS } from './job_handlers.js'
import { processNext } from './queue_worker.js'
freeze(process.env.C3_NOW!)
const throws = process.env.C3_THROW ? { [process.env.C3_THROW]: { handle: async () => { throw new Error('boom') } } } : {}
process.exitCode = await withCtx(async (x) => { const r = await processNext(x, { ...HANDLERS, ...throws }, { queues: ['whatsapp', 'default'], tries: 3 }); process.stderr.write(JSON.stringify(r) + '\n'); return 0 })
await db.end()
