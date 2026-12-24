/** C10 — أرشيفُ بيانات المتجر: BusinessArchiveController وما يلزمه من Support\Archive (Period وPolicy وArchives). البناءُ نفسُه مهمّةٌ في الطابور */
import { inflateRawSync } from 'node:zlib'
import { DateTime } from 'luxon'
import { buildBusinessArchive, push } from '../console/laravel_queue.js'
import * as rules from '../core/validation/generated/admin_business_archive_controller.js'
import { jFY, fY, monthName, type Locale } from '../reports/php.js'
import { NOW } from '../settings/activity.js'
import * as P from '../settings/permissions.js'
import { first, idParam } from '../settings/rows.js'
import { NotPorted } from '../t3/sale.js'
import { db, K } from '../t4/env.js'
import { platform } from './config.js'
import { S } from './constants.js'
import { diskDownload, onDisk, readDisk } from './download.js'
import { abort, type Handler, type Web } from './web.js'

type Row = Record<string, any>
type Type = 'monthly' | 'weekly'
const { STATUS, MODEL, VERSION, GATED, FILES } = S.ARCHIVE

// ───── Period ─────
export type Period = { type: Type; start: DateTime }
export const periodOf = (type: Type, date: string): Period => {
  const day = DateTime.fromISO(date, { zone: K.APP_TZ }).startOf('day')
  return { type, start: type === 'weekly' ? day.minus({ days: day.weekday - 1 }) : day.startOf('month') }
}
const next = (p: Period) => p.start.plus(p.type === 'weekly' ? { days: 7 } : { months: 1 })
const lastDay = (p: Period) => next(p).minus({ days: 1 })
/** ‎2026-W01‎ بترقيم ISO، و‎2026-01‎ */
export const periodKey = (p: Period) =>
  p.start.toFormat(p.type === 'weekly' ? "kkkk-'W'WW" : 'yyyy-MM')
export function periodLabel(locale: Locale, p: Period): string {
  const t = (d: DateTime) => Date.UTC(d.year, d.month - 1, d.day)
  const from = p.start
  const to = lastDay(p)
  if (p.type === 'monthly') return fY(locale, t(from))
  const start =
    from.year !== to.year
      ? jFY(locale, t(from))
      : from.month !== to.month
        ? `${from.day} ${monthName(locale, t(from))}`
        : String(from.day)
  return `${start} – ${jFY(locale, t(to))}`
}

// ───── Policy ─────
export const flag = async (key: string) =>
  /^\s*(1|true|on|yes)\s*$/i.test((await platform(key, '1')) as string)
const enabledFor = async (type: Type) =>
  (await flag('archive_enabled')) && (type === 'monthly' || (await flag('archive_weekly_enabled')))

// ───── Archives::request ─────
class Refused extends Error {}
const find = (bid: number, p: Period) =>
  first(
    'select * from business_archives where business_id = $1 and archive_type = $2 and period_start = $3 limit 1',
    [bid, p.type, p.start.toISODate()]
  )
