/**
 * C3 — دلالاتُ عامل Laravel على جدول `jobs` لمهمّةٍ واحدة (queue:work --once): الأخذ، والمحاولات، والتراجعُ المحسوب، والفشلُ في failed_jobs، وتحريرُ القفل الفريد.
 * معرَّفةٌ ومبرهنةٌ لا أكثر: لا شيء يناديها في التشغيل، وعاملُ Laravel هو المالك (قرار المالك 2026-12-22).
 * ولا تأخذ إلّا صفًّا لمهمّةٍ لها معالجٌ هنا (`handlers`) — فلا تخطف من Laravel ما لا تعرفه.
 */
import { type Ctx, cachePrefix, env, withCtx } from './ctx.js'
import { now, unix } from './clock.js'
import { outside } from './fence.js'
import { type Parsed, parsePayload, releaseLock } from './laravel_queue.js'

export type Handler = { handle: (x: Ctx, job: Parsed) => Promise<void>; failed?: (x: Ctx, job: Parsed, e: Error) => Promise<void> }
export type Options = { queues?: string[]; tries?: number; backoff?: number; retryAfter?: number; connection?: string
  /** بجوار عاملٍ آخر على الجدول نفسه: لا تُؤخذ مهمّةٌ مهلتُها تبلغ مهلةَ إعادة الأخذ — فلا يأخذها الآخرُ وهي جارية */
  beside?: boolean
  /** ثواني المهمّة التي لا تعلن مهلتَها (queue:work --timeout، 60). وعند انقضائها يُنادى `kill` (process.exit) كما يقتل Laravel عمليّتَه */
  timeout?: number; kill?: (code: number, name: string) => void
  /** يقطع المهمّةَ قبل أن يُكتب فشلُها (fence.ts): معاملةٌ مفتوحةٌ فيها قد تمسك الصفَّ الذي تكتبه `failed()` */
  cut?: () => void }
export type Outcome = { id: number; name: string; result: 'done' | 'released' | 'failed'; delay?: number; error?: string } | null

/** Illuminate\Queue\MaxAttemptsExceededException */
export class MaxAttempts extends Error { phpClass = 'Illuminate\\Queue\\MaxAttemptsExceededException' }

/** Illuminate\\Queue\\TimeoutExceededException */
export class TimedOut extends Error { phpClass = 'Illuminate\\Queue\\TimeoutExceededException' }
const retryAfter = (o: Options) => o.retryAfter ?? Number(env('DB_QUEUE_RETRY_AFTER', '90'))
const DEFAULT_TIMEOUT = 60
/** ما يفشل من أوّل محاولةٍ ولا يُعاد: نموذجٌ حُذف قبل أن تُعالَج مهمّتُه (CallQueuedHandler::handleModelNotFound) */
export class ModelNotFound extends Error { phpClass = 'Illuminate\\Database\\Eloquent\\ModelNotFoundException'; constructor(model: string) { super(`No query results for model [${model}].`) } }

/** Worker::calculateBackoff — ما للمحاولة هذه، وآخرُ القائمة لما بعدها */
export const backoffFor = (list: number[] | null, attempts: number, fallback = 0): number => { const l = list ?? [fallback]; return Math.trunc(l[attempts - 1] ?? l[l.length - 1]) }

/** Queue::getPausedQueues — `queue:pause` (وهو ما يوقف به النشرُ الطابورَ) صفٌّ في الكاش؛ ولا يقطع مهمّةً جارية */
async function pausedQueues(x: Ctx, o: Options, at: number): Promise<Set<string>> {
  const key = (queue: string) => `${cachePrefix()}illuminate:queue:paused:${o.connection ?? env('QUEUE_CONNECTION', 'database')}:${queue}`, queues = o.queues ?? ['default']
  const rows = await x.q('select key, value, expiration from cache where key = any($1)', [queues.map(key)]), over = rows.filter((r) => Number(r.expiration) <= at).map((r) => r.key)
  if (over.length) await x.q('delete from cache where key = any($1) and expiration <= $2', [over, at]) // DatabaseStore::many يمحو ما انقضى حين يقرؤه
  const on = new Set(rows.filter((r) => !over.includes(r.key) && r.value !== 'b:0;').map((r) => r.key))
  return new Set(queues.filter((queue) => on.has(key(queue))))
}
/** DatabaseQueue::pop لكلّ طابورٍ بترتيبه: المتاحُ، أو المأخوذُ الذي انقضت مهلتُه، تحت FOR UPDATE SKIP LOCKED */
async function reserve(x: Ctx, names: string[], o: Options) {
  const at = unix(now()), paused = await pausedQueues(x, o, at)
  for (const queue of o.queues ?? ['default']) {
    if (paused.has(queue)) continue
    const row = await x.tx(async () => {
      const r = await x.one(`select * from jobs where queue = $1 and ((reserved_at is null and available_at <= $2) or reserved_at <= $3) and payload::json->>'displayName' = any($4)${o.beside ? ` and coalesce(nullif(payload::json->>'timeout', '')::int, $5) between 1 and $6` : ''} order by id asc limit 1 for update skip locked`,
        [queue, at, at - retryAfter(o), names, ...(o.beside ? [o.timeout ?? DEFAULT_TIMEOUT, retryAfter(o) - 1] : [])])
      return r ? x.one('update jobs set reserved_at = $2, attempts = attempts + 1 where id = $1 returning *', [r.id, at]) : null
    })
    if (row) return row
  }
  return null
}
const drop = (x: Ctx, id: number) => x.q('delete from jobs where id = $1', [id])

