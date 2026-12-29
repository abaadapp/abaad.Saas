/** C15 — Carbon بما تستعمله الأوراق. الزمنُ ميلّي ثانيةٍ ساذجة على ساعة مسقط (بلا توقيتٍ صيفيّ)، كما في reports/php.ts */
import { clock, ctx, testNow } from './ctx.js'
import { m, Named, num, PhpError, Unsupported } from './core.js'
import { diffForHumans } from '../t12/human.js'
const DAY = 86400000
const OFF = 4 * 3600 * 1000
const p2 = (n: number) => String(n).padStart(2, '0')
const EN_M = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const EN_D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const AR_M = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
]
const AR_D = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
export const mk = (y: number, mo: number, d: number, h = 0, i = 0, s = 0, ms = 0) => {
  const x = new Date(0)
  x.setUTCFullYear(y, mo - 1, d)
  x.setUTCHours(h, i, s, ms)
  return x.getTime()
}
const daysIn = (y: number, mo: number) => new Date(Date.UTC(y, mo, 0)).getUTCDate()
/** Carbon يتبع لغةَ التطبيق (LocaleUpdated) */
const carbonLocale = () => ctx().locale

/** ‎absolute: false‎ وسيطٌ مسمّى */
const absolute = (x: any): boolean => Boolean(x instanceof Named ? x.a.find(([k]) => k === 'absolute')?.[1] : x)
export class Carbon {
  static phpName = 'Carbon'
  static fqcn = 'Illuminate\\Support\\Carbon'
  static SUNDAY = 0
  static MONDAY = 1
  static TUESDAY = 2
  static WEDNESDAY = 3
  static THURSDAY = 4
  static FRIDAY = 5
  static SATURDAY = 6
  constructor(
    public t: number,
    public offset = OFF
  ) {}
  protected with(t: number): this {
    this.t = t
    return this
  }
  valueOf() {
    return this.t - this.offset
  }
  private get u() {
    return new Date(this.t)
  }
  static now(_z: any = null) {
    return new this(clock())
  }
  static today() {
    return new this(clock()).startOfDay()
  }
  /** ساعةُ هذا الطلب وحدَه — والدفترُ (console/clock) يسألها */
  static setTestNow(at: any = null): void {
    ctx().now = at === null || at === undefined ? null : Carbon.parse(at).t
  }
  static getTestNow() {
    const at = testNow()
    return at === null ? null : new this(at)
  }
  static parse(x: any, _tz: any = null): Carbon {
    if (x === null || x === undefined || x === '') return this.now()
    if (x instanceof Carbon) return new this(x.t, x.offset)
    if (typeof x === 'number') return new this(x * 1000 + OFF)
    const str = String(x).trim()
    const r =
      /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(
        str
      )
    if (r) {
      let t = mk(
        +r[1],
        +r[2],
        +(r[3] ?? 1),
        +(r[4] ?? 0),
        +(r[5] ?? 0),
        +(r[6] ?? 0),
        r[7] ? Math.trunc(+`0.${r[7]}` * 1000) : 0
      )
      if (r[8]) {
        const z =
          r[8] === 'Z'
            ? 0
            : (r[8][0] === '-' ? -1 : 1) *
              (+r[8].slice(1, 3) * 60 +
                +(r[8].slice(-2) === r[8].slice(1, 3) && r[8].length < 5 ? 0 : r[8].slice(-2))) *
              60000
        return new this(t, z)
      }
      return new this(t)
    }
    const words: Record<string, () => Carbon> = {
      now: () => this.now(),
      today: () => this.today(),
      yesterday: () => this.today().subDays(1),
      tomorrow: () => this.today().addDays(1),
    }
    if (words[str]) return words[str]()
    throw new PhpError('Carbon\\Exceptions\\InvalidFormatException', `Could not parse '${str}'`)
  }
  static instance(x: any): any {
    return this.parse(x)
  }
  /** ‎Carbon::hasFormat‎ لصيغة التاريخ وحدها (ما تسأل عنه البوّابة)؛ وغيرُها يُرمى */
  static hasFormat(v: any, f: any): boolean {
    if (f !== 'Y-m-d') throw new Unsupported(`Carbon.hasFormat: ${f}`)
    return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v))
  }
  static createFromFormat(f: string, x: any, _tz: any = null): Carbon | null {
    const names: string[] = []
    const tok: Record<string, string> = {
      Y: '(\\d{4})',
      m: '(\\d{2})',
      n: '(\\d{1,2})',
      d: '(\\d{2})',
      j: '(\\d{1,2})',
      H: '(\\d{2})',
      G: '(\\d{1,2})',
      i: '(\\d{2})',
      s: '(\\d{2})',
      P: '(Z|[+-]\\d{2}:?\\d{2})',
    }
    let rx = ''
    for (let k = 0; k < f.length; k++) {
      const c = f[k]
      if (c === '\\') rx += (f[++k] ?? '').replace(/[^A-Za-z0-9]/g, '\\$&')
      else if (tok[c]) {
        names.push(c)
        rx += tok[c]
      } else if (/[A-Za-z]/.test(c)) throw new Unsupported(`Carbon.createFromFormat: الرمز «${c}» في «${f}»`)
      else rx += c === '!' || c === '|' ? '' : c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    }
    const r = new RegExp(`^${rx}$`).exec(String(x))
    if (!r)
      throw new PhpError('InvalidArgumentException', 'Not enough data available to satisfy format')
    const g: Record<string, number> = {}
    let zone = OFF
    names.forEach((n, i) => {
      const z = r[i + 1]
      if (n === 'P') zone = z === 'Z' ? 0 : (z[0] === '-' ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(-2)) * 60000
      else g[n] = +r[i + 1]
    })
    const reset = /[!|]/.test(f)
    const now = new Date(clock())
    const time = 'H' in g || 'G' in g || 'i' in g || 's' in g
    const base = reset
      ? [1970, 1, 1, 0, 0, 0]
      : [
          now.getUTCFullYear(),
          now.getUTCMonth() + 1,
          now.getUTCDate(),
          time ? 0 : now.getUTCHours(),
          time ? 0 : now.getUTCMinutes(),
          time ? 0 : now.getUTCSeconds(),
        ]
    return new this(
      mk(
        g.Y ?? base[0],
        g.m ?? g.n ?? base[1],
        g.d ?? g.j ?? base[2],
        g.H ?? g.G ?? base[3],
        g.i ?? base[4],
        g.s ?? base[5]
      ),
      zone
    )
  }
  static createFromTimestamp(n: any) {
    return new this(num(n) * 1000 + OFF)
  }
  static create(y: any, mo: any = 1, d: any = 1, h: any = 0, i: any = 0, s: any = 0) {
    return new this(mk(num(y), num(mo), num(d), num(h), num(i), num(s)))
  }
  __get(k: string): any {
    const u = this.u
    return (
      {
        year: u.getUTCFullYear(),
        month: u.getUTCMonth() + 1,
        day: u.getUTCDate(),
        hour: u.getUTCHours(),
        minute: u.getUTCMinutes(),
        second: u.getUTCSeconds(),
        dayOfWeek: u.getUTCDay(),
        dayOfWeekIso: u.getUTCDay() || 7,
        timestamp: Math.floor(this.valueOf() / 1000),
        daysInMonth: daysIn(u.getUTCFullYear(), u.getUTCMonth() + 1),
      }[k] ?? null
    )
  }
  format(f: string): string {
    return this.fmt(f, EN_M, EN_D, ['am', 'pm'], ['AM', 'PM'])
  }
  translatedFormat(f: string): string {
    return carbonLocale() === 'ar'
      ? this.fmt(f, AR_M, AR_D, ['ص', 'م'], ['ص', 'م'], true)
      : this.format(f)
  }
  private fmt(f: string, M: string[], D: string[], a: string[], A: string[], ar = false): string {
    const u = this.u
    const [y, mo, d, h, i, s, w] = [
      u.getUTCFullYear(),
      u.getUTCMonth(),
      u.getUTCDate(),
      u.getUTCHours(),
      u.getUTCMinutes(),
      u.getUTCSeconds(),
      u.getUTCDay(),
    ]
    const om = Math.abs(this.offset) / 60000
    const off = `${this.offset < 0 ? '-' : '+'}${p2(Math.trunc(om / 60))}:${p2(om % 60)}`
    let out = ''
    for (let k = 0; k < f.length; k++) {
      const c = f[k]
      switch (c) {
        case '\\':
          out += f[++k] ?? ''
          break
        case 'Y':
          out += String(y).padStart(4, '0')
          break
        case 'y':
          out += p2(y % 100)
          break
        case 'm':
          out += p2(mo + 1)
          break
        case 'n':
          out += mo + 1
          break
        case 'd':
          out += p2(d)
          break
        case 'j':
          out += d
          break
        case 'H':
          out += p2(h)
          break
        case 'G':
          out += h
          break
        case 'h':
          out += p2(h % 12 || 12)
          break
        case 'g':
          out += h % 12 || 12
          break
        case 'i':
          out += p2(i)
          break
        case 's':
          out += p2(s)
          break
        case 'v':
          out += String(u.getUTCMilliseconds()).padStart(3, '0')
          break
        case 'u':
          out += String(u.getUTCMilliseconds() * 1000).padStart(6, '0')
          break
        case 'F':
          out += M[mo]
          break
        case 'M':
          out += ar ? M[mo] : M[mo].slice(0, 3)
          break
        case 'l':
          out += D[w]
          break
        case 'D':
          out += ar
            ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'][w]
            : D[w].slice(0, 3)
          break
        case 'a':
          out += a[h < 12 ? 0 : 1]
          break
        case 'A':
          out += A[h < 12 ? 0 : 1]
          break
        case 'N':
          out += w || 7
          break
        case 'w':
          out += w
          break
        case 't':
          out += daysIn(y, mo + 1)
          break
        case 'z':
          out += Math.floor((this.t - mk(y, 1, 1)) / DAY)
          break
        case 'P':
          out += off
          break
        case 'O':
          out += off.replace(':', '')
          break
        case 'p':
          out += this.offset === 0 ? 'Z' : off
          break
        case 'T':
          out += this.offset === OFF ? '+04' : off
          break
        case 'U':
          out += Math.floor(this.valueOf() / 1000)
          break
        case 'c':
          out += `${this.format('Y-m-d\\TH:i:s')}${off}`
          break
        default:
          if (/[A-Za-z]/.test(c)) throw new Unsupported('date format ' + c)
          out += c
      }
    }
    return out
  }
  __toString() {
    return this.format('Y-m-d H:i:s')
  }
  toDateString() {
    return this.format('Y-m-d')
  }
  toDateTimeString() {
    return this.format('Y-m-d H:i:s')
  }
  toTimeString() {
    return this.format('H:i:s')
  }
  toIso8601String() {
    return this.format('c')
  }
  toAtomString() {
    return this.format('c')
  }
  toJSON() {
    return new Date(this.valueOf()).toISOString().replace('Z', '000Z')
  }
  toArr() {
    return m(
      ['date', this.format('Y-m-d H:i:s.u')],
      ['timezone_type', 3],
      ['timezone', 'Asia/Muscat']
    )
  }
  getTimestamp() {
    return Math.floor(this.valueOf() / 1000)
  }
  copy(): this {
    return new (this.constructor as any)(this.t, this.offset)
  }
  __clone() {
    return this.copy()
  }
  toImmutable() {
    return new CarbonImmutable(this.t, this.offset)
  }
  toMutable() {
    return new Carbon(this.t, this.offset)
  }
  setTimestamp(n: any): this {
    return this.with(num(n) * 1000 + this.offset)
  }
  startOfMinute(): this {
    return this.with(Math.floor(this.t / 60000) * 60000)
  }
  toDateTime() {
    return this.copy()
  }
  startOfDay(): this {
    return this.with(Math.floor(this.t / DAY) * DAY)
  }
  endOfDay(): this {
    return this.with(Math.floor(this.t / DAY) * DAY + DAY - 1)
  }
  /** بلا وسيط: أسبوعُ لغة Carbon — العربيّةُ (ar) تبدأ السبت */
  startOfWeek(d: any = null): this { const w = d === null ? (carbonLocale() === 'ar' ? 6 : 1) : num(d); return this.startOfDay().subDays((this.u.getUTCDay() - w + 7) % 7) }
  endOfWeek(d: any = null): this { const w = d === null ? (carbonLocale() === 'ar' ? 5 : 0) : num(d); return this.endOfDay().addDays((w - this.u.getUTCDay() + 7) % 7) }
  private part(f: (p: number[]) => void): this {
    const u = this.u
    const p = [u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate()]
    f(p)
    return this.with(mk(p[0], p[1], p[2]) + (this.t - Math.floor(this.t / DAY) * DAY))
  }
  setMonth(n: any): this { return this.part((p) => { p[1] = num(n) }) }
  setYear(n: any): this { return this.part((p) => { p[0] = num(n) }) }
  setDay(n: any): this { return this.part((p) => { p[2] = num(n) }) }
  setDate(y: any, mo: any, d: any): this { return this.part((p) => { p[0] = num(y); p[1] = num(mo); p[2] = num(d) }) }
  startOfMonth(): this {
    const u = this.u
    return this.with(mk(u.getUTCFullYear(), u.getUTCMonth() + 1, 1))
  }
  endOfMonth(): this {
    const u = this.u
    return this.with(mk(u.getUTCFullYear(), u.getUTCMonth() + 2, 1) - 1)
  }
  startOfQuarter(): this {
    const u = this.u
    return this.with(mk(u.getUTCFullYear(), Math.floor(u.getUTCMonth() / 3) * 3 + 1, 1))
  }
  startOfYear(): this {
    return this.with(mk(this.u.getUTCFullYear(), 1, 1))
  }
  endOfYear(): this {
    return this.with(mk(this.u.getUTCFullYear() + 1, 1, 1) - 1)
  }
  addDays(n: any = 1): this {
    return this.with(this.t + Math.trunc(num(n)) * DAY)
  }
  subDays(n: any = 1): this {
    return this.addDays(-num(n))
  }
  addDay(): this {
    return this.addDays(1)
  }
  subDay(): this {
    return this.addDays(-1)
  }
  addWeeks(n: any = 1): this {
    return this.addDays(7 * num(n))
  }
  subWeeks(n: any = 1): this {
    return this.addDays(-7 * num(n))
  }
  addSeconds(n: any = 1): this {
    return this.with(this.t + num(n) * 1000)
  }
  subSeconds(n: any = 1): this {
    return this.addSeconds(-num(n))
  }
  addMinutes(n: any = 1): this {
    return this.addSeconds(num(n) * 60)
  }
  subMinutes(n: any = 1): this {
    return this.addSeconds(-num(n) * 60)
  }
  addHours(n: any = 1): this {
    return this.addSeconds(num(n) * 3600)
  }
  subHours(n: any = 1): this {
    return this.addSeconds(-num(n) * 3600)
  }
  /** بفيض PHP: ‏31 يناير + شهر = 3 مارس */
  addMonths(n: any = 1): this {
    const u = this.u
    return this.with(
      mk(u.getUTCFullYear(), u.getUTCMonth() + 1 + num(n), u.getUTCDate()) +
        (this.t - Math.floor(this.t / DAY) * DAY)
    )
  }
  subMonths(n: any = 1): this {
    return this.addMonths(-num(n))
  }
  addMonth(): this {
    return this.addMonths(1)
  }
  subMonth(): this {
    return this.addMonths(-1)
  }
  addYears(n: any = 1): this {
    return this.addMonths(12 * num(n))
  }
  subYears(n: any = 1): this {
    return this.addYears(-num(n))
  }
  addYear(): this {
    return this.addYears(1)
  }
  subYear(): this {
    return this.addYears(-1)
  }
  addMonthsNoOverflow(n: any = 1): this {
    const u = this.u
    const k = u.getUTCFullYear() * 12 + u.getUTCMonth() + num(n)
    const y = Math.floor(k / 12)
    const mo = k - y * 12 + 1
    return this.with(
      mk(y, mo, Math.min(u.getUTCDate(), daysIn(y, mo))) + (this.t - Math.floor(this.t / DAY) * DAY)
    )
  }
  subMonthsNoOverflow(n: any = 1): this {
    return this.addMonthsNoOverflow(-num(n))
  }
  addMonthNoOverflow(): this {
    return this.addMonthsNoOverflow(1)
  }
  subMonthNoOverflow(): this {
    return this.addMonthsNoOverflow(-1)
  }
  addYearsNoOverflow(n: any = 1): this {
    return this.addMonthsNoOverflow(12 * num(n))
  }
  addYearNoOverflow(): this {
    return this.addMonthsNoOverflow(12)
  }
  setTime(h: any, i: any, s: any = 0): this {
    return this.startOfDay().addSeconds(num(h) * 3600 + num(i) * 60 + num(s))
  }
  setTimeFromTimeString(x: any): any {
    const [h, i, sec] = String(x).split(':').map(Number)
    return this.setTime(h, i ?? 0, sec ?? 0)
  }
  lessThanOrEqualTo(x: any) {
    return this.lte(x)
  }
  greaterThanOrEqualTo(x: any) {
    return this.gte(x)
  }
  betweenIncluded(a: any, b: any) {
    return this.gte(a) && this.lte(b)
  }
  setTimezone(_z: any): this {
    return this
  }
  timezone(_z: any): this {
    return this
  }
  locale(_l: any): this {
    return this
  }
  isPast() {
    return this.valueOf() < clock() - OFF
  }
  isFuture() {
    return this.valueOf() > clock() - OFF
  }
  isToday() {
    return this.toDateString() === Carbon.today().toDateString()
  }
  isSameDay(o: any) {
    return this.toDateString() === Carbon.parse(o).toDateString()
  }
  lt(o: any) {
    return this.valueOf() < Carbon.parse(o).valueOf()
  }
  lte(o: any) {
    return this.valueOf() <= Carbon.parse(o).valueOf()
  }
  gt(o: any) {
    return this.valueOf() > Carbon.parse(o).valueOf()
  }
  gte(o: any) {
    return this.valueOf() >= Carbon.parse(o).valueOf()
  }
  eq(o: any) {
    return this.valueOf() === Carbon.parse(o).valueOf()
  }
  equalTo(o: any) {
    return this.eq(o)
  }
  lessThan(o: any) {
    return this.lt(o)
  }
  greaterThan(o: any) {
    return this.gt(o)
  }
  between(a: any, b: any) {
    return this.gte(a) && this.lte(b)
  }
  min(o: any) {
    return this.lt(o) ? this : Carbon.parse(o)
  }
  max(o: any) {
    return this.gt(o) ? this : Carbon.parse(o)
  }
  /** ‎isoFormat‎: سنةُ ISO وأسبوعُها وحدَهما (مفتاحُ الأرشيف الأسبوعيّ)، وما بين قوسين نصٌّ */
  isoFormat(f: any): string {
    return String(f).replace(/\[([^\]]*)\]|GGGG|WW|[A-Za-z]+/g, (x, text) => {
      if (text !== undefined) return text
      if (x !== 'GGGG' && x !== 'WW') throw new Unsupported(`Carbon::isoFormat(${x})`)
      // خميسُ الأسبوع يحدّد سنتَه
      const [y, mo, d] = this.format('Y-m-d').split('-').map(Number), t = Date.UTC(y, mo - 1, d), thursday = t + (4 - (new Date(t).getUTCDay() || 7)) * 864e5, year = new Date(thursday).getUTCFullYear()
      return x === 'GGGG' ? String(year).padStart(4, '0') : String(Math.floor((thursday - Date.UTC(year, 0, 1)) / 6048e5) + 1).padStart(2, '0')
    })
  }
  /** Carbon 3: الفرقُ بإشارته وكسوره */
  diffInDays(o: any = null, abs: any = false) {
    abs = absolute(abs)
    const d = (Carbon.parse(o).valueOf() - this.valueOf()) / DAY
    return abs ? Math.abs(d) : d
  }
  diffInMonths(o: any = null, abs: any = false): number {
    abs = absolute(abs)
    const b = Carbon.parse(o)
    const sg = b.valueOf() < this.valueOf() ? -1 : 1
    let n = 0
    const at = (k: number) => (this.copy() as Carbon).toMutable().addMonths(sg * k).valueOf()
    while (sg > 0 ? at(n + 1) <= b.valueOf() : at(n + 1) >= b.valueOf()) n++
    const v = sg * (n + (b.valueOf() - at(n)) / (at(n + 1) - at(n)))
    return abs ? Math.abs(v) : v
  }
  addHour(): this { return this.addHours(1) }
  subHour(): this { return this.addHours(-1) }
  addMinute(): this { return this.addMinutes(1) }
  subMinute(): this { return this.addMinutes(-1) }
  addSecond(): this { return this.addSeconds(1) }
  subSecond(): this { return this.addSeconds(-1) }
  /** ‎next‎: اليومُ التالي بهذا الاسم من أوّله (واليومُ نفسُه بعد أسبوع) */
  next(day: any = null): this {
    const dow = new Date(this.t).getUTCDay()
    return (this.startOfDay() as any).addDays(((day === null ? 0 : Number(day) - dow + 7) % 7) || 7)
  }
  addWeek(): this { return this.addWeeks(1) }
  subWeek(): this { return this.addWeeks(-1) }
  /** ‎diffForHumans‎ بلا وسائط، بلغة الطلب — من T12 (متّجهاتُها من Carbon نفسه) */
  diffForHumans(): string {
    return diffForHumans(this.format('Y-m-d H:i:s'), Carbon.now().format('Y-m-d H:i:s'), carbonLocale())
  }
  isStartOfDay() { return this.t % DAY === 0 }
  diffInSeconds(o: any = null, abs: any = false) {
    abs = absolute(abs)
    return this.diffInDays(o, abs) * 86400
  }
  diffInMinutes(o: any = null, abs: any = false) {
    abs = absolute(abs)
    return this.diffInDays(o, abs) * 1440
  }
  diffInHours(o: any = null, abs: any = false) {
    abs = absolute(abs)
    return this.diffInDays(o, abs) * 24
  }
}
export class CarbonImmutable extends Carbon {
  static fqcn = 'Carbon\\CarbonImmutable'
  protected with(t: number): this {
    return new CarbonImmutable(t, this.offset) as this
  }
}
