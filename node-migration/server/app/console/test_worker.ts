/** C3 — `queue:work --once` من Node للاختبار وحده. C3_THROW=<اسم>: معالجٌ يرمي دائمًا (نظيرُ بريدٍ تعذّر رسمُه عند Laravel) */
import { freeze } from './clock.js'
import { withCtx, db } from './ctx.js'
import { HANDLERS } from './job_handlers.js'
import { processNext } from './queue_worker.js'
freeze(process.env.C3_NOW!)
const opt = (n: string) => { const a = process.argv.find((v) => v.startsWith(`--${n}=`)); return a === undefined ? undefined : Number(a.split('=')[1]) }
const throws = process.env.C3_THROW ? { [process.env.C3_THROW]: { handle: async () => { throw new Error('boom') } } } : {}
process.exitCode = await withCtx(async (x) => { const r = await processNext(x, { ...HANDLERS, ...throws }, { queues: ['whatsapp', 'default'], tries: opt('tries') ?? 3, backoff: opt('backoff') }); process.stderr.write(JSON.stringify(r) + '\n'); return 0 })
await db.end()