/** صفٌّ واحدٌ لكلّ متجرٍ وفترة: القائمُ يُردّ كما هو، والفاشلُ وحدَه يُعاد */
async function request(w: Web, p: Period): Promise<Row> {
  const weekly = p.type === 'weekly'
  const refuse = (week: string, month: string) => new Refused(w.t(weekly ? week : month))
  if (!(await enabledFor(p.type)))
    throw refuse(
      'الأرشيف الأسبوعي غير مفعّل في هذه المنصّة.',
      'الأرشيف الشهري غير مفعّل في هذه المنصّة.'
    )
  if (next(p) > DateTime.now())
    throw refuse(
      'لا يُؤرشَف إلّا أسبوعٌ انتهى — الأسبوعُ الجاري لم ينتهِ بعد.',
      'لا يُؤرشَف إلّا شهرٌ انتهى — الشهرُ الجاري لم ينتهِ بعد.'
    )
  const old = await find(w.bid, p)
  if (old) {
    if (old.status !== STATUS.FAILED) return old
    await db.query(
      `update business_archives set status = $2, failure_reason = null, started_at = null, completed_at = null, generated_by = $3, updated_at = ${NOW} where id = $1`,
      [old.id, STATUS.PENDING, w.user!.id]
    )
    w.wrote()
    await push(db, buildBusinessArchive(Number(old.id)))
    return { ...old, status: STATUS.PENDING }
  }
  const { rows } = await db.query(
    `insert into business_archives (business_id, archive_type, period_start, period_end, status, archive_version, generated_by, created_at, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, ${NOW}, ${NOW}) on conflict do nothing returning *`,
    [w.bid, p.type, p.start.toISODate(), lastDay(p).toISODate(), STATUS.PENDING, VERSION, w.user!.id]
  )
  if (!rows[0]) return (await find(w.bid, p))!
  const { id } = rows[0]
  w.wrote()
  await w.log('backup', w.t('طُلب أرشيف بيانات :period', { period: periodKey(p) }), {
    business_id: w.bid,
    subject_type: MODEL,
    subject_id: Number(id),
  })
  await push(db, buildBusinessArchive(Number(id)))
  return rows[0]
}
export const store: Handler = async (w) => {
  const data = await w.request.validateSet(rules.store())
  const danger = (msg: string) => ({ back: true as const, toast: { msg, type: 'danger' } })
  if (!(await flag('archive_manual_enabled')))
    return danger(w.t('الإنشاء اليدويّ للأرشيف مُطفأ في هذه المنصّة.'))
  const p = periodOf(data.type, data.period)
  try {
    const archive = await request(w, p)
    const period = periodLabel(w.locale as Locale, p)
    const msg =
      archive.status === STATUS.READY
        ? w.t('أرشيف :period جاهزٌ من قبل.', { period })
        : w.t('يُجهَّز أرشيف :period الآن — سيظهر «جاهز» حين يكتمل.', { period })
    return { back: true, toast: { msg, type: 'success' } }
  } catch (e) {
    if (e instanceof Refused) return danger(e.message)
    throw e
  }
}

// ───── التنزيل ─────
/** ملفٌّ واحدٌ من ZIP، من فهرسه في آخره */
export function zipEntry(zip: Buffer, name: string): Buffer | null {
  const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  if (end < 0) return null
  let at = zip.readUInt32LE(end + 16)
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const [method, size] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20)]
    const [n, extra, comment] = [28, 30, 32].map((o) => zip.readUInt16LE(at + o))
    if (zip.toString('utf8', at + 46, at + 46 + n) === name) {
      const local = zip.readUInt32LE(at + 42)
      const data = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
      const body = zip.subarray(data, data + size)
      return method === 0 ? body : inflateRawSync(body)
    }
    at += 46 + n + extra + comment
  }
  return null
}
function sheetsIn(path: string): string[] {
  try {
    const manifest = JSON.parse(String(zipEntry(readDisk(path), 'manifest.json')))
    return Object.keys(manifest?.sections ?? {})
  } catch {
    return [] // ملفٌّ لا يُفتح أو بلا بيان: كما في BusinessArchive::sheets
  }
}
/** BusinessArchive::withheldFrom — ورقةٌ في الملفّ (الرواتب) لا يقرؤها هذا المستخدم */
export function withheld(w: Pick<Web, 'user' | 'locale' | 't'>, path: string): string | null {
  const gated = GATED as Record<string, string>
  const lacking = Object.keys(gated).filter((sheet) => !P.may(w.user!, gated[sheet]))
  const sheet = lacking.length ? sheetsIn(path).find((s) => lacking.includes(s)) : undefined
  if (sheet === undefined) return null
  return w.t('يحوي :sheet — يُنزّله من يملك «:action».', {
    sheet: w.t((FILES as Record<string, string>)[sheet] ?? sheet),
    action: P.actionLabels(w.locale)[gated[sheet]] ?? gated[sheet],
  })
}
export const download: Handler = async (w) => {
  const row = await first(
    `select *, period_start::text as from_day, (expires_at is not null and expires_at < (now() at time zone '${K.APP_TZ}')) as gone
       from business_archives where business_id = $1 and id = $2`,
    [w.bid, idParam(w.http.params.archive)]
  )
  if (!row || row.status !== STATUS.READY || row.storage_path === null || row.gone) abort(404)
  const { storage_disk: disk, storage_path: path } = row!
  if ((disk ?? 'local') !== 'local') throw new NotPorted(`archive disk «${disk}»`)
  if (!onDisk(path)) abort(404)
  const reason = withheld(w, path)
  if (reason !== null) abort(403, reason)
  const period = periodKey(periodOf(row!.archive_type, row!.from_day))
  await w.log('backup', w.t('نزّل أرشيف بيانات :period', { period }), {
    business_id: Number(row!.business_id),
    subject_type: MODEL,
    subject_id: Number(row!.id),
  })
  return diskDownload(path, path.split('/').at(-1)!)
}
