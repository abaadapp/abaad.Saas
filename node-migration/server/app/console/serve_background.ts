/**
 * C3 — المجدولُ والعاملُ في عمليّةٍ واحدة: `node ace node:background`. نسخةٌ واحدةٌ من الكود في الذاكرة بدل اثنتين؛ والأمران المنفصلان باقيان.
 * كلُّ قاعدةٍ لكلٍّ منهما قائمةٌ كما هي: يلزمها المفتاحان معًا (ABAAD_NODE_SCHEDULER=on وABAAD_NODE_WORKER)، والحارسُ، وقفلُ الجلسة، وإمساكُ النشر، و`queue:pause`، وSIGTERM ينتظر الجاري منهما.
 *
 * ما يختلف: مهمّةٌ جاوزت مهلتَها. وحدَه العاملُ يُنهي عمليّتَه كما في Laravel؛ وهنا أمرٌ مجدولٌ قد يكون في وسطه، وقتلُه يضيّع موعدَه ويترك قفلَ تداخله إلى 24 ساعة.
 * فتُقطع المهمّةُ وحدَها (fence.ts) ويُكتب عنها ما يكتبه Laravel، ويكمل المجدولُ، ويأخذ العاملُ ما بعدها.
 * فإن لم تفرغ المهمّةُ المقطوعة في نصف دقيقة لا تُؤخذ مهمّةٌ أخرى، وتُنهى العمليّةُ (رمزُها 1، فيعيدها systemd) حين لا يجري أمرٌ مجدول وفي أوّل الدقيقة: العودةُ تسبق الموعدَ الذي يليها.
 */
import { now } from './clock.js'
import { db, withCtx } from './ctx.js'
import { assertMayRun, reach, say, stopper } from './guard.js'
import { useConfiguredTransport } from './mail.js'
import { room } from './room.js'
import { assertSharedLocks } from './schedule.js'
import { SCHEDULE_ROOM, loop, ownership } from './serve_schedule.js'
import { WORKER_ROOM, type WorkOptions, work } from './serve_worker.js'

/** الثواني من أوّل الدقيقة التي يجوز فيها الإنهاء: يبقى بعدها ما يكفي للبدء من جديد قبل الدقيقة التالية */
const SAFE = [2, 25]
export async function serve(o: Omit<WorkOptions, 'restart'> = {}): Promise<void> {
  const s = stopper(), running = new Set<Promise<void>>(); let mode = '', production = false
  room(SCHEDULE_ROOM + WORKER_ROOM)
  await withCtx(async (x) => { const g = await assertMayRun(x, { ABAAD_NODE_SCHEDULER: ['on'], ABAAD_NODE_WORKER: ['alone', 'beside'] }); mode = g.on.ABAAD_NODE_WORKER; production = g.production; return 0 })
  assertSharedLocks()
  const { owned, refused } = await ownership(production), mailer = await useConfiguredTransport()
  let ending: NodeJS.Timeout | null = null
  const restart = () => { ending = setInterval(() => { const second = now().second; if (running.size === 0 && second >= SAFE[0] && second <= SAFE[1]) { say('ending the process to start again'); process.exit(1) } }, 250) }
  // العاملُ أوّلًا: إن كان غيرُه يعمل سقط البدءُ كلُّه قبل أن يُشغَّل أمر
  let up: () => void = () => {}; const ready = new Promise<void>((r) => { up = r })
  const jobs = work(s, mode, (takes) => { say('worker started', { mode, takes, ...reach(production, mailer) }); up() }, { ...o, restart })
  await Promise.race([ready, jobs])
  say('scheduler started', { runs: owned.length, connections: (db as any).options.max, ...(production ? { owned: owned.map((e) => e.command) } : {}), refused: Object.fromEntries(refused) })
  // سقوطُ أحدهما يوقف الآخرَ بعد ما يجري فيه، ثمّ يُقال
  const both = [jobs, loop(s, owned, running)].map((p) => p.catch((e) => { s.stop(); throw e }))
  for (const r of await Promise.allSettled(both)) if (r.status === 'rejected') throw r.reason
  if (ending) process.exit(0) // أُوقف قبل أن يُعاد: مهمّةٌ مقطوعةٌ لم تفرغ لا تُنتظر
}
