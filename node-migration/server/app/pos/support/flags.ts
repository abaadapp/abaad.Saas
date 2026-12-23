/** C5 — CustomerFlags: تنبيهُ العميل وعيدُ ميلاده وملاحظتُه، بإذن إعدادات المتجر. ومعه TillCustomers */
import { db } from '../../t4/env.js'
import { all } from '../../settings/rows.js'
import { appNow } from '../../reports/context.js'
import { at, DAY, daysIn, filled, int, startOfDay, Y, type T } from '../../reports/php.js'
import { C } from '../constants.js'
import { json } from './json.js'
import { xxh128 } from './xxh128.js'

const F = C.FLAGS
export type Settings = Record<string, string | null>
export const settings = async (bid: number, on: { query: typeof db.query } = db): Promise<Settings> =>
  Object.fromEntries((await on.query('select value, key from settings where business_id = $1 and key = any($2)', [bid, [...F.TOGGLES, F.BIRTHDAY_DAYS]])).rows.map((r: any) => [r.key, r.value]))
export const isOn = (s: Settings, key: string) => (s[key] ?? '1') !== '0'

export type Flagged = { notes: string | null; alert_type: string | null; alert_reason: string | null; birth_day: number | null; birth_month: number | null; birth_year?: number | null }
export function daysToBirthday(c: Flagged, today: T): number | null {
  if (c.birth_day === null || c.birth_month === null) return null
  const occurrence = (y: number) => at(y, Number(c.birth_month), Math.min(Number(c.birth_day), daysIn(y, Number(c.birth_month))))
  const day = startOfDay(today)
  let next = occurrence(Y(day))
  if (next < day) next = occurrence(Y(day) + 1)
  return Math.trunc((next - day) / DAY)
}
export function context(c: Flagged, s: Settings, today: T = appNow()) {
  let alert: { type: string; reason: string } | null = null
  if (isOn(s, F.ALERTS) && (F.ALERT_TYPES as unknown[]).includes(c.alert_type))
    alert = { type: c.alert_type === F.BLOCK && !isOn(s, F.BLOCKING) ? F.WARNING : c.alert_type!, reason: String(c.alert_reason ?? '') }
  let birthday: number | null = null
  if (isOn(s, F.BIRTHDAYS) && isOn(s, F.BIRTHDAY_POS)) {
    const days = daysToBirthday(c, today)
    const window = Math.max(0, Math.min(F.MAX_REMINDER_DAYS, int(Number.parseInt(String(s[F.BIRTHDAY_DAYS] ?? F.DEFAULT_REMINDER_DAYS), 10) || 0)))
    if (days !== null && days <= window) birthday = days
  }
  return { alert, birthday_in: birthday, note: isOn(s, F.NOTES_IN_POS) && filled(c.notes) ? c.notes : null }
}

// ── TillCustomers: زبائنُ الصندوق في الجهاز، تُزامَن ببصمةِ كلّ دلو ──
export async function tillRows(bid: number, id: string | null = null): Promise<Record<string, any>[]> {
  const s = await settings(bid)
  const rows = await all(
    `select id, name, name_en, phone, points, language, notes, alert_type, alert_reason, birth_day, birth_month, birth_year from customers
      where business_id = $1 and deleted_at is null${id === null ? '' : ' and id = $2'} order by id`,
    id === null ? [bid] : [bid, id]
  )
  return rows.map((c) => {
    const row: Record<string, any> = { id: Number(c.id), name: String(c.name ?? '') }
    if (filled(c.name_en)) row.name_en = c.name_en
    if (filled(c.phone)) row.phone = c.phone
    if (Number(c.points ?? 0) !== 0) row.points = Number(c.points)
    if (filled(c.language)) row.language = c.language
    if (filled(c.notes) || filled(c.alert_type) || c.birth_day !== null) {
      const x = context(c as Flagged, s)
      if (x.alert !== null || x.birthday_in !== null || x.note !== null) row.context = x
    }
    return row
  })
}
export const bucketHash = (rows: unknown[]) => xxh128(json(rows, { unicode: true, slashes: true })).slice(0, 16)
/** مصفوفةُ PHP بمفاتيح صحيحة مرتّبة: قائمةٌ إن بدأت من صفرٍ بلا فجوة، وكائنٌ وإلّا (والفارغةُ []) */
export const intKeyed = <V>(m: Map<number, V>): V[] | Record<string, V> => {
  const keys = [...m.keys()].sort((a, b) => a - b)
  return keys.every((k, i) => k === i) ? keys.map((k) => m.get(k)!) : Object.fromEntries(keys.map((k) => [String(k), m.get(k)!]))
}
export function sync(rows: Record<string, any>[], have: Map<number, string>) {
  const grouped = new Map<number, Record<string, any>[]>()
  for (const r of rows) {
    const b = r.id % C.CUSTOMER_BUCKETS
    if (grouped.has(b)) grouped.get(b)!.push(r)
    else grouped.set(b, [r])
  }
  const buckets = new Map([...grouped].map(([b, list]) => [b, bucketHash(list)]))
  const send = new Map([...grouped].filter(([b]) => have.get(b) !== buckets.get(b)))
  return { buckets: intKeyed(buckets), rows: intKeyed(send), count: rows.length }
}