export async function processNext(x: Ctx, handlers: Record<string, Handler>, o: Options = {}): Promise<Outcome> {
  const row = await reserve(x, Object.keys(handlers), o)
  if (!row) return null
  const id = Number(row.id), attempts = Number(row.attempts); const job = parsePayload(row.payload); const handler = handlers[job.name]
  const max = job.maxTries ?? o.tries ?? 1
  const unlock = async (y: Ctx = x) => { if (job.uniqueKey) await releaseLock({ query: async (t, v) => ({ rows: await y.q(t, v) }) }, job.uniqueKey) }
  const fail = async (e: any, y: Ctx = x): Promise<Outcome> => {
    await drop(y, id); await unlock(y)
    let error = e
    try { await handler.failed?.(y, job, e) } catch (second) { error = second }
    await y.q('insert into failed_jobs (uuid, connection, queue, payload, exception, failed_at) values ($1, $2, $3, $4, $5, $6)',
      [job.uuid, o.connection ?? env('QUEUE_CONNECTION', 'database'), row.queue, row.payload, `${e.phpClass ?? e.name}: ${e.message} in ${e.stack ?? 'node'}`, now().toFormat('yyyy-MM-dd HH:mm:ss')])
    if (error !== e) y.report(error)
    return { id, name: job.name, result: 'failed', error: e.message }
  }
  // محاولاتٌ نفدت قبل أن يبدأ: عاملٌ مات وهو يحملها
  if (max !== 0 && attempts > max) return fail(new MaxAttempts(`${job.name} has been attempted too many times.`))
  // registerTimeoutHandler: انقضت المهلة ⇒ آخرُ محاولةٍ تُكتب فشلًا، وغيرُها يبقى صفُّها مأخوذًا فيُعاد بعد مهلته؛ ثمّ تُقتل العمليّةُ فلا يكمل العملُ من ورائها
  const seconds = job.timeout ?? o.timeout ?? DEFAULT_TIMEOUT
  let over = false
  const alarm = seconds > 0 ? setTimeout(() => outside(async () => {
    over = true; o.cut?.()
    try { if (max > 0 && attempts >= max) await withCtx(async (y) => { await fail(new TimedOut(`${job.name} has timed out.`), y); return 0 }) } catch (e) { x.report(e, { job: job.name, attempts }) } finally { (o.kill ?? ((c) => process.exit(c)))(1, job.name) }
  }), seconds * 1000) : undefined
  try {
    await handler.handle(x, job)
    if (over) return null
    clearTimeout(alarm)
    await unlock(); await drop(x, id)
    return { id, name: job.name, result: 'done' }
  } catch (e: any) {
    if (over) return null
    clearTimeout(alarm)
    x.report(e, { job: job.name, attempts })
    if (e instanceof ModelNotFound || (max > 0 && attempts >= max)) return fail(e)
    const delay = backoffFor(job.backoff, attempts, o.backoff ?? 0), at = unix(now())
    // DatabaseJob::release — صفٌّ جديدٌ بالحمولة نفسها والمحاولات، لا تعديلُ القديم؛ والقفلُ الفريد يبقى
    await x.tx(async () => { await drop(x, id); await x.q('insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) values ($1, $2, null, $3, $4, $5)', [row.queue, attempts, at + delay, at, row.payload]) })
    return { id, name: job.name, result: 'released', delay, error: e.message }
  }
}
