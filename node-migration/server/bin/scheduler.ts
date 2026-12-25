/**
 * مجدولُ Node (بديلُ ‎schedule:run‎ كلَّ دقيقة). **مطفأٌ في الأصل**: لا يعمل إلّا ما سُمّي في SCHEDULE_OWNED_BY_NODE (أسماءٌ بفواصل، أو ‎*‎ للكلّ)، والباقي لـLaravel.
 *   node bin/scheduler.js           يبقى يعمل        node bin/scheduler.js once     ما يحلّ في هذه الدقيقة ثمّ يخرج        list     ما يملكه
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { db } from '../app/t4/env.js'
import { localOnly, outboundAllowed } from '../app/console/local_only.js'
import { withCtx } from '../app/console/ctx.js'
import { APP_TZ, now, type DateTime } from '../app/console/clock.js'
import { known } from '../app/console/run.js'
import { assertSharedLocks, dueAt, ownedByNode, runOwned, type Entry } from '../app/console/schedule.js'
import { sweepSessions } from '../app/console/sessions.js'
import { WHEN } from '../app/console/when.js'

localOnly()
const log = (level: string, message: string, more = {}) => process.stdout.write(JSON.stringify({ level, at: now().toISO(), message, ...more }) + '\n')
const owned = ownedByNode(), missing = owned.filter((e) => !known(e.command.split(' ')[0])).map((e) => e.command), mine = owned.filter((e) => !missing.includes(e.command))
const mode = process.argv[2] ?? 'loop'
if (mode === 'list') { console.log(JSON.stringify({ owned: mine.map((e) => `${e.cron}  ${e.command}`), not_ported: missing }, null, 2)); await db.end(); process.exit(0) }
if (missing.length) log('warning', 'not ported to Node; nobody runs them here', { commands: missing })
if (!mine.length) { log('info', 'SCHEDULE_OWNED_BY_NODE is empty: the scheduler stays off'); await db.end(); process.exit(0) }
assertSharedLocks()

const extension = import.meta.filename.endsWith('.ts') ? 'ts' : 'js', running = new Set<Promise<unknown>>()
/** كلُّ أمرٍ في عمليّته كما يفعل Laravel: ما سقط منها لا يُسقط المجدول، وذاكرتُها تعود معها */
const child = (e: Entry) => new Promise<void>((done) => {
  const started = Date.now(), p = spawn(process.execPath, [...process.execArgv, fileURLToPath(new URL(`./command.${extension}`, import.meta.url)), ...e.command.split(' ')], { stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  let tail = ''
  for (const s of [p.stdout, p.stderr]) s.setEncoding('utf8').on('data', (d: string) => (tail = (tail + d).slice(-2000)))
  p.on('error', (x) => { log('error', 'could not start', { command: e.command, error: x.message }); done() })
  p.on('close', (code, signal) => { log(code === 0 ? 'info' : 'error', 'ran', { command: e.command, code, signal, ms: Date.now() - started, output: tail.trim() }); done() })
})
const q = { query: async (t: string, v?: any[]) => db.query(t, v) }
async function one(e: Entry, t: DateTime): Promise<void> {
  try {
    if (e.when) { let yes = false; await withCtx(async (x) => { yes = await WHEN[e.when!](x); return 0 }); if (!yes) return }
    const how = await runOwned(q, e, t, () => child(e), mine)
    if (how !== 'ran') log('info', 'skipped', { command: e.command, why: how })
  } catch (x: any) { log('error', 'schedule entry failed', { command: e.command, error: String(x?.message ?? x) }) }
}
const keep = <T>(p: Promise<T>) => { running.add(p); void p.finally(() => running.delete(p)); return p }
/** ما حلّ في الدقيقة بترتيب التعريف: الأماميُّ واحدًا بعد واحد، والخلفيُّ لا يُنتظر */
async function tick(t: DateTime): Promise<void> {
  for (const e of dueAt(t).filter((x) => mine.includes(x))) { const p = keep(one(e, t)); if (!e.background) await p }
  await sweepSessions(q)
}
log('info', 'scheduler on', { entries: mine.length, zone: APP_TZ, outbound: outboundAllowed() ? 'allowed' : 'local only' })
let stop = false, timer: NodeJS.Timeout | undefined
const finish = async () => { await Promise.allSettled([...running]); log('info', 'scheduler off'); await db.end(); process.exit(0) }
if (mode === 'once') { await tick(now().startOf('minute')); await finish() }
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { if (stop) return; stop = true; clearTimeout(timer); void finish() })
let last = now().startOf('minute').toMillis()
const next = () => {
  if (stop) return
  const t = now().startOf('minute')
  if (t.toMillis() > last) { last = t.toMillis(); void keep(tick(t)) } // الدقيقةُ لا تُعاد، وما فات أثناء توقّفٍ لا يُستدرك — كما في cron
  timer = setTimeout(next, 60_000 - (Date.now() % 60_000) + 50)
}
timer = setTimeout(next, 60_000 - (Date.now() % 60_000) + 50)
