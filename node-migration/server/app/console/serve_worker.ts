/**
 * C3 — عاملُ الطابور: `node ace node:worker` يعمل حتّى يُوقَف. نظيرُ queue:work في deploy/abaad-queue.service.example (الطوابيرُ وترتيبُها والمحاولاتُ والمهلة).
 * مطفأٌ ما لم يُكتب ABAAD_NODE_WORKER، وعلى الإنتاج بابٌ ثانٍ مغلقٌ (guard.ts). قيمتاه:
 *   alone   العاملُ الوحيدُ على القاعدة (خادمُ الاختبار): يأخذ المهامَّ الطويلة كذلك. وقفلٌ في القاعدة يمنع عاملَ Node ثانيًا
 *   beside  بجوار عاملٍ آخر: يترك ما مهلتُه تبلغ مهلةَ إعادة الأخذ
 * مهمّةٌ جاوزت مهلتَها تُنهي العمليّة (كما في Laravel) فيعيدها systemd؛ ومهمّةٌ لا يملكها أحدٌ هنا تبقى في الطابور ويُقال سببُها مرّة.
 */
import { db, withCtx } from './ctx.js'
import { fenced } from './fence.js'
import { assertMayRun, reach, say, stopper } from './guard.js'
import { assertSharedLocks, deployHolds } from './schedule.js'
import { useConfiguredTransport } from './mail.js'
import { processNext } from './queue_worker.js'
import { room } from './room.js'
import { handlers, jobRefusal } from './state.js'

const QUEUES = ['whatsapp', 'default'], SLEEP = 3000, LOCK = 0x43334a42 // «C3JB»
export const WORKER_ROOM = 8 // قفلُ الجلسة، والمهمّةُ ووصلتاها
/** كم يُنتظر أن تفرغ مهمّةٌ قُطعت قبل أن يُطلب إنهاءُ العمليّة */
const SETTLE = 30000
/** `restart`: العمليّةُ لا تُقتل عند انقضاء المهلة لأنّ المجدولَ يعمل فيها. تُقطع المهمّةُ وحدَها، فإن لم تفرغ بعدها يُنادى ولا تُؤخذ مهمّةٌ أخرى */
export type WorkOptions = { sleep?: number; settle?: number; restart?: () => void }
/** حلقةُ العامل حتّى الإيقاف، تحت قفلٍ في القاعدة يمنع عاملَ Node ثانيًا */
export async function work(s: ReturnType<typeof stopper>, mode: string, started: (takes: string[]) => void, o: WorkOptions = {}): Promise<void> {
  const guard = await db.connect() // قفلُ الجلسة يبقى ما بقيت الوصلة، ويسقط بموت العمليّة
  try {
    if (!(await guard.query('select pg_try_advisory_lock($1) as got', [LOCK])).rows[0].got) throw new Error('another Node worker is running on this database')
    const mine = await handlers(), told = new Set<string>(); let held = false
    started(Object.keys(mine))
    while (!s.stopped()) {
      // نشرٌ يبدّل الكود: لا مهمّةَ جديدة حتى يُحذف الملفّ. و`queue:pause` يوقف كذلك، ويُقرأ عند كلّ سحب (queue_worker.ts)
      if (deployHolds() !== held) say((held = !held) ? 'held: a deploy is swapping the code' : 'the deploy is over')
      if (held) { await s.wait(o.sleep ?? SLEEP); continue }
      const box: { r: Awaited<ReturnType<typeof processNext>> } = { r: null }
      let late = (_code: number, _name: string) => {}; const cut = new Promise<string>((r) => { late = (_code, name) => r(name) })
      let over = false
      const run = fenced((stop) => withCtx(async (x) => { box.r = await processNext(x, mine, { queues: QUEUES, tries: 3, backoff: 10, beside: mode === 'beside', cut: () => { over = true; stop() }, ...(o.restart ? { kill: late } : {}) }); return 0 }))
      try {
        await Promise.race([run.catch(() => {}), cut])
        // المقطوعةُ قد تفرغ قبل أن يُكتب فشلُها: يُنتظر ما يُكتب عنها، لا هي
        if (!over) await run
        else {
          say('job', { name: await cut, result: 'cut at its time limit' })
          if (!(await Promise.race([run.then(() => true, () => true), new Promise<boolean>((r) => setTimeout(() => r(false), o.settle ?? SETTLE).unref())]))) { say('worker stopped: the job that was cut has not ended'); return o.restart!() }
          continue
        }
      } catch (e: any) { say('worker error', { error: String(e?.message ?? e).slice(0, 500) }); await s.wait(o.sleep ?? SLEEP); continue }
      if (box.r) { say('job', { ...box.r }); continue }
      for (const { name } of (await db.query("select distinct payload::json->>'displayName' as name from jobs where reserved_at is null")).rows) if (!mine[name] && !told.has(name)) { told.add(name); say('left in the queue', { name, why: await jobRefusal(name) }) }
      await s.wait(o.sleep ?? SLEEP)
    }
    say('worker stopped')
  } finally { guard.release(true) }
}
export async function serve(o: WorkOptions = {}): Promise<void> {
  const s = stopper(); let mode = '', production = false
  room(WORKER_ROOM)
  await withCtx(async (x) => { const g = await assertMayRun(x, { ABAAD_NODE_WORKER: ['alone', 'beside'] }); mode = g.on.ABAAD_NODE_WORKER; production = g.production; return 0 })
  assertSharedLocks() // و`queue:pause` صفٌّ في الكاش نفسِه: في مخزنٍ آخر لا يراه Node
  const mailer = await useConfiguredTransport()
  await work(s, mode, (takes) => say('worker started', { mode, takes, ...reach(production, mailer) }), o)
}
