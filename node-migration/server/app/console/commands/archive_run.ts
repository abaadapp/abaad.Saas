import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { command, FAILED, OK, type Def } from '../define.js'
import type { Ctx, Row } from '../ctx.js'
import { APP_TZ, DateTime, day, now, parse, stamp, unix } from '../clock.js'
import { activity } from '../support/activity.js'
import { deleteFile, diskPath } from '../support/files.js'
import { buildBusinessArchive, push } from '../laravel_queue.js'

type Type = 'monthly' | 'weekly'
type Period = { type: Type; start: DateTime }
const PENDING = 'بانتظار', READY = 'جاهز', FAIL = 'فشل', EXPIRED = 'منتهي', MODEL = 'App\\Models\\BusinessArchive'
const VERSION = 1

// ── Archive\Period ──
const next = (p: Period) => p.start.plus(p.type === 'weekly' ? { days: 7 } : { months: 1 })
const closed = (p: Period) => next(p) <= now()
/** الأسبوع بترقيم ISO: ‎2026-W01‎، والشهر ‎2026-01‎ */
const key = (p: Period) => p.start.toFormat(p.type === 'weekly' ? "kkkk-'W'WW" : 'yyyy-MM')
const weekStart = (d: DateTime) => d.startOf('day').minus({ days: d.weekday - 1 })
const previous = (type: Type): Period => (type === 'weekly' ? { type, start: weekStart(now()).minus({ days: 7 }) } : { type, start: now().startOf('month').minus({ months: 1 }) })
/** ما كُتب بيدٍ: ‎--month=YYYY-MM‎ أو ‎--week=YYYY-MM-DD‎ (يومٌ في الأسبوع؛ واليومُ الزائد يفيض كما في PHP) */
function asked(type: Type, raw: string): Period | null {
  const m = type === 'weekly' ? /^(\d{4})-(\d{2})-(\d{2})\n?$/.exec(raw) : /^(\d{4})-(\d{1,2})\n?$/.exec(raw)
  if (!m) return null
  const month = Number(m[2]), dom = Number(m[3] ?? 1)
  if (month > 12 || dom > 31 || (type === 'monthly' && month < 1)) return null
  const at = DateTime.fromObject({ year: Number(m[1]), month: 1, day: 1 }, { zone: APP_TZ }).plus({ months: month - 1 }).plus({ days: dom - 1 })
  return { type, start: type === 'weekly' ? weekStart(at) : at }
}

// ── Archive\Policy ──
async function flag(x: Ctx, name: string): Promise<boolean> {
  const v = (await x.one('select value from settings where business_id is null and key = $1 limit 1', [name]))?.value ?? null
  return v === null || v === '' ? true : /^\s*(1|true|on|yes)\s*$/i.test(v)
}
const enabledFor = async (x: Ctx, type: Type) => (await flag(x, 'archive_enabled')) && (type === 'monthly' || (await flag(x, 'archive_weekly_enabled')))

const pushBuild = (x: Ctx, id: number) => push({ query: async (t, v) => { const r = await x.exec(t, v); return { rows: r.rows, rowCount: r.count } } }, buildBusinessArchive(id))
/** Archives::request — صفٌّ واحدٌ لكلّ متجرٍ وفترة (فهرسٌ فريد)؛ والفاشلُ وحدَه يُعاد. true = طُلب أو ينتظر */
async function request(x: Ctx, bid: number, p: Period): Promise<boolean> {
  const find = () => x.one('select * from business_archives where business_id = $1 and archive_type = $2 and period_start = $3 limit 1', [bid, p.type, day(p.start)])
  const old = await find()
  if (old) {
    if (old.status !== FAIL) return old.status === PENDING
    await x.update('business_archives', old, { status: PENDING, failure_reason: null, started_at: null, completed_at: null }, { started_at: 'datetime', completed_at: 'datetime' })
    await pushBuild(x, Number(old.id))
    return true
  }
  let row: Row
  try {
    row = await x.insert('business_archives', { business_id: bid, archive_type: p.type, period_start: day(p.start), period_end: day(next(p).minus({ days: 1 })), status: PENDING, archive_version: VERSION, generated_by: null })
  } catch (e) {
    const raced = await find()
    if (!raced) throw e
    return raced.status === PENDING
  }
  await activity(x, 'backup', x.__('طُلب أرشيف بيانات :period', { period: key(p) }), { business_id: bid, subject_type: MODEL, subject_id: Number(row.id) })
  await pushBuild(x, Number(row.id))
  return true
}
/** Archives::prune — ملفُّ ما انتهت مدّتُه يُحذف وصفُّه يبقى «منتهيًا». قرصٌ بعيدٌ لا يصل إليه Node: يُترك صفُّه كما هو لـLaravel */
async function prune(x: Ctx): Promise<number> {
  let gone = 0
  for (const a of await x.q('select * from business_archives where status = $1 and expires_at is not null and expires_at <= $2', [READY, stamp()])) {
    if (a.storage_path && a.storage_disk) {
      const disk = ({ local: 'private', public: 'public' } as const)[a.storage_disk as string]
      if (!disk) { x.report(new Error(`archive disk not reachable from Node: ${a.storage_disk}`), { archive: Number(a.id) }); continue }
      try { deleteFile(disk, a.storage_path) } catch { continue }
    }
    await x.update('business_archives', a, { status: EXPIRED, storage_path: null, file_size: null, checksum: null })
    await activity(x, 'backup', x.__('انتهت مدّة أرشيف :period وحُذف ملفّه', { period: key({ type: a.archive_type, start: parse(a.period_start) }) }), { business_id: Number(a.business_id), subject_type: MODEL, subject_id: Number(a.id) })
    gone++
  }
  return gone
}
/** Archives::sweepWorkspaces — مساحةُ عملٍ تركها بناءٌ مات قبل يومٍ أو أكثر */
function sweep(): number {
  const root = diskPath('private', 'archive-workspace'); let gone = 0
  if (!existsSync(root) || !statSync(root).isDirectory()) return 0
  for (const f of readdirSync(root)) {
    if (f.startsWith('.') || Math.floor(statSync(resolve(root, f)).mtimeMs / 1000) > unix(now().minus({ days: 1 }))) continue
    rmSync(resolve(root, f), { recursive: true, force: true }); gone++
  }
  return gone
}

