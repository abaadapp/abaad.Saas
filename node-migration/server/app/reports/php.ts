/** C2 — سلوك PHP الذي تعتمد عليه خدمات التقارير: التاريخ بلا منطقة (ساعة مسقط)، التقريب، المقارنة، __() بمعاملاتها. */
import { roundN } from '../t5/round.js'
import { tr } from '../t5/lang.js'
import { phpTrim } from '../t5/php.js'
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
export const Y = (x: T) => new Date(x).getUTCFullYear()
export const M = (x: T) => new Date(x).getUTCMonth() + 1
export const D = (x: T) => new Date(x).getUTCDate()
export const dow = (x: T) => new Date(x).getUTCDay()
export const ymd = (x: T) => `${String(Y(x)).padStart(4, '0')}-${p2(M(x))}-${p2(D(x))}`
export const ym = (x: T) => ymd(x).slice(0, 7)
export const his = (x: T) => new Date(x).toISOString().slice(11, 19)
export const stamp = (x: T) => `${ymd(x)} ${his(x)}`
export const iso8601 = (x: T) => `${ymd(x)}T${his(x)}+04:00`
export const startOfDay = (x: T): T => Math.floor(x / DAY) * DAY
export const endOfDay = (x: T): T => startOfDay(x) + DAY - 1
export const startOfMonth = (x: T): T => at(Y(x), M(x), 1)
export const startOfYear = (x: T): T => at(Y(x), 1, 1)
/** startOfWeek(SUNDAY) */
export const startOfWeek = (x: T): T => startOfDay(x) - dow(x) * DAY
export const addDays = (x: T, n: number): T => x + n * DAY
/** addMonths بلا فيض: اليوم يُقصّ على آخر الشهر */
export const addMonths = (x: T, n: number): T => {
  const k = Y(x) * 12 + (M(x) - 1) + n
  const y = Math.floor(k / 12)
  const m = (k % 12) + 1
  return at(y, m, Math.min(D(x), daysIn(y, m))) + (x - startOfDay(x))
}
export const daysIn = (y: number, m: number) => new Date(at(y, m + 1, 0)).getUTCDate()
export const endOfMonth = (x: T): T => addMonths(startOfMonth(x), 1) - 1
/** عددُ الأشهر بين أوّلَي شهرين */
export const monthsBetween = (a: T, b: T) => (Y(b) - Y(a)) * 12 + M(b) - M(a)

export type Locale = 'ar' | 'en'
export const monthName = (l: Locale, x: T) => C.CAL[l].F[M(x) - 1]
export const fY = (l: Locale, x: T) => `${monthName(l, x)} ${Y(x)}`
export const jFY = (l: Locale, x: T) => `${D(x)} ${monthName(l, x)} ${Y(x)}`
export const ljF = (l: Locale, x: T) => `${C.CAL[l].l[dow(x)]} ${D(x)} ${monthName(l, x)}`
export const dayShort = (l: Locale, x: T) => C.CAL[l].D[dow(x)]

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
  s !== null && s !== undefined && phpTrim(s) !== ''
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
