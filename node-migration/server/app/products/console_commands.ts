/**
 * C13 — ‎images:optimize‎ المجدول: ‎--apply‎ (نسخُ الصور القديمة بالدور بين المتاجر) و‎--backlog‎ (ما رُفع والخادمُ مشغول)، ومفتاحا ‎--halt‎ و‎--resume‎.
 * صنعُ النسخة وحالُها وبوّابتُها عند C14 (products/support/image_store.ts). لا يُمحى أصلٌ ولا يُبدَّل مرجع.
 * وما سوى ذلك (الجرد والنقل والتراجع والاستدراك) أدواتٌ بيدٍ لا يشغّلها المجدول: تبقى لـLaravel وتُرفض هنا بصوت.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { constants, setPriority } from 'node:os'
import { gate, make, needs, State, type Hold, type Made } from './support/image_store.js'
import { sideOf } from './support/images.js'
import { now, unix } from '../console/clock.js'
import { cachePrefix, env, type Ctx, type Row } from '../console/ctx.js'
import { command, FAILED, OK, type Def, type Input } from '../console/define.js'
import { acquireLock, releaseLock } from '../console/laravel_queue.js'
import { diskPath } from '../console/support/files.js'

const ATTEMPTS = 3, LIVE = ['products.image', 'product_images.path', 'categories.card_image', 'settings.value'], FOLDERS = ['products', 'website', 'logos', 'covers', 'avatars']
const FILE = /(products|website(?:\\?\/)\d+|logos|covers|avatars)(?:\\?\/)([A-Za-z0-9_-]{16,}\.(?:jpe?g|png|webp|gif|avif)(?:\.w\d+\.webp)*)/gi
const pathsIn = (text: string) => [...new Set([...text.matchAll(FILE)].map((m) => `${m[1].replaceAll('\\', '')}/${m[2]}`))]
const isVariant = (p: string) => /\.w\d+\.webp$/.test(p)
const mb = (bytes: number) => (bytes / 1048576).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB'
const rest = () => new Promise((done) => setTimeout(done, Math.max(0, Math.trunc(Number(env('IMAGES_BACKFILL_PAUSE_MS', '150'))))))
const log = (message: string, context: Row) => void process.stderr.write(JSON.stringify({ channel: 'images', message, ...context }) + '\n')
const business = (i: Input) => (i.value('business') === null ? null : Math.trunc(Number(i.value('business'))) || 0)

/** ImageReferences::live — كلُّ مسارِ صورةٍ يعرضه متجرٌ الآن، بترتيب أوّل ذكرٍ له */
async function live(x: Ctx, bid: number | null): Promise<string[]> {
  const out = new Set<string>()
  for (const at of LIVE) {
    const [table, column] = at.split('.')
    for (let after = 0; ; ) {
      const rows = await x.q(`select id, cast("${column}" as text) as v from "${table}" where id > $1 and "${column}" is not null ${bid === null ? '' : 'and business_id = $3'} and cast("${column}" as text) like any($2) order by id limit 1000`, [after, FOLDERS.map((f) => `%${f}%`), ...(bid === null ? [] : [bid])])
      for (const r of rows) for (const p of pathsIn(r.v)) out.add(p)
      if (rows.length < 1000) break
      after = rows.at(-1)!.id
    }
  }
  return [...out]
}
async function owned(x: Ctx, bid: number): Promise<Set<string>> {
  const rows = [...(await x.q('select image as p from products where business_id = $1 and image is not null', [bid])), ...(await x.q('select path as p from product_images where business_id = $1 and path is not null', [bid]))]
  const dir = diskPath('public', `website/${bid}`)
  return new Set([...rows.map((r) => r.p), ...(existsSync(dir) ? readdirSync(dir, { recursive: true }).map((f) => `website/${bid}/${f}`) : [])])
}
async function candidates(x: Ctx, bid: number | null): Promise<string[]> {
  const mine = bid === null ? null : await owned(x, bid)
  return (await live(x, bid)).filter((p) => sideOf(p) !== null && !isVariant(p) && (mine === null || mine.has(p)))
}
async function owners(x: Ctx): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  for (const [t, c] of [['products', 'image'], ['product_images', 'path']])
    for (const r of await x.q(`select business_id, "${c}" as p from "${t}" where "${c}" like 'products/%' order by id`)) if (!out.has(r.p)) out.set(r.p, Number(r.business_id))
  return out
}
function eligible(path: string, state: Row, retry: boolean): boolean {
  const was = state[path]
  if (was?.status === 'skipped' || (was?.status === 'failed' && Number(was.attempts ?? 0) >= ATTEMPTS && !retry)) return false
  const need = needs(path), skips: string[] = Object.values(was?.skips ?? [])
  return need !== null && (['display', 'mid', 'thumb'] as const).some((c) => need[c] && !skips.includes(c))
}
/** صورةٌ من كلّ متجرٍ بالدور، يبدأ بعد آخر متجرٍ خُدم */
async function* fair(x: Ctx, paths: string[], state: Row, bid: number | null, retry: boolean): AsyncGenerator<[string, number]> {
  const whose = bid === null ? await owners(x) : new Map<string, number>(), queues = new Map<number, string[]>()
  for (const p of paths) {
    const shop = bid ?? Number(/^website\/(\d+)\//.exec(p)?.[1] ?? whose.get(p) ?? 0)
    queues.set(shop, [...(queues.get(shop) ?? []), p])
  }
  const saved = await x.one('select value from cache where key = $1 and expiration > $2', [cachePrefix() + 'images:cursor', unix()])
  const after = Number(/^i:(-?\d+);$/.exec(saved?.value ?? '')?.[1] ?? 0), all = [...queues.keys()].sort((a, b) => a - b)
  let shops = [...all.filter((id) => id > after), ...all.filter((id) => id <= after)]
  while (shops.length) {
    for (const shop of [...shops]) {
      let path: string | undefined
      do path = queues.get(shop)!.shift(); while (path !== undefined && !eligible(path, state, retry))
      if (path === undefined) { shops = shops.filter((s) => s !== shop); continue }
      yield [path, shop]
    }
  }
}
function outcome(r: Made, attempts: number): Row | null {
  const skips = r.skips ?? []
  if (r.status === 'made' || r.status === 'ready') return skips.length ? { status: 'made', skips } : null
  if (r.status === 'skipped') return { status: 'skipped', reason: r.reason ?? null, ...(skips.length ? { skips } : {}) }
  return r.status === 'failed' ? { status: 'failed', reason: r.reason ?? null, attempts: attempts + 1 } : null
}
const made = (path: string): Promise<Made> => make(path).catch((e) => ({ status: 'failed', reason: 'exception: ' + [...String(e?.message ?? e)].slice(0, 140).join('') }))
const counts = (c: Record<string, number>) => Object.entries(c).map(([k, n]) => `${k}=${n}`).join('، ') || 'لا شيء'
const holdLine = (h: Hold) => `الآن ${h.value ?? 'لا يُقرأ'} والحدّ ${h.limit}`

async function apply(x: Ctx, i: Input, limit: number): Promise<number> {
  const started = Date.now(), bid = business(i), retry = i.flag('retry-failed'), first = State.all(), count: Record<string, number> = {}, shops = new Set<number>()
  let saved = 0, done = 0, last: number | null = null
  const paths = await candidates(x, bid)
  for await (const [path, shop] of fair(x, paths, first, bid, retry)) {
    if (done >= limit) break
    const why = await gate()
    if (why !== null) {
      count.paused = 1
      x.warn(`وقفت الدفعة قبل ${path}: ${why.reason} — ${holdLine(why)}. لم تُفكّ صورة، وتُعاد في الجولة التالية.`)
      log('images.batch_paused', { ...why, path })
      break
    }
    const r = await made(path)
    count[r.status] = (count[r.status] ?? 0) + 1
    done++; shops.add(shop); last = shop
    if (r.status === 'deferred') { x.warn(`وقفت الدفعة قبل فكّ ${path}: ${r.reason} — تُعاد في الجولة التالية.`); break }
    if (!(await State.put(path, outcome(r, Number(first[path]?.attempts ?? 0))))) { x.warn(`وقفت الدفعة: لم تُكتب حالُ ${path} — تُعاد في الجولة التالية.`); break }
    if (r.display) saved += (r.before ?? 0) - r.display
    await rest()
  }
  if (last !== null && bid === null)
    await x.q('insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration', [cachePrefix() + 'images:cursor', `i:${last};`, unix() + 315360000])
  const state = State.all(), left = paths.filter((p) => eligible(p, state, retry)).length, failed = Object.values(state).filter((s) => s?.status === 'failed').length
  x.info(`عولجت ${done} صورة: ${counts(count)}.`)
  x.line(`نسخُ العرض أخفُّ من أصولها بـ ${mb(saved)}. والأصولُ باقيةٌ كما هي.`)
  x.line(`بقي ${left} صورةً تنتظر، و${failed} فشلت (تُعاد حتى ${ATTEMPTS} مرّات، ثمّ بـ --retry-failed).`)
  log('images.batch', { mode: 'apply', done, shops: shops.size, left, ms: Date.now() - started, ...count })
  return count.failed ? FAILED : OK
}
/** ما فات قائمةَ الانتظار يُعرف من القرص: كلُّ مرشَّحٍ كُتب بعد العلَم ولا نسخَ له */
async function recoverMissed(x: Ctx, retry: boolean): Promise<number> {
  const missed = State.missed()
  if (missed === null) return 0
  const state = State.all(), waiting = State.waiting()
  let queued = 0
  for (const path of await candidates(x, null)) {
    const at = (() => { try { return Math.floor(statSync(diskPath('public', path)).mtimeMs / 1000) } catch { return null } })()
    if (path in waiting || at === null || at < missed.since || !eligible(path, state, retry)) continue
    if (!(await State.wait(path, 'recovered'))) { x.warn(`استُدرك ${queued} رفعًا وبقي غيرُه — قائمةُ الانتظار لا تتّسع الآن، وتُكمل الجولةُ التالية.`); return queued }
    queued++
  }
  log('images.recovered', { queued, since: missed.since, cleared: await State.recovered(missed.count) })
  return queued
}
async function backlog(x: Ctx, i: Input, limit: number): Promise<number> {
  const started = Date.now(), count: Record<string, number> = {}, recovered = await recoverMissed(x, i.flag('retry-failed'))
  let done = 0
  for (const path of Object.keys(State.waiting())) {
    if (done >= limit) break
    const why = await gate()
    if (why !== null) { count.paused = 1; x.warn(`وقفت الدفعة قبل ${path}: ${why.reason} — تنتظر الجولة التالية.`); log('images.batch_paused', { ...why, path }); break }
    const r = await made(path)
    count[r.status] = (count[r.status] ?? 0) + 1
    done++
    if (r.status === 'deferred') break
    if (r.status === 'failed') {
      const attempts = await State.retried(path, String(r.reason ?? ''))
      if (attempts === null) { x.warn(`وقفت الدفعة: لم تُكتب محاولةُ ${path} — تُعاد في الجولة التالية.`); break }
      if (attempts < ATTEMPTS) continue
    }
    const row = outcome(r, ATTEMPTS - 1)
    if ((row !== null && !(await State.put(path, row))) || !(await State.release(path))) { x.warn(`وقفت الدفعة: لم تُكتب حالُ ${path} — تُعاد في الجولة التالية.`); break }
    await rest()
  }
  const left = Object.keys(State.waiting()).length
  x.info(`عولجت ${done} صورة مرفوعة: ${counts(count)}. وتنتظر ${left}.${recovered > 0 ? ` واستُدرك ${recovered} رفعًا فات انتظارُه.` : ''}`)
  log('images.batch', { mode: 'backlog', done, shops: 0, left, ms: Date.now() - started, ...count })
  return count.failed ? FAILED : OK
}
async function toggle(x: Ctx, halt: boolean): Promise<number> {
  const key = cachePrefix() + 'images:halt', at = now().toFormat("yyyy-MM-dd'T'HH:mm:ssZZ")
  if (halt) await x.q('insert into cache (key, value, expiration) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, expiration = excluded.expiration', [key, `s:${at.length}:"${at}";`, unix() + 315360000])
  else await x.q('delete from cache where key = $1', [key])
  log(halt ? 'images.halted' : 'images.resumed', {})
  x.info(halt ? 'أُوقفت معالجةُ الصور: الجولاتُ تقف قبل الصورة التالية، والرفعُ يحفظ الأصلَ وتنتظر نسخُه. أعدها بـ --resume.' : 'عادت معالجةُ الصور — وما انتظر يُصنع في الجولة التالية.')
  return OK
}

const imagesOptimize = command({
  name: 'images:optimize',
  description: 'صنعُ نسخ الصور الأخفّ تدريجيًّا دون محو أيّ أصل (--apply و--backlog)',
  options: [{ name: 'apply', description: 'يصنع نسخ دفعةٍ من الصور القائمة' }, { name: 'backlog', description: 'يصنع نسخ الصور المرفوعة التي تنتظر — بلا جردٍ ولا مسح' }, { name: 'limit', value: true, description: 'كم صورةً في الدفعة' }, { name: 'business', value: true, description: 'متجرٌ بعينه' }, { name: 'retry-failed', description: 'يعيد ما فشل ثلاثًا' }, { name: 'halt', description: 'يوقف كلَّ معالجةٍ للصور قبل الصورة التالية — الجولات والرفع' }, { name: 'resume', description: 'يعيد معالجة الصور بعد --halt' }],
  async run(x, i) {
    if (i.flag('halt') || i.flag('resume')) return toggle(x, i.flag('halt'))
    if (!i.flag('apply') && !i.flag('backlog')) { x.error('images:optimize: الجردُ ونقلُ المراجع لم يُنقلا إلى Node — يُشغَّلان من Laravel. هنا ‎--apply و--backlog و--halt و--resume‎.'); return FAILED }
    const lock = { query: async (t: string, v?: any[]) => ({ rows: await x.q(t, v ?? []) }) }, owner = await acquireLock(lock, 'images:optimize', 3600)
    if (owner === null) { x.error('جولةٌ أخرى تعمل الآن — لا تُعالج الصور مرّتين معًا.'); return FAILED }
    try {
      // يُخلي الخادمَ لغيره: أدنى أولويّةٍ للمعالج والقرص — حين يكون وحدَه في عمليّته؛ والمجدولُ لا تُخفض أولويّتُه معه
      if (process.argv.includes('images:optimize')) {
      try { setPriority(0, constants.priority.PRIORITY_LOW) } catch { /* لا يُمنح */ }
      if (existsSync('/usr/bin/ionice')) spawnSync('/usr/bin/ionice', ['-c3', '-p', String(process.pid)], { stdio: 'ignore' })
      }
      const limit = Math.max(1, Math.trunc(Number(i.value('limit') ?? 50)) || 0)
      return i.flag('backlog') ? await backlog(x, i, limit) : await apply(x, i, limit)
    } finally { await releaseLock(lock, 'images:optimize', owner) }
  },
})
/** يقرؤها console/state.ts */
export const COMMANDS: Def[] = [imagesOptimize]