const make = (type: Type, option: 'month' | 'week', description: string, hint: string): Def => command({
  name: `archive:${type}`, description,
  options: [{ name: 'business', value: true, description: 'معرّف متجر محدّد (اختياري)' }, { name: option, value: true, description: hint }],
  async run(x, input) {
    const weekly = type === 'weekly', say = (w: string, m: string) => x.__(weekly ? w : m)
    if (!(await enabledFor(x, type))) { x.warn(say('الأرشيف الأسبوعي مُطفأ في إعدادات المنصّة — لم يُطلب شيء.', 'الأرشيف الشهري مُطفأ في إعدادات المنصّة — لم يُطلب شيء.')); return OK }
    const raw = (input.value(option) ?? '').trim(), period = raw === '' ? previous(type) : asked(type, raw)
    if (!period) { x.error(say('صيغةُ الأسبوع غير صحيحة — استعمل YYYY-MM-DD ليومٍ فيه.', 'صيغةُ الشهر غير صحيحة — استعمل YYYY-MM.')); return FAILED }
    if (!closed(period)) { x.error(say('لا يُؤرشَف إلّا أسبوعٌ انتهى — الأسبوعُ الجاري لم ينتهِ بعد.', 'لا يُؤرشَف إلّا شهرٌ انتهى — الشهرُ الجاري لم ينتهِ بعد.')); return FAILED }
    const only = input.value('business'), all = only && only !== '0' ? await x.q('select id, name from businesses where id = $1', [only]) : await x.q('select id, name from businesses')
    if (!all.length) { x.warn(x.__('لا توجد متاجر.')); return OK }
    let queued = 0, skipped = 0, failed = 0
    for (const b of all) {
      try { if (await request(x, Number(b.id), period)) { x.line(`  ✓ ${b.name} → ${key(period)}`); queued++ } else skipped++ } catch (e: any) { failed++; x.line(`  <fg=red>✗</> ${b.name} — ${e.message}`) }
    }
    const pruned = await prune(x), swept = sweep()
    x.newLine()
    x.info(x.__('طُلب :queued أرشيفًا، وتُرك :skipped قائمًا.', { queued, skipped }))
    if (pruned) x.line('  ' + x.__('حُذف :n أرشيفًا انتهت مدّته.', { n: pruned }))
    if (swept) x.line('  ' + x.__('نُظّفت :n مساحة عملٍ متروكة.', { n: swept }))
    if (failed) { x.error(x.__('فشل :n متجرًا — راجع الأسباب أعلاه.', { n: failed })); return FAILED }
    return OK
  },
})
export const archiveMonthly = make('monthly', 'month', 'طلبُ أرشيف الشهر المنقضي لكل المتاجر — يُبنى في الطابور', 'شهرٌ بعينه بصيغة YYYY-MM (افتراضيًّا: الشهر المنقضي)')
export const archiveWeekly = make('weekly', 'week', 'طلبُ أرشيف الأسبوع المنقضي لكل المتاجر — يُبنى في الطابور', 'يومٌ في الأسبوع المطلوب بصيغة YYYY-MM-DD (افتراضيًّا: الأسبوع المنقضي)')
