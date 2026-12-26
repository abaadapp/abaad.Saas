/**
 * C3 — مجدولُ Node لخادم الاختبار المستقلّ: `node ace node:schedule` يعمل حتّى يُوقَف. نظيرُ سطر cron و`schedule:run` كلَّ دقيقة.
 * مطفأٌ ما لم يُكتب ABAAD_NODE_SCHEDULER=on، ويرفضه guard.ts على الإنتاج. وكلُّ تشغيلةٍ تمرّ بـrunOwned: الملكيّة، والنشر، والمطالبةُ بالموعد، والتداخل.
 * كلُّ دقيقةٍ مستقلّة (كما تبدأ cron عمليّةً جديدة): أمرٌ طال لا يؤخّر دقائقَ بعده. وما فات والخادمُ متوقّفٌ لا يُستدرك، كما عند Laravel.
 */
import { APP_TZ, type DateTime, now } from './clock.js'
import { type Ctx, db, withCtx } from './ctx.js'
import type { Def, Input } from './define.js'
import { assertTestServer, say, stopper } from './guard.js'
import { acquireLock } from './laravel_queue.js'
import { useConfiguredTransport } from './mail.js'
import { room, turns } from './room.js'
import { type Entry, SCHEDULE, assertSharedLocks, deployHolds, dueAt, runOwned } from './schedule.js'
import { sweepSessions } from './sweep.js'
import { commands, nameOf, refusal, whenPasses } from './state.js'

// أربعةُ أوامرَ معًا على الأكثر عبر الدقائق كلِّها، ولكلٍّ أربعُ وصلات، وأربعٌ للمطالبات
const AT_ONCE = 4, turn = turns(AT_ONCE)
room(AT_ONCE * 4 + 4)

/** سطرُ الجدول ← مدخلُ الأمر */
export function inputOf(def: Def, command: string): Input {
  const flags: Record<string, string | true> = {}
  for (const a of command.split(' ').slice(1)) {
    const m = /^--([\w-]+)(?:=(.*))?$/.exec(a), o = m && (def.options ?? []).find((v) => v.name === m[1])
    if (!m || !o || Boolean(o.value) !== (m[2] !== undefined)) throw new Error(`${command}: unknown option ${a}`)
    flags[m[1]] = m[2] ?? true
  }
  return { flag: (n) => flags[n] === true, value: (n) => (typeof flags[n] === 'string' ? (flags[n] as string) : null), arg: () => null }
}
/** ما يملكه هذا الخادمُ من الجدول، وما يُرفض وسببُه */
export async function plan(): Promise<{ owned: Entry[]; refused: [string, string][] }> {
  const owned: Entry[] = [], refused: [string, string][] = []
  for (const e of SCHEDULE) { const why = await refusal(e); if (why === null) owned.push(e); else refused.push([e.command, why]) }
  return { owned, refused }
}
async function one(e: Entry, t: DateTime, owned: Entry[]): Promise<void> {
  const t0 = Date.now()
  try {
    // الشرطُ قبل المطالبة، كما في schedule:run (filtersPass ثمّ onOneServer)
    let pass = false; await withCtx(async (x) => { pass = await whenPasses(x, e); return 0 })
    if (!pass) return
    const def = (await commands()).find((d) => d.name === nameOf(e.command))!; let code = 0, out = ''
    const r = await runOwned(db, e, t, async () => { code = await withCtx((x: Ctx) => def.run(x, inputOf(def, e.command)), (s) => { out += s }) }, owned)
    say('schedule', { due: t.toFormat('yyyy-MM-dd HH:mm'), command: e.command, result: r, ...(r === 'ran' ? { exit: code, ms: Date.now() - t0, last: out.trim().split('\n').at(-1)?.slice(0, 200) } : {}) })
  } catch (error: any) { say('schedule', { due: t.toFormat('yyyy-MM-dd HH:mm'), command: e.command, result: 'error', error: String(error?.message ?? error).slice(0, 500) }) }
}
/** ما حلّ في دقيقةٍ واحدة: بترتيب الجدول واحدًا بعد واحد، وما وُسم «في الخلفيّة» لا يُنتظر */
export async function minute(t: DateTime, owned: Entry[], stopped: () => boolean = () => false): Promise<void> {
  // نشرٌ يبدّل الكود: لا أمرَ ولا شرطٌ يُقرأ (بعضُها يسأل قاعدةً لم تُهاجَر بعد)، وتُسمّى المواعيدُ التي فاتت — كما في DeployHold. وما بدأ النشرُ في أثنائه يُسأل ثانيةً في runOwned
  if (deployHolds()) { const missed = dueAt(t).filter((e) => owned.includes(e)).map((e) => e.command); if (missed.length) say('held: a deploy is swapping the code', { due: t.toFormat('yyyy-MM-dd HH:mm'), missed }); return }
  const behind: Promise<void>[] = []
  // ليس من جدول Laravel (قرعةٌ هناك): كلَّ ساعةٍ عند الدقيقة 50، بمطالبةٍ كغيره فلا يكنس اثنان
  if (t.minute === 50 && (await acquireLock(db, 'node/sweep-sessions' + t.toFormat('HHmm'), 3600)) !== null) await withCtx(async (x) => { say('sweep', { sessions: await sweepSessions(x) }); return 0 }).catch((e) => say('sweep', { error: String(e?.message ?? e) }))
  for (const e of dueAt(t)) {
    if (stopped()) break
    if (!owned.includes(e)) continue
    const run = () => turn(async () => { if (!stopped()) await one(e, t, owned) })
    if (e.background) behind.push(run()); else await run()
  }
  await Promise.all(behind)
}
export async function serve(): Promise<void> {
  const s = stopper()
  await withCtx(async (x) => { await assertTestServer(x, 'ABAAD_NODE_SCHEDULER', ['on']); return 0 })
  assertSharedLocks()
  const mailer = await useConfiguredTransport(), { owned, refused } = await plan(), running = new Set<Promise<void>>()
  say('scheduler started', { runs: owned.length, refused: Object.fromEntries(refused), mailer })
  while (!s.stopped()) {
    const next = now().setZone(APP_TZ).startOf('minute').plus({ minutes: 1 }); await s.wait(next.toMillis() - now().toMillis())
    if (s.stopped()) break
    // المنبّهُ قد يسبق بأجزاء: الموعدُ هو الدقيقةُ المقصودة لا الساعةُ عند الاستيقاظ — إلّا إن تأخّر أكثرَ من دقيقة (جهازٌ نام) فتُترك الفائتة
    if (now().toMillis() - next.toMillis() >= 60000) { say('schedule', { due: next.toFormat('yyyy-MM-dd HH:mm'), result: 'missed' }); continue }
    const p: Promise<void> = minute(next, owned, s.stopped).finally(() => running.delete(p)); running.add(p)
  }
  say('scheduler stopping', { waitingFor: running.size }); await Promise.all(running); say('scheduler stopped')
}
