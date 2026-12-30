/**
 * C3 — مجدولُ Node: `node ace node:schedule` يعمل حتّى يُوقَف. نظيرُ سطر cron و`schedule:run` كلَّ دقيقة.
 * مطفأٌ ما لم يُكتب ABAAD_NODE_SCHEDULER=on، وعلى الإنتاج بابٌ ثانٍ مغلقٌ (guard.ts). وكلُّ تشغيلةٍ تمرّ بـrunOwned: الملكيّة، والنشر، والمطالبةُ بالموعد، والتداخل.
 * كلُّ دقيقةٍ مستقلّة (كما تبدأ cron عمليّةً جديدة): أمرٌ طال لا يؤخّر دقائقَ بعده. وما فات والخادمُ متوقّفٌ لا يُستدرك، كما عند Laravel.
 */
import { APP_TZ, type DateTime, now } from './clock.js'
import { type Ctx, db, env, withCtx } from './ctx.js'
import type { Def, Input } from './define.js'
import { assertMayRun, reach, say, stopper } from './guard.js'
import { acquireLock } from './laravel_queue.js'
import { useConfiguredTransport } from './mail.js'
import { room, turns } from './room.js'
import { type Entry, SCHEDULE, assertSharedLocks, deployHolds, dueAt, missedBefore, ownedByNode, ownsAll, runOwned } from './schedule.js'
import { sweepSessions } from './sweep.js'
import { commands, nameOf, refusal, whenPasses } from './state.js'

// أربعةُ أوامرَ معًا على الأكثر عبر الدقائق كلِّها، ولكلٍّ أربعُ وصلات، وأربعٌ للمطالبات
const AT_ONCE = 4, turn = turns(AT_ONCE)
export const SCHEDULE_ROOM = AT_ONCE * 4 + 4
room(SCHEDULE_ROOM)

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
  if (owned.length && t.minute === 50 && (await acquireLock(db, 'node/sweep-sessions' + t.toFormat('HHmm'), 3600)) !== null) await withCtx(async (x) => { say('sweep', { sessions: await sweepSessions(x) }); return 0 }).catch((e) => say('sweep', { error: String(e?.message ?? e) }))
  for (const e of dueAt(t)) {
    if (!owned.includes(e)) continue
    const run = () => turn(async () => { if (!stopped()) await one(e, t, owned) })
    if (e.background) behind.push(run()); else await run()
  }
  await Promise.all(behind)
}
/**
 * ما يملكه Node من الجدول. في الإنتاج: القائمةُ التي يقرؤها Laravel نفسُها (SCHEDULE_OWNED_BY_NODE، App\Support\ScheduleOwnership) ولا شيء سواها؛
 * اسمٌ مجهولٌ يردّها كلَّها، واسمٌ لا يستطيع Node تشغيلَه كذلك — فقد تخطّاه Laravel ولن يشغّله أحد. والفارغةُ لا تشغّل شيئًا.
 * وبعد Laravel لا قائمةَ يقرؤها أحد: ABAAD_NODE_SCHEDULE=all (schedule.ts ownsAll).
 * وعلى خادم الاختبار: كلُّ ما يستطيع، إلّا إن كُتبت قائمةٌ فتُتّبع. تُقرأ مرّةً عند البدء.
 */
export async function ownership(production: boolean): Promise<{ owned: Entry[]; refused: [string, string][] }> {
  const all = await plan(), given = ownsAll()
  if (given) return { owned: all.owned.filter((e) => !given.except.includes(e.command)), refused: [...all.refused, ...all.owned.filter((e) => given.except.includes(e.command)).map((e): [string, string] => [e.command, 'kept off by the owner'])] }
  if (!production && (env('SCHEDULE_OWNED_BY_NODE') ?? '').trim() === '') return all
  const owned = ownedByNode(), cannot = all.refused.filter(([c]) => owned.some((e) => e.command === c))
  if (cannot.length) throw new Error(`SCHEDULE_OWNED_BY_NODE names what Node does not run, so nobody would: ${cannot.map(([c, why]) => `${c} (${why})`).join('; ')}`)
  return { owned, refused: all.refused }
}
/** ABAAD_NODE_CATCH_UP: كم دقيقةً قبل البدء يُستدرك ما فات فيها. الأصلُ صفر، كما عند Laravel */
const CATCH_UP = Math.min(30, Math.max(0, Math.trunc(Number(process.env.ABAAD_NODE_CATCH_UP ?? 0)) || 0))
/** حلقةُ الدقائق حتّى الإيقاف. `running` ما يجري الآن منها */
export async function loop(s: ReturnType<typeof stopper>, owned: Entry[], running: Set<Promise<void>>): Promise<void> {
  const late = CATCH_UP ? missedBefore(now(), CATCH_UP, owned) : []
  if (late.length) { const p: Promise<void> = (async () => { for (const { entry, due } of late) await turn(async () => { if (!s.stopped()) await one(entry, due, owned) }) })().finally(() => running.delete(p)); running.add(p) }
  while (!s.stopped()) {
    const next = now().setZone(APP_TZ).startOf('minute').plus({ minutes: 1 }); await s.wait(next.toMillis() - now().toMillis())
    if (s.stopped()) break
    // المنبّهُ قد يسبق بأجزاء: الموعدُ هو الدقيقةُ المقصودة لا الساعةُ عند الاستيقاظ — إلّا إن تأخّر أكثرَ من دقيقة (جهازٌ نام) فتُترك الفائتة
    if (now().toMillis() - next.toMillis() >= 60000) { say('schedule', { due: next.toFormat('yyyy-MM-dd HH:mm'), result: 'missed' }); continue }
    const p: Promise<void> = minute(next, owned, s.stopped).finally(() => running.delete(p)); running.add(p)
  }
  say('scheduler stopping', { waitingFor: running.size }); await Promise.all(running); say('scheduler stopped')
}
export async function serve(): Promise<void> {
  const s = stopper(); let production = false
  await withCtx(async (x) => { ({ production } = await assertMayRun(x, { ABAAD_NODE_SCHEDULER: ['on'] })); return 0 })
  assertSharedLocks()
  const { owned, refused } = await ownership(production), mailer = await useConfiguredTransport()
  say('scheduler started', { runs: owned.length, ...(production ? { owned: owned.map((e) => e.command) } : {}), refused: Object.fromEntries(refused), ...reach(production, mailer) })
  await loop(s, owned, new Set())
}
