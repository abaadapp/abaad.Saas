/** C3 — `queue:work --once` من Node للاختبار وحده. C3_THROW=<اسم>: معالجٌ يرمي دائمًا (نظيرُ بريدٍ تعذّر رسمُه عند Laravel) */
import { freeze, now } from './clock.js'
import { withCtx, db } from './ctx.js'
import { appendFileSync } from 'node:fs'
import { HANDLERS } from './job_handlers.js'
import { HANDLERS as MAILS } from './mail_jobs.js'
import { setTransport } from './mail.js'
import { processNext } from './queue_worker.js'
import { handlers } from './state.js'
freeze(process.env.C3_NOW!)
{ const at = now().toMillis(); Date.now = () => at } // مهامُّ C16 تقرأ Date.now
const opt = (n: string) => { const a = process.argv.find((v) => v.startsWith(`--${n}=`)); return a === undefined ? undefined : Number(a.split('=')[1]) }
if (process.env.C3_MAIL) setTransport(async (m) => { appendFileSync(process.env.C3_MAIL!, JSON.stringify(m) + '\n'); if (process.env.C3_MAIL_FAIL && m.to.includes(process.env.C3_MAIL_FAIL)) throw new Error('smtp down') })
const throws = process.env.C3_THROW ? { [process.env.C3_THROW]: { handle: async () => { throw new Error('boom') } } } : {}
process.exitCode = await withCtx(async (x) => { const r = await processNext(x, { ...HANDLERS, ...MAILS, ...(await handlers()), ...throws }, { queues: ['whatsapp', 'default'], tries: opt('tries') ?? 3, backoff: opt('backoff') }); process.stderr.write(JSON.stringify(r) + '\n'); return 0 })
await db.end()
