/**
 * C3 — دلالاتُ عامل Laravel على جدول `jobs` لمهمّةٍ واحدة (queue:work --once): الأخذ، والمحاولات، والتراجعُ المحسوب، والفشلُ في failed_jobs، وتحريرُ القفل الفريد.
 * معرَّفةٌ ومبرهنةٌ لا أكثر: لا شيء يناديها في التشغيل، وعاملُ Laravel هو المالك (قرار المالك 2026-12-22).
 * ولا تأخذ إلّا صفًّا لمهمّةٍ لها معالجٌ هنا (`handlers`) — فلا تخطف من Laravel ما لا تعرفه.
 */
import type { Ctx } from './ctx.js'
import { env } from './ctx.js'
import { now, unix } from './clock.js'
import { type Parsed, parsePayload, releaseLock } from './laravel_queue.js'

export type Handler = { handle: (x: Ctx, job: Parsed) => Promise<void>; failed?: (x: Ctx, job: Parsed, e: Error) => Promise<void> }
export type Options = { queues?: string[]; tries?: number; backoff?: number; retryAfter?: number; connection?: string }
export type Outcome = { id: number; name: string; result: 'done' | 'released' | 'failed'; delay?: number; error?: string } | null

/** Illuminate\Queue\MaxAttemptsExceededException */
export class MaxAttempts extends Error { phpClass = 'Illuminate\\Queue\\MaxAttemptsExceededException' }

/** Worker::calculateBackoff — ما للمحاولة هذه، وآخرُ القائمة لما بعدها */
export const backoffFor = (list: number[] | null, attempts: number, fallback = 0): number => { const l = list ?? [fallback]; return Math.trunc(l[attempts - 1] ?? l[l.length - 1]) }

/** DatabaseQueue::pop لكلّ طابورٍ بترتيبه: المتاحُ، أو المأخوذُ الذي انقضت مهلتُه، تحت FOR UPDATE SKIP LOCKED */
async function reserve(x: Ctx, names: string[], o: Options) {
  const at = unix(now())
  for (const queue of o.queues ?? ['default']) {
    const row = await x.tx(async () => {
      const r = await x.one(`select * from jobs where queue = $1 and ((reserved_at is null and available_at <= $2) or reserved_at <= $3) and payload::json->>'displayName' = any($4) order by id asc limit 1 for update skip locked`,
        [queue, at, at - (o.retryAfter ?? Number(env('DB_QUEUE_RETRY_AFTER', '90'))), names])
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
  const unlock = async () => { if (job.uniqueKey) await releaseLock({ query: async (t, v) => ({ rows: await x.q(t, v) }) }, job.uniqueKey) }
  const fail = async (e: any): Promise<Outcome> => {
    await drop(x, id); await unlock()
    let error = e
    try { await handler.failed?.(x, job, e) } catch (second) { error = second }
    await x.q('insert into failed_jobs (uuid, connection, queue, payload, exception, failed_at) values ($1, $2, $3, $4, $5, $6)',
      [job.uuid, o.connection ?? env('QUEUE_CONNECTION', 'database'), row.queue, row.payload, `${e.phpClass ?? e.name}: ${e.message} in ${e.stack ?? 'node'}`, now().toFormat('yyyy-MM-dd HH:mm:ss')])
    if (error !== e) x.report(error)
    return { id, name: job.name, result: 'failed', error: e.message }
  }
  // محاولاتٌ نفدت قبل أن يبدأ: عاملٌ مات وهو يحملها
  if (max !== 0 && attempts > max) return fail(new MaxAttempts(`${job.name} has been attempted too many times.`))
  try {
    await handler.handle(x, job)
    await unlock(); await drop(x, id)
    return { id, name: job.name, result: 'done' }
  } catch (e: any) {
    x.report(e, { job: job.name, attempts })
    if (max > 0 && attempts >= max) return fail(e)
    const delay = backoffFor(job.backoff, attempts, o.backoff ?? 0), at = unix(now())
    // DatabaseJob::release — صفٌّ جديدٌ بالحمولة نفسها والمحاولات، لا تعديلُ القديم؛ والقفلُ الفريد يبقى
    await x.tx(async () => { await drop(x, id); await x.q('insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) values ($1, $2, null, $3, $4, $5)', [row.queue, attempts, at + delay, at, row.payload]) })
    return { id, name: job.name, result: 'released', delay, error: e.message }
  }
}
