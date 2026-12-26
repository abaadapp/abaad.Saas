/**
 * C3 — عاملُ الطابور لخادم الاختبار المستقلّ: `node ace node:worker` يعمل حتّى يُوقَف. نظيرُ queue:work في deploy/abaad-queue.service.example (الطوابيرُ وترتيبُها والمحاولاتُ والمهلة).
 * مطفأٌ ما لم يُكتب ABAAD_NODE_WORKER، ويرفضه guard.ts على الإنتاج. قيمتاه:
 *   alone   العاملُ الوحيدُ على القاعدة (خادمُ الاختبار): يأخذ المهامَّ الطويلة كذلك. وقفلٌ في القاعدة يمنع عاملَ Node ثانيًا
 *   beside  بجوار عاملٍ آخر: يترك ما مهلتُه تبلغ مهلةَ إعادة الأخذ
 * مهمّةٌ جاوزت مهلتَها تُنهي العمليّة (كما في Laravel) فيعيدها systemd؛ ومهمّةٌ لا يملكها أحدٌ هنا تبقى في الطابور ويُقال سببُها مرّة.
 */
import { db, withCtx } from './ctx.js'
import { assertTestServer, say, stopper } from './guard.js'
import { assertSharedLocks, deployHolds } from './schedule.js'
import { useConfiguredTransport } from './mail.js'
import { processNext } from './queue_worker.js'
import { room } from './room.js'
import { handlers, jobRefusal } from './state.js'

const QUEUES = ['whatsapp', 'default'], SLEEP = 3000, LOCK = 0x43334a42 // «C3JB»
export async function serve(o: { sleep?: number } = {}): Promise<void> {
  const s = stopper(); let mode = ''
  room(8) // قفلُ الجلسة، والمهمّةُ ووصلتاها
  await withCtx(async (x) => { mode = await assertTestServer(x, 'ABAAD_NODE_WORKER', ['alone', 'beside']); return 0 })
  assertSharedLocks() // و`queue:pause` صفٌّ في الكاش نفسِه: في مخزنٍ آخر لا يراه Node
  const guard = await db.connect() // قفلُ الجلسة يبقى ما بقيت الوصلة، ويسقط بموت العمليّة
  try {
    if (!(await guard.query('select pg_try_advisory_lock($1) as got', [LOCK])).rows[0].got) throw new Error('another Node worker is running on this database')
    const mailer = await useConfiguredTransport(), mine = await handlers(), told = new Set<string>()
    say('worker started', { mode, takes: Object.keys(mine), mailer })
    let held = false
    while (!s.stopped()) {
      // نشرٌ يبدّل الكود: لا مهمّةَ جديدة حتى يُحذف الملفّ. و`queue:pause` يوقف كذلك، ويُقرأ عند كلّ سحب (queue_worker.ts)
      if (deployHolds() !== held) say((held = !held) ? 'held: a deploy is swapping the code' : 'the deploy is over')
      if (held) { await s.wait(o.sleep ?? SLEEP); continue }
      const box: { r: Awaited<ReturnType<typeof processNext>> } = { r: null }
      try { await withCtx(async (x) => { box.r = await processNext(x, mine, { queues: QUEUES, tries: 3, backoff: 10, beside: mode === 'beside' }); return 0 }) } catch (e: any) { say('worker error', { error: String(e?.message ?? e).slice(0, 500) }); await s.wait(o.sleep ?? SLEEP); continue }
      if (box.r) { say('job', { ...box.r }); continue }
      for (const { name } of (await db.query("select distinct payload::json->>'displayName' as name from jobs where reserved_at is null")).rows) if (!mine[name] && !told.has(name)) { told.add(name); say('left in the queue', { name, why: await jobRefusal(name) }) }
      await s.wait(o.sleep ?? SLEEP)
    }
    say('worker stopped')
  } finally { guard.release(true) }
}
