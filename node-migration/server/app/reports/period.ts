/** ReportingPeriod — الفترةُ تُقرأ من الرابط مرّةً، ولكلٍّ حدّان [بداية، نهاية). دالّةً دالّة من app/Support/ReportingPeriod.php وفترات Demo. */
import { C } from './constants.js'
import {
  Abort,
  addDays,
  addMonths,
  at,
  D,
  daysIn,
  fY,
  iso8601,
  jFY,
  monthsBetween,
  parse,
  DAY,
  stamp,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  t,
  Y,
  ym,
  ymd,
  type Locale,
  type T,
} from './php.js'
import { q, type Ctx } from './context.js'
import { NONE, raw, sql, type Frag } from './sql.js'

export type Query = Record<string, unknown>
type Env = { now: T; locale: Locale }
const RANGES = C.RANGES as readonly string[]
const RELATIVE = ['yesterday', 'previous_week', 'previous_month', 'previous_year']
const MAX_MONTHS = 1200

export const rangeOf = (range: unknown, fallback = 'month'): string =>
  typeof range === 'string' && RANGES.includes(range) ? range : fallback
export const rangeStart = (range: string, now: T): T | null =>
  range === 'today'
    ? startOfDay(now)
    : range === 'week'
      ? startOfWeek(now)
      : range === 'year'
        ? startOfYear(now)
        : range === 'month'
          ? startOfMonth(now)
          : null
export function rangePrev(range: string, now: T): [T, T] | null {
  switch (range) {
    case 'today':
      return [startOfDay(now) - DAY, startOfDay(now)]
    case 'week':
      return [addDays(startOfWeek(now), -7), startOfWeek(now)]
    case 'year':
      return [at(Y(now) - 1, 1, 1), startOfYear(now)]
    case 'month':
      return [addMonths(startOfMonth(now), -1), startOfMonth(now)]
    default:
      return null
  }
}
const RANGE_NAMES: Record<string, string> = {
  today: 'اليوم',
  week: 'هذا الأسبوع',
  year: 'هذه السنة',
  all: 'كل الفترات',
  month: 'هذا الشهر',
}
export function rangeLabel(e: Env, range: unknown): string {
  const r = rangeOf(range)
  const start = rangeStart(r, e.now)
  return start === null
    ? t(e.locale, RANGE_NAMES[r])
    : `${t(e.locale, RANGE_NAMES[r])} (${ymd(start)} — ${ymd(e.now)})`
}

export class Period {
  private isDefault = false
  private e: Env
  readonly kind: string
  readonly preset: boolean
  readonly start: T | null
  readonly end: T | null
  readonly params: Record<string, string>
  private constructor(
    e: Env,
    kind: string,
    preset: boolean,
    start: T | null,
    end: T | null,
    params: Record<string, string>
  ) {
    this.e = e
    this.kind = kind
    this.preset = preset
    this.start = start
    this.end = end
    this.params = params
  }

  static preset(e: Env, range: unknown, fallback = 'month'): Period {
    const r = rangeOf(range, fallback)
    const n = e.now
    const end =
      r === 'today'
        ? startOfDay(n) + DAY
        : r === 'week'
          ? addDays(startOfWeek(n), 7)
          : r === 'month'
            ? addMonths(startOfMonth(n), 1)
            : r === 'year'
              ? at(Y(n) + 1, 1, 1)
              : null
    return new Period(e, r, true, rangeStart(r, n), end, { range: r })
  }

