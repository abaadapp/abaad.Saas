/**
 * عاملُ طابور Node (بديلُ ‎queue:work --queue=whatsapp,default --sleep=3 --tries=3 --backoff=10 --max-time=3600‎). **مطفأٌ في الأصل**: يلزمه QUEUE_OWNED_BY_NODE=1، ومعه يجب أن يتوقّف عاملُ Laravel.
 * عاملٌ واحد: قفلٌ في القاعدة يمنع الثاني. وما لا معالجَ له (PurgeBusiness) يبقى في الجدول ولا يُمسّ.
 *   node bin/worker.js            يبقى يعمل        node bin/worker.js once      يُفرغ ما حلّ ثمّ يخرج
 */
import pg from 'pg'
import { db } from '../app/t4/env.js'
import { withCtx } from '../app/console/ctx.js'
import { now, unix } from '../app/console/clock.js'
import { localOnly, outboundAllowed } from '../app/console/local_only.js'
import { MAIL_HANDLERS } from '../app/console/mail_jobs.js'
import { processNext, type Outcome } from '../app/console/queue_worker.js'
import { mailToLog } from '../app/console/run.js'

localOnly()
mailToLog()
const log = (level: string, message: string, more = {}) => process.stdout.write(JSON.stringify({ level, at: now().toISO(), message, ...more }) + '\n')
if (process.env.QUEUE_OWNED_BY_NODE !== '1') { log('info', 'QUEUE_OWNED_BY_NODE is not 1: the worker stays off'); await db.end(); process.exit(0) }
const LOCK = 7_113_013, client: pg.PoolClient = await db.connect()
if (!(await client.query('select pg_try_advisory_lock($1) as mine', [LOCK])).rows[0].mine) { log('error', 'another Node worker holds the queue'); process.exit(1) }

const { HANDLERS } = await import('../app/t11/gen/jobs.js'), handlers = { ...HANDLERS, ...MAIL_HANDLERS }, names = Object.keys(handlers)
const once = process.argv[2] === 'once', until = Date.now() + Number(process.env.QUEUE_MAX_TIME ?? 3600) * 1000
let stop = false, wake = () => {}
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { stop = true; wake() }) // المهمّةُ الجارية تكتمل ثمّ يخرج
log('info', 'worker on', { jobs: names.length, outbound: outboundAllowed() ? 'allowed' : 'local only' })
const strange = async () => {
  const r = await db.query("select payload::json->>'displayName' as name, count(*)::int as n from jobs where not (payload::json->>'displayName' = any($1)) group by 1", [names])
  if (r.rows.length) log('warning', 'jobs with no handler in Node stay in the queue', { jobs: r.rows })
}
await strange()
let done = 0
while (!stop && (once || Date.now() < until)) {
  let out: Outcome = null
  try {
    // ‎timeout‎: ما لا يعلن مهلتَه 60 ثانية كعامل Laravel؛ وعند انقضائها تخرج العمليّةُ ويعيدها systemd
    await withCtx(async (x) => { out = await processNext(x, handlers, { queues: ['whatsapp', 'default'], tries: 3, backoff: 10, timeout: 60 }); return 0 })
  } catch (e: any) { log('error', 'worker error', { error: String(e?.message ?? e) }) }
  if (out) { done++; log((out as any).result === 'done' ? 'info' : 'warning', 'job', out); continue }
  if (once) break
  await new Promise<void>((ok) => { const t = setTimeout(ok, 3000); wake = () => { clearTimeout(t); ok() } })
}
log('info', 'worker off', { done, at_unix: unix() })
const { stopEngine } = await import('../app/pdf/draw.js')
client.release()
await Promise.allSettled([stopEngine(), db.end()])
process.exit(0)
