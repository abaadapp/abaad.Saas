/** C2 — سلوك PHP الذي تعتمد عليه خدمات التقارير: التاريخ بلا منطقة (ساعة مسقط)، التقريب، المقارنة، __() بمعاملاتها. */
import { roundN } from '../t5/round.js'
import { tr } from '../t5/lang.js'
import { C } from './constants.js'

// ── الوقت: ميلّي ثانية «ساذجة» (ساعة التطبيق كأنّها UTC). مسقط بلا توقيتٍ صيفيّ، فالحساب عليها هو حساب Carbon نفسه.
export type T = number
export const DAY = 86400000
const p2 = (n: number) => String(n).padStart(2, '0')
export const at = (y: number, m: number, d: number, h = 0, i = 0, s = 0): T => {
  const x = new Date(0)
  x.setUTCFullYear(y, m - 1, d)
  x.setUTCHours(h, i, s, 0)
  return x.getTime()
}
export const parse = (s: string): T => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s)!
  return at(+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0))
}
export const Y = (t: T) => new Date(t).getUTCFullYear()
export const M = (t: T) => new Date(t).getUTCMonth() + 1
export const D = (t: T) => new Date(t).getUTCDate()
export const dow = (t: T) => new Date(t).getUTCDay()
export const ymd = (t: T) => `${String(Y(t)).padStart(4, '0')}-${p2(M(t))}-${p2(D(t))}`
export const ym = (t: T) => ymd(t).slice(0, 7)
export const his = (t: T) => new Date(t).toISOString().slice(11, 19)
export const stamp = (t: T) => `${ymd(t)} ${his(t)}`
export const iso8601 = (t: T) => `${ymd(t)}T${his(t)}+04:00`
export const startOfDay = (t: T): T => Math.floor(t / DAY) * DAY
export const endOfDay = (t: T): T => startOfDay(t) + DAY - 1
export const startOfMonth = (t: T): T => at(Y(t), M(t), 1)
export const startOfYear = (t: T): T => at(Y(t), 1, 1)
/** startOfWeek(SUNDAY) */
export const startOfWeek = (t: T): T => startOfDay(t) - dow(t) * DAY
export const addDays = (t: T, n: number): T => t + n * DAY
/** addMonths بلا فيض: اليوم يُقصّ على آخر الشهر */
export const addMonths = (t: T, n: number): T => {
  const k = Y(t) * 12 + (M(t) - 1) + n
  const y = Math.floor(k / 12)
  const m = (k % 12) + 1
  return at(y, m, Math.min(D(t), daysIn(y, m))) + (t - startOfDay(t))
}
export const daysIn = (y: number, m: number) => new Date(at(y, m + 1, 0)).getUTCDate()
export const endOfMonth = (t: T): T => addMonths(startOfMonth(t), 1) - 1
/** عددُ الأشهر بين أوّلَي شهرين */
export const monthsBetween = (a: T, b: T) => (Y(b) - Y(a)) * 12 + M(b) - M(a)

export type Locale = 'ar' | 'en'
export const monthName = (l: Locale, t: T) => C.CAL[l].F[M(t) - 1]
export const fY = (l: Locale, t: T) => `${monthName(l, t)} ${Y(t)}`
export const jFY = (l: Locale, t: T) => `${D(t)} ${monthName(l, t)} ${Y(t)}`
export const ljF = (l: Locale, t: T) => `${C.CAL[l].l[dow(t)]} ${D(t)} ${monthName(l, t)}`
export const dayShort = (l: Locale, t: T) => C.CAL[l].D[dow(t)]

// ── الأعداد
export const round = (x: number, n = 0) => roundN(x, n)
export const r3 = (x: number) => roundN(x, 3)
/** (float) على ما تعيده القاعدة: null ← 0، ونصٌّ عشريّ ← عدد */
export const fl = (v: unknown): number =>
  v === null || v === undefined || v === '' ? 0 : Number(v)
/** (int) على ما تعيده القاعدة */
export const int = (v: unknown): number => Math.trunc(fl(v))
export const sum = <A>(rows: readonly A[], f: (r: A) => number) =>
  rows.reduce((s, r) => s + f(r), 0)

/** filter_var($v, FILTER_VALIDATE_INT) — عددٌ أو false */
export function filterInt(v: unknown): number | false {
  const m = /^[ \t\n\r\v\f]*([+-]?(?:0|[1-9]\d*))[ \t\n\r\v\f]*$/.exec(String(v))
  if (!m) return false
  const b = BigInt(m[1])
  return b > 9223372036854775807n || b < -9223372036854775808n ? false : Number(b)
}
/** (int) على نصّ استعلام */
export function intOf(v: string): number {
  const m = /^[ \t\n\r\v\f]*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/.exec(v)
  const n = m ? Math.trunc(Number(m[1])) : 0
  return Number.isFinite(n) ? n : 0
}

const numeric = (s: string) =>
  /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(s)
/** $a <=> $b بين نصّين في PHP 8: عدديّان ← مقارنةٌ عدديّة، وإلّا بايتًا بايتًا */
export const spaceship = (a: string, b: string): number =>
  numeric(a) && numeric(b) ? Math.sign(Number(a) - Number(b)) : strcmp(a, b)
export const strcmp = (a: string, b: string): number =>
  Math.sign(Buffer.compare(Buffer.from(a), Buffer.from(b)))
/** Collection::filter() بلا دالّة: القيم «الصادقة» */
export const truthy = (v: unknown) =>
  !(v === null || v === undefined || v === '' || v === '0' || v === 0 || v === false)
/** filled() */
export const filled = (s: string | null | undefined): s is string =>
  s !== null && s !== undefined && s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '') !== ''
/** sortByDesc: مفتاحٌ عدديّ، ثابتٌ عند التعادل */
export const sortDesc = <A>(rows: readonly A[], key: (r: A) => number): A[] =>
  [...rows].sort((a, b) => key(b) - key(a))
/** مصفوفةُ PHP الترابطيّة الفارغة تُكتب [] في JSON */
export const assoc = (o: Record<string, any>) => (Object.keys(o).length ? o : [])

/** number_format($x, $n) */
export function numberFormat(x: number, n = 0): string {
  const r = round(x, n)
  const [w, f] = Math.abs(r).toFixed(n).split('.')
  return (r < 0 ? '-' : '') + w.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? '.' + f : '')
}

/** __($key, $replace) — كما في Translator::makeReplacements (strtr: الأطولُ أوّلًا ولا يُستبدل ما استُبدل) */
export function t(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const line = tr(locale, key)
  if (!vars) return line
  const map = new Map<string, string>()
  for (const [k, v] of Object.entries(vars)) {
    const s = String(v)
    map.set(':' + k[0].toUpperCase() + k.slice(1), s ? s[0].toUpperCase() + s.slice(1) : s)
    map.set(':' + k.toUpperCase(), s.toUpperCase())
    map.set(':' + k, s)
  }
  const keys = [...map.keys()].sort((a, b) => b.length - a.length)
  return line.replace(
    new RegExp(keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'),
    (m) => map.get(m)!
  )
}

/** abort(status, message) — وHttpException من الخدمات (422 لرابط فترةٍ غير صالح) */
export class Abort extends Error {
  status: number
  constructor(status: number, message = '') {
    super(message)
    this.status = status
  }
}