  static fromQuery(
    e: Env,
    query: Query,
    def: string | Period = 'month',
    legacy: string[] = []
  ): Period {
    const get = (k: string): string | null => {
      const v = query[k]
      if (typeof v !== 'string') return null
      const s = v.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
      return s === '' ? null : s
    }
    const kind = get('period')
    if (kind !== null) return Period.canonical(e, kind, get)
    if (legacy.includes('dates') && (get('from') !== null || get('to') !== null))
      return Period.custom(e, get('from'), get('to'), true)
    const month = get('month')
    if (legacy.includes('month') && month !== null)
      return month === 'all' ? Period.all(e) : Period.month(e, month)
    const range = get('range')
    if (range !== null) return Period.preset(e, range, def instanceof Period ? 'month' : def)
    if (def instanceof Period) {
      const r = new Period(def.e, def.kind, def.preset, def.start, def.end, def.params)
      r.isDefault = true
      return r
    }
    return Period.preset(e, def)
  }

  private static canonical(e: Env, kind: string, get: (k: string) => string | null): Period {
    const need = (k: string, why: string): string => get(k) ?? refuse(e, why)
    switch (kind) {
      case 'yesterday': {
        const s = startOfDay(e.now) - DAY
        return new Period(e, kind, false, s, s + DAY, { period: kind })
      }
      case 'previous_week': {
        const s = addDays(startOfWeek(e.now), -7)
        return new Period(e, kind, false, s, addDays(s, 7), { period: kind })
      }
      case 'previous_month': {
        const s = addMonths(startOfMonth(e.now), -1)
        return new Period(e, kind, false, s, addMonths(s, 1), { period: kind })
      }
      case 'previous_year': {
        const s = at(Y(e.now) - 1, 1, 1)
        return new Period(e, kind, false, s, at(Y(e.now), 1, 1), { period: kind })
      }
      case 'month':
        return Period.month(e, need('month', 'اختر الشهر.'))
      case 'month_range': {
        const a = need('month_from', 'اختر شهر البداية.')
        return Period.monthRange(e, a, need('month_to', 'اختر شهر النهاية.'))
      }
      case 'year':
        return Period.year(e, need('year', 'اختر السنة.'))
      case 'custom': {
        const a = need('from', 'اختر تاريخ البداية.')
        return Period.custom(e, a, need('to', 'اختر تاريخ النهاية.'))
      }
      case 'all':
        return Period.all(e)
      default:
        return refuse(e, 'نوع الفترة غير معروف.')
    }
  }
  static all(e: Env): Period {
    return new Period(e, 'all', false, null, null, { period: 'all' })
  }
  static month(e: Env, month: string): Period {
    const s = parseMonth(e, month)
    return new Period(e, 'month', false, s, addMonths(s, 1), { period: 'month', month: ym(s) })
  }
  static monthRange(e: Env, from: string, to: string): Period {
    const s = parseMonth(e, from)
    const last = parseMonth(e, to)
    if (s > last) refuse(e, 'شهر البداية بعد شهر النهاية.')
    if (monthsBetween(s, last) >= MAX_MONTHS) refuse(e, 'نطاق الأشهر أطول من المسموح.')
    return new Period(e, 'month_range', false, s, addMonths(last, 1), {
      period: 'month_range',
      month_from: ym(s),
      month_to: ym(last),
    })
  }
  static year(e: Env, year: string): Period {
    if (!/^\d{4}$/.test(year) || Number.parseInt(year) < 1970 || Number.parseInt(year) > 2999)
      refuse(e, 'السنة غير صالحة.')
    const y = Number.parseInt(year)
    return new Period(e, 'year', false, at(y, 1, 1), at(y + 1, 1, 1), { period: 'year', year })
  }
  static custom(e: Env, from: string | null, to: string | null, open = false): Period {
    if (!open && (from === null || to === null)) refuse(e, 'اختر تاريخي البداية والنهاية.')
    const s = from === null ? null : parseDate(e, from)
    const last = to === null ? null : parseDate(e, to)
    if (s !== null && last !== null && s > last) refuse(e, 'تاريخ البداية بعد تاريخ النهاية.')
    const params: Record<string, string> = {}
    if (!open) params.period = 'custom'
    if (s !== null) params.from = ymd(s)
    if (last !== null) params.to = ymd(last)
    return new Period(e, 'custom', false, s, last === null ? null : last + DAY, params)
  }

