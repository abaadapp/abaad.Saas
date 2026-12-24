/** C14 — SeasonCycle وSeasonReminder: دورةُ الموسم الجارية وماضيه وتصحيحاتُه، ومتى يحلّ تذكيرُه. الهجريُّ من C2 ‏(reports/seasons.ts) */
import { fromGregorian, toGregorian } from '../../reports/seasons.js'
import { addDays, at, D, DAY, daysIn, M, parse, startOfDay, Y, ymd, type T } from '../../reports/php.js'
import type { Row } from './db.js'

/** الآن بساعة التطبيق، بكسر الثانية */
export const clock = (): T => Date.now() + 4 * 3600 * 1000
export const today = (): T => startOfDay(clock())
export type Cycle = { from: T; to: T; key: string; cycle: string; overridden: boolean }
const isHijri = (s: Row) => s.repeats && s.calendar === 'hijri'
const make = (from: T, to: T, cycle: string, overridden: boolean): Cycle => ({ from, to, key: ymd(from), cycle, overridden })
const anchor = (s: Row) => make(parse(s.starts_at), parse(s.ends_at), String(Y(parse(s.starts_at))), false)

function forCycle(s: Row, year: number): Cycle {
  const fix = s.cycle_overrides?.[String(year)]
  if (fix?.starts_at && fix.ends_at) {
    const from = parse(fix.starts_at), to = parse(fix.ends_at)
    if (to >= from) return make(from, to, String(year), true)
  }
  const hijri = isHijri(s)
  const part = (t: T) => (hijri ? fromGregorian(t) : { month: M(t), day: D(t) })
  const a = part(parse(s.starts_at)), b = part(parse(s.ends_at))
  const on = (y: number, m: number, d: number) => (hijri ? toGregorian(y, m, d) : at(y, m, Math.min(d, daysIn(y, m))))
  const crosses = b.month < a.month || (b.month === a.month && b.day < a.day)
  return make(on(year, a.month, a.day), on(year + (crosses ? 1 : 0), b.month, b.day), String(year), false)
}
const yearOf = (s: Row, t: T) => (isHijri(s) ? fromGregorian(t).year : Y(t))
/** SeasonCycle::current — الجارية، أو أقربُ قادمة، أو الأصل */
export function current(s: Row, day = today()): Cycle {
  if (!s.repeats) return anchor(s)
  const y = yearOf(s, day)
  const all = [y - 1, y, y + 1].map((n) => forCycle(s, n)).sort((a, b) => a.from - b.from)
  return all.find((w) => day >= w.from && day <= w.to) ?? all.find((w) => w.from > day) ?? anchor(s)
}
/** SeasonCycle::past — ما بدأ من دوراته، الأحدثُ أوّلًا */
export function past(s: Row, day = today()): Cycle[] {
  const out: Cycle[] = []
  for (let y = yearOf(s, parse(s.starts_at)); y <= yearOf(s, day) + 1; y++) {
    const w = forCycle(s, y)
    if (w.from <= day) out.unshift(w)
  }
  return out
}
export type Status = 'inactive' | 'upcoming' | 'ended' | 'active'
export function statusOf(s: Row, day = today()): Status {
  if (!s.active) return 'inactive'
  const w = current(s, day)
  return day < w.from ? 'upcoming' : day > w.to ? 'ended' : 'active'
}
export const daysBetween = (from: T, to: T) => Math.trunc((to - from) / DAY) + 0

// ───── التذكير ─────
export function dueAt(r: Row, s: Row): T | null {
  if (r.type === 'fixed') return r.remind_at === null ? null : parse(r.remind_at)
  return r.days_before === null ? null : addDays(current(s).from, -Number(r.days_before)) + 9 * 3600 * 1000
}
export const acknowledged = (r: Row, s: Row) => r.acknowledged_for !== null && r.acknowledged_for === ymd(current(s).from)
export function isDue(r: Row, s: Row): boolean {
  if (!r.active || !s.active) return false
  const due = dueAt(r, s)
  return due !== null && due <= clock() && !acknowledged(r, s)
}