  /** حدّا العمود: الزرُّ السريع بالطابع كاملًا، وما سواه (أو عمودُ تاريخ) باليوم */
  bound(column: string, date = false): Frag {
    const f = date || !this.preset ? ymd : stamp
    return sql`${this.start === null ? NONE : sql` and ${raw(column)} >= ${f(this.start)}`}${this.end === null ? NONE : sql` and ${raw(column)} < ${f(this.end)}`}`
  }
  nextBoundary(): T | null {
    const n = this.e.now
    const key = this.preset || RELATIVE.includes(this.kind) ? this.kind : null
    if (key === null && this.isDefault && (this.start !== null || this.end !== null))
      return startOfDay(n) + DAY
    switch (key) {
      case 'today':
      case 'yesterday':
        return startOfDay(n) + DAY
      case 'week':
      case 'previous_week':
        return addDays(startOfWeek(n), 7)
      case 'month':
      case 'previous_month':
        return addMonths(startOfMonth(n), 1)
      case 'year':
      case 'previous_year':
        return at(Y(n) + 1, 1, 1)
      default:
        return null
    }
  }
  range(): string | null {
    return this.preset ? this.kind : null
  }
  fromDate(): string | null {
    return this.start === null ? null : ymd(this.start)
  }
  toDate(): string | null {
    if (this.preset) return this.start !== null ? ymd(this.e.now) : null
    if (this.end !== null) return ymd(this.end - DAY)
    return this.start !== null ? ymd(this.e.now) : null
  }
  previous(): [T, T] | null {
    if (this.preset) return rangePrev(this.kind, this.e.now)
    return this.start === null || this.end === null ? null : before(this.start, this.end)
  }
  label(): string {
    if (this.preset) return rangeLabel(this.e, this.kind)
    const l = this.e.locale
    const day = (x: T) => jFY(l, x)
    const month = (x: T) => fY(l, x)
    const s = this.start!
    const last = this.end === null ? null : this.end - DAY
    switch (this.kind) {
      case 'yesterday':
        return `${t(l, 'أمس')} (${day(s)})`
      case 'previous_week':
        return `${t(l, 'الأسبوع السابق')} (${day(s)} – ${day(last!)})`
      case 'previous_year':
        return `${t(l, 'السنة السابقة')} (${Y(s)})`
      case 'previous_month':
      case 'month':
        return month(s)
      case 'month_range': {
        const m = addMonths(this.end!, -1)
        return ym(s) === ym(m) ? month(s) : `${month(s)} – ${month(m)}`
      }
      case 'year':
        return String(Y(s))
      case 'custom':
        if (this.start !== null && last !== null)
          return s === last ? day(s) : `${day(s)} – ${day(last)}`
        if (this.start !== null) return t(l, 'من :date', { date: day(s) })
        if (last !== null) return t(l, 'حتى :date', { date: day(last) })
        return t(l, 'كل الفترات')
      default:
        return t(l, 'كل الفترات')
    }
  }
  fileParts(): string[] {
    if (this.preset) return [this.kind]
    const s = this.start!
    const last = () => ymd(this.end! - DAY)
    const p = this.params
    switch (this.kind) {
      case 'yesterday':
        return [ymd(s)]
      case 'previous_week':
        return [ymd(s), 'to', last()]
      case 'previous_year':
        return [String(Y(s))]
      case 'previous_month':
      case 'month':
        return [ym(s)]
      case 'month_range':
        return p.month_from === p.month_to ? [p.month_from] : [p.month_from, 'to', p.month_to]
      case 'year':
        return [p.year]
      case 'custom':
        return [this.fromDate() ?? 'start', 'to', this.end === null ? ymd(this.e.now) : last()]
      default:
        return [this.kind]
    }
  }
  toArray() {
    const n = this.nextBoundary()
    return {
      kind: this.kind,
      range: this.range(),
      label: this.label(),
      params: Object.keys(this.params).length ? this.params : [],
      from: this.fromDate(),
      to: this.toDate(),
      live: this.preset,
      next_boundary: n === null ? null : iso8601(n),
    }
  }
  async screen(c: Ctx, capabilities: Record<string, any>) {
    return { ...this.toArray(), capabilities, years: await years(c, this) }
  }
}

export function before(start: T, end: T): [T, T] {
  if (D(start) === 1 && D(end) === 1 && start === startOfDay(start) && end === startOfDay(end))
    return [addMonths(start, -monthsBetween(start, end)), start]
  return [start - Math.round((end - start) / DAY) * DAY, start]
}
function refuse(e: Env, message: string, vars?: Record<string, string>): never {
  throw new Abort(422, t(e.locale, message, vars))
}
function parseMonth(e: Env, month: string): T {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month)
  if (!m || +m[1] < 1970 || +m[1] > 2999)
    return refuse(e, 'الشهر غير صالح — المطلوب سنة وشهر مثل 2025-09.')
  return at(+m[1], +m[2], 1)
}
function parseDate(e: Env, date: string): T {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (
    !m ||
    +m[2] < 1 ||
    +m[2] > 12 ||
    +m[3] < 1 ||
    +m[3] > daysIn(+m[1], +m[2]) ||
    +m[1] < 1970 ||
    +m[1] > 2999
  )
    return refuse(e, 'التاريخ غير صالح: :date', { date: [...date].slice(0, 20).join('') })
  return at(+m[1], +m[2], +m[3])
}

/** ReportingPeriod::SOURCES — أقدمُ سنةٍ في سجلّات النشاط (بنطاقات النماذج: المحذوفُ ناعمًا لا يُقرأ، وسجلُّ المراجعة لصاحبه) */
async function firstYear(c: Ctx): Promise<number | null> {
  const src: [string, string, Frag?][] = [
    ['orders', 'ordered_at'],
    ['journal_entries', 'entry_date'],
    ['expenses', 'spent_at', raw(' and deleted_at is null')],
    ['transactions', 'occurred_at', raw(' and deleted_at is null')],
    ['supplier_invoices', 'issued_at'],
    ['bank_statement_lines', 'date'],
    ['purchase_orders', 'ordered_at'],
    ['stock_adjustments', 'adjusted_at'],
    ['activity_logs', 'created_at', activityScope(c)],
    ['inventory_movements', 'created_at'],
  ]
  const parts = src.map(
    ([tb, col, x]) =>
      sql`(select min(${raw(col)})::text from ${raw(tb)} where business_id = ${c.bid}${x ?? NONE})`
  )
  const r = await q(c, sql`select unnest(array[${parts.reduce((a, p) => sql`${a}, ${p}`)}]) as d`)
  const ys = r
    .map((x) => x.d)
    .filter((d) => d)
    .map((d) => Number(String(d).slice(0, 4)))
  return ys.length ? Math.min(...ys) : null
}
/** النطاقُ العامّ في ActivityLog: تنبيهاتُ مراجعة الصندوق لا يراها إلّا صاحبُ النشاط */
export const activityScope = (c: Ctx): Frag =>
  c.user === null ||
  c.user.role === 'super_admin' ||
  (c.user.role === 'admin' && !Array.isArray(c.user.permissions))
    ? NONE
    : sql` and (subject_type is null or subject_type <> ${C.STR.TILL_REVIEW})`

export async function years(c: Ctx, period: Period): Promise<number[]> {
  const now = Y(c.now)
  let first = Math.max(1970, Math.min((await firstYear(c)) ?? now, now))
  let last = now
  if (period.start !== null) {
    first = Math.min(first, Y(period.start))
    last = Math.max(last, period.end === null ? last : Y(period.end - 1000))
  }
  const out: number[] = []
  for (let y = last; y >= first; y--) out.push(y)
  return out
}
export { parse }
