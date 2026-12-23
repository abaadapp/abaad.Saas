/**
 * C1 — strtotime / date_parse / DateTime::createFromFormat / Carbon::parse كما في PHP 8.4 (timelib 2022.17).
 *
 * القواعد النحويّة هي قواعد re2c الأصليّة نفسها (timelib_data.ts) تُترجَم إلى آليّةٍ محدودة عند أوّل استعمال: أطول مطابقة، وعند التساوي القاعدة الأسبق —
 * فلا تعبيراتٍ نمطيّة مكتوبة باليد «تشبه» PHP. وما بعدها ترجمةُ أفعال الماسح وtm2unixtime.c. خطأٌ واحد يكفي ليردّ strtotime ‏false، فالمسح يتوقّف عنده.
 */
import { ABBR, GRAMMAR } from './timelib_data.js'
import { PhpError, isNumericStr, toBytes } from './php.js'

export const APP_TZ = process.env.APP_TIMEZONE || 'Asia/Muscat'
const UNSET = -9999999

/* ═════ مترجم re2c المصغَّر ═════ */
type Nfa = { eps: number[][]; on: Array<Array<[Uint8Array, number]>> }
function compile(rules: string[]) {
  const defs = new Map<string, string>()
  const text = Buffer.from(GRAMMAR, 'utf8').toString('latin1')
  // التعريف: اسم = تعبير ؛ والفاصلة المنقوطة داخل الاقتباس أو الأقواس المربّعة لا تنهيه
  for (let i = 0; i < text.length;) {
    const m = /\s*([a-z][a-z0-9]*)\s*=\s*/y
    m.lastIndex = i
    const h = m.exec(text)
    if (!h) break
    let j = m.lastIndex
    for (let q = ''; ; j++) {
      const c = text[j]
      if (q) {
        if (c === '\\') j++
        else if (c === q) q = ''
        continue
      }
      if (c === "'" || c === '"') q = c
      else if (c === '[') q = ']'
      else if (c === ';') break
    }
    defs.set(h[1], text.slice(m.lastIndex, j))
    i = j + 1
  }
  const n: Nfa = { eps: [], on: [] }
  const node = () => {
    n.eps.push([])
    n.on.push([])
    return n.eps.length - 1
  }
  type Frag = [number, number]
  const cls = (chars: number[]) => {
    const s = new Uint8Array(256)
    for (const c of chars) s[c] = 1
    return s
  }
  const parse = (src: string): Frag => {
    let p = 0
    const ws = () => {
      while (/\s/.test(src[p] ?? '')) p++
    }
    const esc = (): number => {
      if (src[p] !== '\\') return src.charCodeAt(p++)
      const o = /\\([0-7]{3})/y
      o.lastIndex = p
      const m = o.exec(src)
      if (m) {
        p += 4
        return Number.parseInt(m[1], 8)
      }
      const c = src[p + 1]
      p += 2
      return c === 't' ? 9 : c === 'n' ? 10 : c.charCodeAt(0)
    }
    const alt = (): Frag => {
      const parts = [cat()]
      for (ws(); src[p] === '|'; ws()) {
        p++
        parts.push(cat())
      }
      if (parts.length === 1) return parts[0]
      const a = node()
      const b = node()
      for (const [x, y] of parts) {
        n.eps[a].push(x)
        n.eps[y].push(b)
      }
      return [a, b]
    }
    const cat = (): Frag => {
      const a = node()
      let end = a
      for (ws(); p < src.length && src[p] !== '|' && src[p] !== ')'; ws()) {
        const [x, y] = post()
        n.eps[end].push(x)
        end = y
      }
      return [a, end]
    }
    const post = (): Frag => {
      const at = p
      let fr = atom()
      const stop = p
      ws()
      const again = (): Frag => {
        const keep = p
        p = at
        const f = atom()
        p = keep
        return f
      }
      const rep = (min: number, max: number): Frag => {
        const a = node()
        let end = a
        for (let i = 0; i < (max === Infinity ? Math.max(min, 1) : max); i++) {
          const [x, y] = i === 0 ? fr : again()
          if (i >= min) {
            const s = node()
            const e = node()
            n.eps[s].push(x, e)
            n.eps[y].push(e)
            if (max === Infinity) n.eps[y].push(x)
            n.eps[end].push(s)
            end = e
          } else {
            n.eps[end].push(x)
            if (max === Infinity && i === min - 1) n.eps[y].push(x)
            end = y
          }
        }
        return [a, end]
      }
      const c = src[p]
      if (c === '?') {
        p++
        fr = rep(0, 1)
      } else if (c === '*') {
        p++
        fr = rep(0, Infinity)
      } else if (c === '+') {
        p++
        fr = rep(1, Infinity)
      } else if (c === '{') {
        const m = /\{(\d+)(?:,(\d+))?\}/y
        m.lastIndex = p
        const h = m.exec(src)!
        p = m.lastIndex
        fr = rep(Number(h[1]), Number(h[2] ?? h[1]))
      } else p = stop
      return fr
    }
    const atom = (): Frag => {
      const c = src[p]
      if (c === '(') {
        p++
        const f = alt()
        ws()
        p++
        return f
      }
      if (c === '"' || c === "'") {
        p++
        const a = node()
        let end = a
        while (src[p] !== c) {
          const x = esc()
          const b = node()
          const both =
            c === "'" && ((x >= 65 && x <= 90) || (x >= 97 && x <= 122)) ? [x, x ^ 32] : [x]
          n.on[end].push([cls(both), b])
          end = b
        }
        p++
        return [a, end]
      }
      if (c === '[') {
        p++
        const chars: number[] = []
        while (src[p] !== ']') {
          const x = esc()
          if (src[p] === '-' && src[p + 1] !== ']') {
            p++
            const y = esc()
            for (let k = x; k <= y; k++) chars.push(k)
          } else chars.push(x)
        }
        p++
        const a = node()
        const b = node()
        n.on[a].push([cls(chars), b])
        return [a, b]
      }
      const m = /[a-z][a-z0-9]*/y
      m.lastIndex = p
      const h = m.exec(src)
      const body = h && defs.get(h[0])
      if (!body) throw new Error(`timelib grammar: ${src.slice(p, p + 30)}`)
      p = m.lastIndex
      return parse(body)
    }
    const f = alt()
    return f
  }
  const start = node()
  const accept = new Map<number, number>()
  rules.forEach((r, i) => {
    const [a, b] = parse(r)
    n.eps[start].push(a)
    accept.set(b, i)
  })
  // آليّة محدودة تُبنى كسولًا: مجموعة حالات ⇒ معرّف
  const ids = new Map<string, number>()
  const sets: number[][] = []
  const acc: number[] = []
  const go: Array<Int32Array> = []
  const close = (from: number[]) => {
    const seen = new Set(from)
    const stack = [...from]
    while (stack.length)
      for (const e of n.eps[stack.pop()!])
        if (!seen.has(e)) {
          seen.add(e)
          stack.push(e)
        }
    const set = [...seen].sort((a, b) => a - b)
    const key = set.join()
    let id = ids.get(key)
    if (id === undefined) {
      id = sets.length
      ids.set(key, id)
      sets.push(set)
      go.push(new Int32Array(256).fill(-2))
      acc.push(Math.min(...set.map((s) => accept.get(s) ?? Infinity)))
    }
    return id
  }
  const first = close([start])
  const step = (id: number, c: number) => {
    let to = go[id][c]
    if (to === -2) {
      const next: number[] = []
      for (const s of sets[id]) for (const [k, t] of n.on[s]) if (k[c]) next.push(t)
      to = go[id][c] = next.length ? close([...new Set(next)]) : -1
    }
    return to
  }
  /** أطول مطابقةٍ من `at`: [القاعدة، موضع النهاية] */
  return (s: string, at: number): [number, number] => {
    let id = first
    let rule = -1
    let end = at
    for (let i = at; ; i++) {
      id = step(id, i < s.length ? s.charCodeAt(i) : 0)
      if (id < 0) break
      if (acc[id] !== Infinity) {
        rule = acc[id]
        end = i + 1
      }
      if (i > s.length + 2) break
    }
    return [rule, end]
  }
}

/* ═════ الزمن ═════ */
export type Time = {
  y: number
  m: number
  d: number
  h: number
  i: number
  s: number
  us: number
  z: number
  dst: number
  haveTime: number
  haveDate: boolean
  haveZone: number
  haveRel: boolean
  zone: 0 | 1 | 2 | 3
  tz: string | null
  sse: number
  rel: {
    y: number
    m: number
    d: number
    h: number
    i: number
    s: number
    us: number
    weekday: number
    wb: number
    haveWd: boolean
    haveSp: boolean
    spType: number
    spAmount: number
    fl: 0 | 1 | 2
  }
}
const blank = (): Time => ({
  y: UNSET,
  m: UNSET,
  d: UNSET,
  h: UNSET,
  i: UNSET,
  s: UNSET,
  us: UNSET,
  z: UNSET,
  dst: UNSET,
  haveTime: 0,
  haveDate: false,
  haveZone: 0,
  haveRel: false,
  zone: 0,
  tz: null,
  sse: 0,
  rel: {
    y: 0,
    m: 0,
    d: 0,
    h: 0,
    i: 0,
    s: 0,
    us: 0,
    weekday: 0,
    wb: 0,
    haveWd: false,
    haveSp: false,
    spType: 0,
    spAmount: 0,
    fl: 0,
  },
})
class ParseFail extends Error {}
const fail = (m: string): never => {
  throw new ParseFail(m)
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
  i: 1,
  ii: 2,
  iii: 3,
  iv: 4,
  v: 5,
  vi: 6,
  vii: 7,
  viii: 8,
  ix: 9,
  x: 10,
  xi: 11,
  xii: 12,
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
}
const RELTEXT: Record<string, [number, number]> = {
  first: [1, 0],
  next: [1, 0],
  second: [2, 0],
  third: [3, 0],
  fourth: [4, 0],
  fifth: [5, 0],
  sixth: [6, 0],
  seventh: [7, 0],
  eight: [8, 0],
  eighth: [8, 0],
  ninth: [9, 0],
  tenth: [10, 0],
  eleventh: [11, 0],
  twelfth: [12, 0],
  last: [-1, 0],
  previous: [-1, 0],
  this: [0, 1],
}
const UNITS: Record<string, [string, number]> = {}
const unit = (names: string, u: string, k: number) => {
  for (const n of names.split(' '))
    UNITS[Buffer.from(n, 'utf8').toString('latin1').toLowerCase()] = [u, k]
}
unit('ms msec msecs millisecond milliseconds', 'us', 1000)
unit('µs usec usecs µsec µsecs microsecond microseconds', 'us', 1)
unit('sec secs second seconds', 's', 1)
unit('min mins minute minutes', 'i', 1)
unit('hour hours', 'h', 1)
unit('day days', 'd', 1)
unit('week weeks', 'd', 7)
unit('fortnight fortnights forthnight forthnights', 'd', 14)
unit('month months', 'm', 1)
unit('year years', 'y', 1)
;['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].forEach((d, i) =>
  unit(
    `${d} ${['sunday sundays', 'monday mondays', 'tuesday tuesdays', 'wednesday wednesdays', 'thursday thursdays', 'friday fridays', 'saturday saturdays'][i]}`,
    'wd',
    i
  )
)
unit('weekday weekdays', 'sp', 1)
const SP_WEEKDAY = 1
const SP_DOW_IN_MONTH = 2
const SP_LAST_DOW_IN_MONTH = 3

/** مؤشّر C على رمزٍ منتهٍ بـNUL */
class Ptr {
  p = 0
  constructor(readonly s: string) {}
  get c() {
    return this.s[this.p] ?? '\0'
  }
  at(i: number) {
    return this.s[this.p + i] ?? '\0'
  }
  digit(i = 0) {
    const c = this.at(i)
    return c >= '0' && c <= '9'
  }
  nrLen = 0
  nr(max: number): number {
    while (!this.digit()) {
      if (this.c === '\0') return UNSET
      this.p++
    }
    const b = this.p
    while (this.digit() && this.p - b < max) this.p++
    this.nrLen = this.p - b
    return Number(this.s.slice(b, this.p))
  }
  signed(max: number): number {
    while (!this.digit() && this.c !== '+' && this.c !== '-') {
      if (this.c === '\0') fail('Found unexpected data')
      this.p++
    }
    let neg = false
    while (this.c === '+' || this.c === '-') {
      if (this.c === '-') neg = !neg
      this.p++
    }
    while (!this.digit()) {
      if (this.c === '\0') fail('Found unexpected data')
      this.p++
    }
    const b = this.p
    while (this.digit() && this.p - b < max) this.p++
    const v = BigInt((neg ? '-' : '') + this.s.slice(b, this.p))
    if (v > 9223372036854775807n || v < -9223372036854775808n) fail('Number out of range')
    return Number(v)
  }
  frac(): number {
    while (this.c !== '.' && this.c !== ':' && !this.digit()) {
      if (this.c === '\0') return UNSET
      this.p++
    }
    const b = this.p
    while (this.c === '.' || this.c === ':' || this.digit()) this.p++
    const t = /^\d*(\.\d*)?/.exec(this.s.slice(b + 1, this.p))![0]
    return Math.trunc(Number(t || 0) * 10 ** (7 - (this.p - b)))
  }
  spaces() {
    for (;;) {
      if (this.c === ' ' || this.c === '\t') this.p++
      else if (this.c === '\xe2' && this.at(1) === '\x80' && this.at(2) === '\xaf') this.p += 3
      else if (this.c === '\xc2' && this.at(1) === '\xa0') this.p += 2
      else return
    }
  }
  word(re: RegExp): string {
    re.lastIndex = this.p
    const m = re.exec(this.s)
    if (!m) return ''
    this.p = re.lastIndex
    return m[0]
  }
  monthWord() {
    return MONTHS[this.word(/[A-Za-z]*/y).toLowerCase()] ?? 0
  }
  month() {
    this.word(/[ \t\-./]*/y)
    return this.monthWord()
  }
  daySuffix() {
    if (/\s/.test(this.c)) return
    if (/^(nd|rd|st|th)/i.test(this.s.slice(this.p, this.p + 2))) this.p += 2
  }
  meridian(h: number): number {
    while (!/[AaPp]/.test(this.c)) {
      if (this.c === '\0') return 0
      this.p++
    }
    const a = /[aA]/.test(this.c)
    const r = a ? (h === 12 ? -12 : 0) : h !== 12 ? 12 : 0
    this.p++
    if (this.c === '.') this.p++
    if (/[Mm]/.test(this.c)) this.p++
    if (this.c === '.') this.p++
    return r
  }
  relText(): [number, number] {
    this.word(/[ \t\-/]*/y)
    return RELTEXT[this.word(/[A-Za-z]*/y).toLowerCase()] ?? [0, 0]
  }
  relunit() {
    return UNITS[this.word(/[^\0 ,\t;:/.\-()]*/y).toLowerCase()]
  }
}
const year = (y: number, len: number) =>
  y === UNSET || len >= 4 || y >= 100 ? y : y < 70 ? y + 2000 : y + 1900

/* المناطق: Intl (قاعدة ICU نفسها)، بلا ملفّ بيانات */
const fmts = new Map<string, Intl.DateTimeFormat | null>()
const tzFmt = (id: string) => {
  let f = fmts.get(id)
  if (f === undefined) {
    try {
      f = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
        timeZone: id,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        era: 'short',
      })
    } catch {
      f = null
    }
    if (/^[+-]\d/.test(id)) f = null
    fmts.set(id, f)
  }
  return f
}
/** إزاحة منطقةٍ بالثواني عند لحظة */
export function tzOffset(id: string, sse: number): number {
  if (id === 'UTC') return 0
  // مسقط: تبديلٌ واحد (1920). وICU تصلها بدبيّ فيختلف توقيتُ ما قبله 13 دقيقة عن قاعدة PHP
  if (/^asia\/muscat$/i.test(id)) return sse < -1577937264 ? 14064 : 14400
  // ما بعد سنة 9999: دورةُ التقويم 400 سنة، فقواعد التوقيت الصيفيّ نفسها بعد طرحها
  const t =
    sse > 253402300799
      ? 240779520000 + ((sse - 240779520000) % 12622780800)
      : Math.max(sse, -5364662400)
  if (!Number.isFinite(t)) return 0
  const p: Record<string, string> = {}
  for (const x of tzFmt(id)!.formatToParts(t * 1000)) p[x.type] = x.value
  const wall =
    Date.UTC(
      p.era === 'BC' ? 1 - Number(p.year) : Number(p.year),
      Number(p.month) - 1,
      Number(p.day),
      Number(p.hour),
      Number(p.minute),
      Number(p.second)
    ) / 1000
  return wall - t
}
/** بداية المقطع الذي فيه `to`، والتبديل واقعٌ بين from وto */
function transition(id: string, from: number, to: number): number {
  const after = tzOffset(id, to)
  while (to - from > 1) {
    const mid = Math.floor((from + to) / 2)
    if (tzOffset(id, mid) === after) to = mid
    else from = mid
  }
  return to
}

function parseZone(q: Ptr, t: Time): number {
  let paren = 0
  while (q.c === ' ' || q.c === '\t' || q.c === '(') {
    if (q.c === '(') paren++
    q.p++
  }
  if (q.c === 'G' && q.at(1) === 'M' && q.at(2) === 'T' && (q.at(3) === '+' || q.at(3) === '-'))
    q.p += 3
  let r = 0
  if (q.c === '+' || q.c === '-') {
    const sign = q.c === '-' ? -1 : 1
    q.p++
    t.zone = 1
    t.dst = 0
    t.tz = null
    const w = q.word(/[\d:]*/y)
    const n = (s: string) => Number(/^\d*/.exec(s)![0] || 0)
    const bad = () => fail('The timezone could not be found in the database')
    switch (w.length) {
      case 1:
      case 2:
        r = n(w) * 3600
        break
      case 3:
      case 4:
        r =
          w[1] === ':'
            ? n(w) * 3600 + n(w.slice(2)) * 60
            : w[2] === ':'
              ? n(w) * 3600 + n(w.slice(3)) * 60
              : Math.trunc(n(w) / 100) * 3600 + (n(w) % 100) * 60
        break
      case 5:
        if (w[2] !== ':') bad()
        r = n(w) * 3600 + n(w.slice(3)) * 60
        break
      case 6:
        r = Math.trunc(n(w) / 10000) * 3600 + (Math.trunc(n(w) / 100) % 100) * 60 + (n(w) % 100)
        break
      case 8:
        if (w[2] !== ':' || w[5] !== ':') bad()
        r = n(w) * 3600 + n(w.slice(3)) * 60 + n(w.slice(6))
        break
      default:
        bad()
    }
    r *= sign
  } else {
    const w = q.word(/[A-Za-z0-9/_\-+]*/y)
    const l = w.toLowerCase()
    const ab =
      l === 'utc' || l === 'gmt'
        ? ([0, 0] as [number, number])
        : w.length < 6 && Object.hasOwn(ABBR, l)
          ? ABBR[l]
          : null
    if (ab) {
      t.zone = 2
      t.dst = ab[0]
      r = ab[1] - ab[0] * 3600
    }
    if (!ab || w === 'UTC') {
      if (w !== '' && tzFmt(w)) {
        t.zone = 3
        t.tz = w
      } else if (!ab) fail('The timezone could not be found in the database')
    }
  }
  while (paren > 0 && q.c === ')') {
    q.p++
    paren--
  }
  return r
}

const RULES: Array<[string, (q: Ptr, t: Time) => void]> = []
{
  const haveTime = (t: Time) => {
    if (t.haveTime) fail('Double time specification')
    t.haveTime = 1
    t.h = t.i = t.s = t.us = 0
  }
  const unhaveTime = (t: Time) => {
    t.haveTime = 0
    t.h = t.i = t.s = t.us = 0
  }
  const haveDate = (t: Time) => {
    if (t.haveDate) fail('Double date specification')
    t.haveDate = true
  }
  // أوّلُ تكرارٍ للمنطقة تحذيرٌ في PHP (والرمز يُترك)، والثاني خطأ
  const haveTz = (t: Time) => {
    if (t.haveZone) {
      if (t.haveZone > 1) fail('Double timezone specification')
      t.haveZone++
      return false
    }
    t.haveZone++
    return true
  }
  const sep = (q: Ptr) => q.c === ':' || q.c === '.'
  const setRel = (q: Ptr, amount: number, behavior: number, t: Time, keep: boolean) => {
    const u = q.relunit()
    if (!u) return
    if (u[0] === 'wd') {
      t.haveRel = t.rel.haveWd = true
      if (!keep) unhaveTime(t)
      t.rel.d += (amount > 0 ? amount - 1 : amount) * 7
      t.rel.weekday = u[1]
      t.rel.wb = behavior
    } else if (u[0] === 'sp') {
      t.haveRel = t.rel.haveSp = true
      if (!keep) unhaveTime(t)
      t.rel.spType = SP_WEEKDAY
      t.rel.spAmount = amount
    } else (t.rel as any)[u[0]] += amount * u[1]
  }
  const zoneIf = (q: Ptr, t: Time) => {
    if (q.c !== '\0') t.z = parseZone(q, t)
  }
  const R = (r: string, f: (q: Ptr, t: Time) => void) => RULES.push([r, f])
  const epoch = (t: Time) => {
    t.haveRel = true
    t.haveDate = false
    unhaveTime(t)
    if (!haveTz(t)) return false
    t.y = 1970
    t.m = t.d = 1
    t.zone = 1
    t.z = 0
    t.dst = 0
    t.tz = null
    return true
  }
  R(`'yesterday'`, (_, t) => {
    t.haveRel = true
    unhaveTime(t)
    t.rel.d = -1
  })
  R(`'now'`, () => {})
  R(`'noon'`, (_, t) => {
    unhaveTime(t)
    haveTime(t)
    t.h = 12
  })
  R(`'midnight' | 'today'`, (_, t) => unhaveTime(t))
  R(`'tomorrow'`, (_, t) => {
    t.haveRel = true
    unhaveTime(t)
    t.rel.d = 1
  })
  R('timestamp', (q, t) => {
    if (epoch(t)) t.rel.s += q.signed(24)
  })
  R('timestampms', (q, t) => {
    if (!epoch(t)) return
    const neg = q.at(1) === '-'
    t.rel.s += q.signed(24)
    const b = q.p
    t.rel.us = q.signed(6) * 10 ** (7 - (q.p - b)) * (neg ? -1 : 1)
  })
  R('firstdayof | lastdayof', (q, t) => {
    t.haveRel = true
    t.rel.fl = /[lL]/.test(q.c) ? 2 : 1
  })
  R('backof | frontof', (q, t) => {
    unhaveTime(t)
    haveTime(t)
    if (q.c === 'b') {
      t.h = q.nr(2)
      t.i = 15
    } else {
      t.h = q.nr(2) - 1
      t.i = 45
    }
    if (q.c !== '\0') {
      q.spaces()
      t.h += q.meridian(t.h)
    }
  })
  R('weekdayof', (q, t) => {
    t.haveRel = t.rel.haveSp = true
    const [i, b] = q.relText()
    q.spaces()
    t.rel.spType = i > 0 ? SP_DOW_IN_MONTH : SP_LAST_DOW_IN_MONTH
    setRel(q, i, i > 0 ? 1 : b, t, false)
  })
  R('timetiny12 | timeshort12 | timelong12', (q, t) => {
    haveTime(t)
    t.h = q.nr(2)
    if (sep(q)) {
      t.i = q.nr(2)
      if (sep(q)) t.s = q.nr(2)
    }
    q.spaces()
    t.h += q.meridian(t.h)
  })
  R('mssqltime', (q, t) => {
    haveTime(t)
    t.h = q.nr(2)
    t.i = q.nr(2)
    if (sep(q)) {
      t.s = q.nr(2)
      if (sep(q)) t.us = q.frac()
    }
    q.spaces()
    t.h += q.meridian(t.h)
  })
  R('timetiny24 | timeshort24 | timelong24 | iso8601long', (q, t) => {
    haveTime(t)
    t.h = q.nr(2)
    if (sep(q)) {
      t.i = q.nr(2)
      if (sep(q)) {
        t.s = q.nr(2)
        if (q.c === '.') t.us = q.frac()
      }
    }
    zoneIf(q, t)
  })
  R('gnunocolon', (q, t) => {
    if (t.haveTime === 0) {
      t.h = q.nr(2)
      t.i = q.nr(2)
      t.s = 0
    } else if (t.haveTime === 1) t.y = q.nr(4)
    else fail('Double time specification')
    t.haveTime++
  })
  R('iso8601nocolon', (q, t) => {
    haveTime(t)
    t.h = q.nr(2)
    t.i = q.nr(2)
    t.s = q.nr(2)
    zoneIf(q, t)
  })
  R('americanshort | american', (q, t) => {
    haveDate(t)
    t.m = q.nr(2)
    t.d = q.nr(2)
    if (q.c === '/') {
      const y = q.nr(4)
      t.y = year(y, q.nrLen)
    }
  })
  R('iso8601date4 | iso8601dateslash | dateslash', (q, t) => {
    haveDate(t)
    t.y = q.signed(4)
    t.m = q.nr(2)
    t.d = q.nr(2)
  })
  const ymd2 = (q: Ptr, t: Time) => {
    haveDate(t)
    const y = q.nr(4)
    const l = q.nrLen
    t.m = q.nr(2)
    t.d = q.nr(2)
    t.y = year(y, l)
  }
  R('iso8601date2', ymd2)
  R('iso8601datex', (q, t) => {
    haveDate(t)
    t.y = q.signed(19)
    t.m = q.nr(2)
    t.d = q.nr(2)
  })
  R('gnudateshorter', (q, t) => {
    haveDate(t)
    const y = q.nr(4)
    const l = q.nrLen
    t.m = q.nr(2)
    t.d = 1
    t.y = year(y, l)
  })
  R('gnudateshort', ymd2)
  R('datefull', (q, t) => {
    haveDate(t)
    t.d = q.nr(2)
    q.daySuffix()
    t.m = q.month()
    const y = q.nr(4)
    t.y = year(y, q.nrLen)
  })
  R('pointeddate4', (q, t) => {
    haveDate(t)
    t.d = q.nr(2)
    t.m = q.nr(2)
    t.y = q.nr(4)
  })
  R('pointeddate2', (q, t) => {
    haveDate(t)
    t.d = q.nr(2)
    t.m = q.nr(2)
    const y = q.nr(2)
    t.y = year(y, q.nrLen)
  })
  R('datenoday', (q, t) => {
    haveDate(t)
    t.m = q.month()
    const y = q.nr(4)
    t.d = 1
    t.y = year(y, q.nrLen)
  })
  R('datenodayrev', (q, t) => {
    haveDate(t)
    const y = q.nr(4)
    const l = q.nrLen
    t.m = q.month()
    t.d = 1
    t.y = year(y, l)
  })
  R('datetextual | datenoyear', (q, t) => {
    haveDate(t)
    t.m = q.month()
    t.d = q.nr(2)
    q.nrLen = 0
    const y = q.nr(4)
    t.y = year(y, q.nrLen)
  })
  R('datenoyearrev', (q, t) => {
    haveDate(t)
    t.d = q.nr(2)
    q.daySuffix()
    t.m = q.month()
  })
  R('datenocolon', (q, t) => {
    haveDate(t)
    t.y = q.nr(4)
    t.m = q.nr(2)
    t.d = q.nr(2)
  })
  R('xmlrpc | xmlrpcnocolon | soap | wddx | exif', (q, t) => {
    haveTime(t)
    haveDate(t)
    t.y = q.nr(4)
    t.m = q.nr(2)
    t.d = q.nr(2)
    t.h = q.nr(2)
    t.i = q.nr(2)
    t.s = q.nr(2)
    if (q.c === '.') {
      t.us = q.frac()
      zoneIf(q, t)
    }
  })
  R('pgydotd', (q, t) => {
    haveDate(t)
    const y = q.nr(4)
    const l = q.nrLen
    t.d = q.nr(3)
    t.m = 1
    t.y = year(y, l)
  })
  const week = (q: Ptr, t: Time, day: boolean) => {
    haveDate(t)
    t.haveRel = true
    t.y = q.nr(4)
    const w = q.nr(2)
    const d = day ? q.nr(1) : 1
    t.m = t.d = 1
    const dow = dayOfWeek(t.y, 1, 1)
    t.rel.d = 0 - (dow > 4 ? dow - 7 : dow) + (w - 1) * 7 + d
  }
  R('isoweekday', (q, t) => week(q, t, true))
  R('isoweek', (q, t) => week(q, t, false))
  R('pgtextshort', (q, t) => {
    haveDate(t)
    t.m = q.month()
    t.d = q.nr(2)
    const y = q.nr(4)
    t.y = year(y, q.nrLen)
  })
  R('pgtextreverse', (q, t) => {
    haveDate(t)
    const y = q.nr(4)
    const l = q.nrLen
    t.m = q.month()
    t.d = q.nr(2)
    t.y = year(y, l)
  })
  R('clf', (q, t) => {
    haveTime(t)
    haveDate(t)
    t.d = q.nr(2)
    t.m = q.month()
    t.y = q.nr(4)
    t.h = q.nr(2)
    t.i = q.nr(2)
    t.s = q.nr(2)
    q.spaces()
    t.z = parseZone(q, t)
  })
  R('year4', (q, t) => {
    t.y = q.nr(4)
  })
  R('ago', (_, t) => {
    const r = t.rel
    r.y = -r.y
    r.m = -r.m
    r.d = -r.d
    r.h = -r.h
    r.i = -r.i
    r.s = -r.s
    r.weekday = -r.weekday || -7
    if (r.haveSp && r.spType === SP_WEEKDAY) r.spAmount = -r.spAmount
  })
  R('daytext', (q, t) => {
    t.haveRel = t.rel.haveWd = true
    unhaveTime(t)
    t.rel.weekday = q.relunit()![1]
    if (t.rel.wb !== 2) t.rel.wb = 1
  })
  const relLoop = (q: Ptr, t: Time, wk: boolean) => {
    t.haveRel = true
    while (q.c !== '\0') {
      const [i, b] = q.relText()
      q.spaces()
      setRel(q, i, b, t, false)
      if (wk) {
        t.rel.wb = 2
        if (!t.rel.haveWd) {
          t.rel.haveWd = true
          t.rel.weekday = 1
        }
      }
    }
  }
  R('relativetextweek', (q, t) => relLoop(q, t, true))
  R('relativetext', (q, t) => relLoop(q, t, false))
  R('monthfull | monthabbr', (q, t) => {
    haveDate(t)
    t.m = q.monthWord()
  })
  R('tzcorrection | tz', (q, t) => {
    if (!haveTz(t)) return
    q.spaces()
    t.z = parseZone(q, t)
  })
  R('dateshortwithtimeshort12 | dateshortwithtimelong12', (q, t) => {
    haveDate(t)
    t.m = q.month()
    t.d = q.nr(2)
    haveTime(t)
    t.h = q.nr(2)
    t.i = q.nr(2)
    if (sep(q)) {
      t.s = q.nr(2)
      if (q.c === '.') t.us = q.frac()
    }
    t.h += q.meridian(t.h)
  })
  R('dateshortwithtimeshort | dateshortwithtimelong | dateshortwithtimelongtz', (q, t) => {
    haveDate(t)
    t.m = q.month()
    t.d = q.nr(2)
    haveTime(t)
    t.h = q.nr(2)
    t.i = q.nr(2)
    if (q.c === ':') {
      t.s = q.nr(2)
      if (q.at(0) === '.') t.us = q.frac()
    }
    zoneIf(q, t)
  })
  R('relative', (q, t) => {
    t.haveRel = true
    while (q.c !== '\0') {
      const i = q.signed(24)
      q.spaces()
      setRel(q, i, 1, t, true)
    }
  })
  R('[.,]', () => {})
  R('space', () => {})
  R('"\\000"|"\\n"', () => {})
  R('any', () => fail('Unexpected character'))
}
let scan: ReturnType<typeof compile> | null = null

/** timelib_strtotime: الزمن المحلَّل، أو null إن سجّل PHP خطأً */
export function parseTime(input: string): Time | null {
  const s = toBytes(input)
    .toString('latin1')
    .replace(/^[ \t\n\r\v\f]+|[ \t\n\r\v\f]+$/g, '')
  if (s === '') return null
  scan ??= compile(RULES.map((r) => r[0]))
  const t = blank()
  try {
    // حارس NUL الأخير يُقرأ مرّةً ثمّ تنتهي الماسحة (YYFILL ⇒ EOI)
    for (let at = 0; at <= s.length;) {
      const [rule, end] = scan(s, at)
      RULES[rule][1](new Ptr(s.slice(at, end)), t)
      at = end
    }
  } catch (e) {
    if (e instanceof ParseFail) return null
    throw e
  }
  return t
}

/* ═════ tm2unixtime.c ═════ */
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const ML = [31, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
export const daysInMonth = (y: number, m: number) => (m === 2 && isLeap(y) ? 29 : ML[m])
const mod = (a: number, b: number) => ((a % b) + b) % b
/** أيّام منذ 1970 (تقويمٌ غريغوريّ ممتدّ) — days_from_civil */
export function epochDays(y: number, m: number, d: number): number {
  y -= m <= 2 ? 1 : 0
  const era = Math.floor(y / 400)
  const yoe = y - era * 400
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468
}
function civil(z: number): [number, number, number] {
  z += 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365
  )
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const m = mp < 10 ? mp + 3 : mp - 9
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, doy - Math.floor((153 * mp + 2) / 5) + 1]
}
const dayOfWeek = (y: number, m: number, d: number) => mod(epochDays(y, m, d) + 4, 7)
function normalize(t: Time) {
  const carry = (a: 'us' | 's' | 'i' | 'h', b: 's' | 'i' | 'h' | 'd', k: number) => {
    const q = Math.floor(t[a] / k)
    t[a] -= q * k
    t[b] += q
  }
  carry('us', 's', 1000000)
  carry('s', 'i', 60)
  carry('i', 'h', 60)
  carry('h', 'd', 24)
  const q = Math.floor((t.m - 1) / 12)
  t.m -= q * 12
  t.y += q
  ;[t.y, t.m, t.d] = civil(epochDays(t.y, t.m, 1) + t.d - 1)
}
function updateTs(t: Time, tz: string) {
  const r = t.rel
  if (r.haveSp && r.spType === SP_DOW_IN_MONTH) {
    t.d = 1
    t.m += r.m
    r.m = 0
  } else if (r.haveSp && r.spType === SP_LAST_DOW_IN_MONTH) {
    t.d = 1
    t.m += r.m + 1
    r.m = 0
  }
  const fl = () => {
    if (r.fl === 1) t.d = 1
    else if (r.fl === 2) {
      t.d = 0
      t.m++
    }
  }
  fl()
  normalize(t)
  if (r.haveWd) {
    const dow = dayOfWeek(t.y, t.m, t.d)
    if (r.wb === 2) {
      if (dow === 0 && r.weekday !== 0) r.weekday -= 7
      if (r.weekday === 0 && dow !== 0) r.weekday = 7
      t.d += r.weekday - dow
    } else {
      let diff = r.weekday - dow
      if ((r.d < 0 && diff < 0) || (r.d >= 0 && diff <= -r.wb)) diff += 7
      if (r.weekday >= 0) t.d += diff
      else t.d -= 7 - (Math.abs(r.weekday) - dow)
    }
  }
  normalize(t)
  if (t.haveRel) {
    t.us += r.us
    t.s += r.s
    t.i += r.i
    t.h += r.h
    t.d += r.d
    t.m += r.m
    t.y += r.y
  }
  fl()
  normalize(t)
  if (r.haveSp && r.spType === SP_WEEKDAY) {
    const count = r.spAmount
    const dow = dayOfWeek(t.y, t.m, t.d)
    const rem = count % 5
    t.d += Math.trunc(count / 5) * 7
    if (count > 0) {
      if (rem === 0) {
        if (dow === 0) t.d -= 2
        else if (dow === 6) t.d -= 1
      } else if (dow === 6) t.d += 1
      else if (dow + rem > 5) t.d += 2
    } else if (rem === 0) {
      if (dow === 6) t.d += 2
      else if (dow === 0) t.d += 1
    } else if (dow === 0) t.d -= 1
    else if (dow + rem < 1) t.d -= 2
    t.d += rem
  }
  normalize(t)
  t.sse = epochDays(t.y, t.m, t.d) * 86400 + t.h * 3600 + t.i * 60 + t.s
  if (t.zone === 1) t.sse -= t.z
  else if (t.zone === 2) t.sse -= t.z + t.dst * 3600
  else {
    const id = t.tz ?? tz
    const cur = tzOffset(id, t.sse)
    const after = tzOffset(id, t.sse - cur)
    let actual = after
    let at = -Infinity
    if (cur !== after)
      at = transition(id, Math.min(t.sse, t.sse - cur) - 1, Math.max(t.sse, t.sse - cur))
    if (cur === after && t.haveZone && cur >= 0 && t.dst !== 0) {
      const y = new Date(Math.min(t.sse, 253402300799) * 1000).getUTCFullYear()
      const std = Math.min(
        tzOffset(id, Date.UTC(y, 0, 1) / 1000),
        tzOffset(id, Date.UTC(y, 6, 1) / 1000)
      )
      const from = t.sse - cur - 7200
      const earlier = tzOffset(id, from)
      if (cur <= std && earlier !== after && t.sse - earlier < transition(id, from, t.sse - cur)) {
        actual = earlier
        at = -Infinity
      }
    }
    const inTransition =
      at !== -Infinity && t.sse - actual >= at + (cur - actual) && t.sse - actual < at
    t.sse += cur !== actual && !inTransition ? -actual : -cur
  }
}
/** اللحظة محلّيّةً بحقولها */
function local(sse: number, us: number, tz: string): Time {
  const t = blank()
  const l = sse + tzOffset(tz, sse)
  const days = Math.floor(l / 86400)
  const sec = l - days * 86400
  ;[t.y, t.m, t.d] = civil(days)
  t.h = Math.floor(sec / 3600)
  t.i = Math.floor((sec % 3600) / 60)
  t.s = sec % 60
  t.us = us
  t.zone = 3
  t.tz = tz
  t.sse = sse
  return t
}
function fillHoles(t: Time, now: Time, overrideTime: boolean) {
  if (!overrideTime && t.haveDate && !t.haveTime) t.h = t.i = t.s = t.us = 0
  if (t.us === UNSET)
    t.us =
      t.y !== UNSET ||
      t.m !== UNSET ||
      t.d !== UNSET ||
      t.h !== UNSET ||
      t.i !== UNSET ||
      t.s !== UNSET
        ? 0
        : now.us
  for (const k of ['y', 'm', 'd', 'h', 'i', 's'] as const) if (t[k] === UNSET) t[k] = now[k]
  if (t.zone === 0) t.zone = 3
}
export type Now = { sse: number; us: number }
export const systemNow = (): Now => {
  const ms = Date.now()
  return { sse: Math.floor(ms / 1000), us: (ms % 1000) * 1000 }
}
const FITS = 2 ** 63

/** strtotime($s) — false أو الثواني */
export function strtotime(s: string, now: Now = systemNow(), tz = APP_TZ): number | false {
  if (s === '') return false
  const t = parseTime(s)
  if (!t) return false
  fillHoles(t, local(now.sse, 0, tz), false)
  updateTs(t, tz)
  return Math.abs(t.sse) > FITS ? false : t.sse
}
/** new DateTime($s) — null إن أطلق استثناءً */
export function dateTime(s: string, now: Now = systemNow(), tz = APP_TZ): Now | null {
  if (s === '' || s === 'now') return now
  const t = parseTime(s)
  if (!t) return null
  fillHoles(t, local(now.sse, now.us, t.tz ?? tz), false)
  updateTs(t, tz)
  return { sse: t.sse, us: t.us }
}
/** date_parse($s) ثمّ checkdate(month, day, year): ما فعله validateDate بعد strtotime */
export function parsedDateIsReal(s: string): boolean {
  const t = parseTime(s)
  if (!t) return false
  // حقلٌ غائب تردّه date_parse ‏false وتقرؤه checkdate صفرًا
  const [y, m, d] = [t.y, t.m, t.d].map((v) => (v === UNSET ? 0 : v))
  return y >= 1 && y <= 32767 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}
function modify(base: Now, s: string, tz: string): Now | null {
  const m = parseTime(s)
  if (!m) return null
  const t = local(base.sse, base.us, tz)
  t.rel = m.rel
  t.haveRel = m.haveRel
  for (const k of ['y', 'm', 'd'] as const) if (m[k] !== UNSET) t[k] = m[k]
  if (m.h !== UNSET) {
    t.h = m.h
    t.i = m.i === UNSET ? 0 : m.i
    t.s = m.i === UNSET || m.s === UNSET ? 0 : m.s
  }
  if (m.us !== UNSET) t.us = m.us
  t.haveZone = 0
  // ‎«@ثوانٍ»‎ تنقل اللحظة إلى UTC أوّلًا؛ والمحلّل يكتبها 1970-01-01 بإزاحة صفر
  const epoch = m.y === 1970 && m.m === 1 && m.d === 1 && !m.h && !m.i && !m.s
  if (epoch && m.haveZone && m.zone === 1 && m.z === 0 && m.dst === 0) t.tz = 'UTC'
  updateTs(t, tz)
  return { sse: t.sse, us: t.us }
}
/** Carbon::parse($s) بمنطقة التطبيق — null إن أطلق استثناءً (ما يفعله getDateTime في المحقّق) */
export function carbonParse(input: string, now: Now = systemNow(), tz = APP_TZ): Now | null {
  if (input.startsWith('@') || (isNumericStr(input) && !/^\d{1,14}\n?$/.test(input))) {
    const n = input.startsWith('@') ? input.slice(1) : input
    // getIntegerAndDecimalParts: كلّ مجموعة أرقامٍ تُجمع، والإشارة من أوّل حرفٍ وحده
    let int = 0
    let frac = 0
    for (const chunk of n.split(/[^\d.]+/)) {
      const [a, b] = `${chunk}.`.split('.')
      int += Math.min(Number(a || 0), 9223372036854775807)
      frac += Number(`0.${b}`)
    }
    int += Math.floor(frac)
    frac -= Math.floor(frac)
    const sign = n.startsWith('-') ? -1 : 1
    let sse = sign * int
    let us = frac === 0 ? 0 : sign * Math.round(frac * 1e6)
    const delta = Math.floor(us / 1e6)
    sse += delta
    us -= delta * 1e6
    // العدد float هنا؛ فما طال عن 14 خانة يُكتب «1.7E+14» ولا يقبله createFromFormat('U u') فيمضي إلى مسار الاستثناء أدناه
    if (Math.abs(sse) < 1e14) {
      if (sse >= -62167219200 && sse <= 253402300799) return { sse, us }
      // المُنشئ يعيد قراءة اللحظة نصًّا، وسنةٌ خارج أربع خانات تُقرأ غير ما كُتبت
      const text = formatTime({ sse, us }, 'Y-m-d\\TH:i:s.u', 'UTC')
      const again = dateTime(`${text}+00:00`, now, tz)
      if (again) return again
    }
  } else {
    const direct = dateTime(input, now, tz)
    if (direct) return direct
  }
  // rawParse: عند الاستثناء ‎now()->change($time)
  let s = input.replace(/^[ \n\r\t\v\0]+|[ \n\r\t\v\0]+$/g, '').replace(
    / at |just now|after tomorrow|before yesterday/g,
    (x) =>
      (
        ({
          ' at ': ' ',
          'just now': 'now',
          'after tomorrow': 'tomorrow +1 day',
          'before yesterday': 'yesterday -1 day',
        }) as Record<string, string>
      )[x]
  )
  const m = /^(next|previous|last)\s+(\d{1,2}(h|am|pm|:\d{1,2}(:\d{1,2})?))$/i.exec(s)
  if (m) {
    const at = m[2].replaceAll('h', ':00')
    const test = modify(now, at, tz)
    if (!test) return null
    const less = test.sse < now.sse || (test.sse === now.sse && test.us < now.us)
    const more = test.sse > now.sse || (test.sse === now.sse && test.us > now.us)
    s = `${(m[1] === 'next' ? less : more) ? `${m[1]} day` : 'today'} ${at}`
  }
  return modify(now, s, tz)
}

/* ═════ DateTime::createFromFormat ═════ */
/** createFromFormat($format, $value, $tz): {sse, us} والحقول المحلّيّة، أو null لـfalse */
export function createFromFormat(
  format: string,
  value: string,
  now: Now = systemNow(),
  tz = APP_TZ
): (Now & { t: Time; tz: string }) | null {
  if (value.includes('\0'))
    throw new PhpError(
      'ValueError',
      'DateTime::createFromFormat(): Argument #2 ($datetime) must not contain any null bytes'
    )
  const s = toBytes(value).toString('latin1')
  const F = toBytes(format).toString('latin1')
  const q = new Ptr(s)
  const t = blank()
  let f = 0
  let extra = false
  const nr = (max: number) => {
    if (!q.digit()) fail('Unexpected data found.')
    return q.nr(max)
  }
  const two = () => {
    const v = nr(2)
    if (q.nrLen !== 2) fail('two digits')
    return v
  }
  const reset = (all: boolean) => {
    const z = { y: 1970, m: 1, d: 1, h: 0, i: 0, s: 0, us: 0 }
    for (const k of Object.keys(z) as Array<keyof typeof z>) if (all || t[k] === UNSET) t[k] = z[k]
    if (all) t.tz = null
  }
  try {
    while (f < F.length && q.p < s.length) {
      const c = F[f]
      switch (c) {
        case 'D':
        case 'l': {
          const u = q.relunit()
          if (!u) fail('A textual day could not be found')
          t.haveRel = t.rel.haveWd = true
          t.rel.weekday = u![1]
          t.rel.wb = 1
          break
        }
        case 'd':
        case 'j':
          t.d = nr(2)
          t.haveDate = true
          break
        case 'S':
          q.daySuffix()
          break
        case 'z': {
          const n = nr(3)
          if (t.y === UNSET) fail('day of year before year')
          t.haveDate = true
          t.m = 1
          t.d = n + 1
          const k = { ...t, h: 0, i: 0, s: 0, us: 0 }
          normalize(k)
          t.y = k.y
          t.m = k.m
          t.d = k.d
          break
        }
        case 'm':
        case 'n':
          t.m = nr(2)
          t.haveDate = true
          break
        case 'M':
        case 'F':
          t.m = q.monthWord()
          if (!t.m) fail('A textual month could not be found')
          t.haveDate = true
          break
        case 'y': {
          const y = nr(2)
          t.y = year(y, q.nrLen)
          t.haveDate = true
          break
        }
        case 'Y':
          t.y = nr(4)
          t.haveDate = true
          break
        case 'X':
        case 'x':
          if (!/[+\-0-9]/.test(q.c)) fail('Unexpected data found.')
          t.y = q.signed(19)
          t.haveDate = true
          break
        case 'g':
        case 'h':
          t.h = nr(2)
          if (t.h > 12) fail('Hour cannot be higher than 12')
          t.haveTime = 1
          break
        case 'G':
        case 'H':
          t.h = nr(2)
          t.haveTime = 1
          break
        case 'a':
        case 'A': {
          if (t.h === UNSET) fail('Meridian can only come after an hour has been found')
          q.word(/[^AaPp\0]*/y)
          const m = /(?:([aA])|[pP])(?:\.[mM]\.|[mM])/y
          m.lastIndex = q.p
          const h = m.exec(s)
          if (!h) fail('A meridian could not be found')
          q.p = m.lastIndex
          t.h += h![1] ? (t.h === 12 ? -12 : 0) : t.h !== 12 ? 12 : 0
          t.haveTime = 1
          break
        }
        case 'i':
          t.i = two()
          t.haveTime = 1
          break
        case 's':
          t.s = two()
          t.haveTime = 1
          break
        case 'u': {
          const n = nr(6)
          t.us = Math.trunc(n * 10 ** (6 - q.nrLen))
          break
        }
        case 'v': {
          const n = nr(3)
          t.us = Math.trunc(n * 10 ** (3 - q.nrLen) * 1000)
          break
        }
        case ' ':
          q.spaces()
          break
        case 'U': {
          if (!/[+\-0-9]/.test(q.c)) fail('Unexpected data found.')
          const v = q.signed(24)
          const l = local(v, 0, 'UTC')
          Object.assign(t, {
            y: l.y,
            m: l.m,
            d: l.d,
            h: l.h,
            i: l.i,
            s: l.s,
            us: 0,
            haveZone: 1,
            zone: 1,
            z: 0,
            dst: 0,
          })
          break
        }
        case 'e':
        case 'p':
        case 'P':
        case 'T':
        case 'O':
          t.z = parseZone(q, t)
          t.haveZone = 1
          break
        case '#':
          if (!/[;:/.,\-()]/.test(q.c)) fail('The separation symbol could not be found')
          q.p++
          break
        case ';':
        case ':':
        case '/':
        case '.':
        case ',':
        case '-':
        case '(':
        case ')':
          if (q.c !== c) fail('The separation symbol could not be found')
          q.p++
          break
        case '!':
          reset(true)
          break
        case '|':
          reset(false)
          break
        case '?':
          q.p++
          break
        case '\\':
          if (f + 1 >= F.length) fail('Escaped character expected')
          f++
          if (q.c !== F[f]) fail('The escaped character could not be found')
          q.p++
          break
        case '*':
          q.p++
          q.word(/[^ \t.,:;/\-0-9\0]*/y)
          break
        case '+':
          extra = true
          break
        default:
          if (q.c !== c) fail('The format separator does not match')
          q.p++
      }
      f++
    }
    if (q.p < s.length && !extra) fail('Trailing data')
    for (; f < F.length; f++) {
      if (F[f] === '!') reset(true)
      else if (F[f] === '|') reset(false)
      else if (F[f] !== '+') fail('Not enough data available to satisfy format')
    }
  } catch (e) {
    if (e instanceof ParseFail) return null
    throw e
  }
  if (t.h !== UNSET || t.i !== UNSET || t.s !== UNSET || t.us !== UNSET)
    for (const k of ['h', 'i', 's', 'us'] as const) if (t[k] === UNSET) t[k] = 0
  const zone = t.zone === 1 || t.zone === 2 ? null : (t.tz ?? tz)
  fillHoles(t, local(now.sse, now.us, zone ?? 'UTC'), true)
  updateTs(t, tz)
  return { sse: t.sse, us: t.us, t, tz: zone ?? 'UTC' }
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MNAMES = [
  '',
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
/** DateTime::format للحروف التي لا تحتاج اسم المنطقة؛ وما سواها يُطلق خطأً صريحًا بدل نتيجةٍ خاطئة */
export function formatTime(d: Now, format: string, tz = APP_TZ): string {
  const t = local(d.sse, d.us, tz)
  const p = (n: number, w = 2) => String(Math.abs(n)).padStart(w, '0')
  const dow = dayOfWeek(t.y, t.m, t.d)
  const h12 = t.h % 12 || 12
  let out = ''
  for (let i = 0; i < format.length; i++) {
    const c = format[i]
    switch (c) {
      case 'd':
        out += p(t.d)
        break
      case 'j':
        out += t.d
        break
      case 'D':
        out += DAYS[dow].slice(0, 3)
        break
      case 'l':
        out += DAYS[dow]
        break
      case 'N':
        out += dow || 7
        break
      case 'w':
        out += dow
        break
      case 'S':
        out +=
          t.d % 10 === 1 && t.d !== 11
            ? 'st'
            : t.d % 10 === 2 && t.d !== 12
              ? 'nd'
              : t.d % 10 === 3 && t.d !== 13
                ? 'rd'
                : 'th'
        break
      case 'z':
        out += epochDays(t.y, t.m, t.d) - epochDays(t.y, 1, 1)
        break
      case 'm':
        out += p(t.m)
        break
      case 'n':
        out += t.m
        break
      case 'M':
        out += MNAMES[t.m].slice(0, 3)
        break
      case 'F':
        out += MNAMES[t.m]
        break
      case 't':
        out += daysInMonth(t.y, t.m)
        break
      case 'L':
        out += isLeap(t.y) ? 1 : 0
        break
      case 'Y':
        out += (t.y < 0 ? '-' : '') + p(t.y, 4)
        break
      case 'y':
        out += p(t.y % 100)
        break
      case 'a':
        out += t.h >= 12 ? 'pm' : 'am'
        break
      case 'A':
        out += t.h >= 12 ? 'PM' : 'AM'
        break
      case 'g':
        out += h12
        break
      case 'G':
        out += t.h
        break
      case 'h':
        out += p(h12)
        break
      case 'H':
        out += p(t.h)
        break
      case 'i':
        out += p(t.i)
        break
      case 's':
        out += p(t.s)
        break
      case 'u':
        out += p(t.us, 6)
        break
      case 'v':
        out += p(Math.trunc(t.us / 1000), 3)
        break
      case 'U':
        out += t.sse
        break
      case '\\':
        if (i + 1 < format.length) out += format[++i]
        break
      default:
        if (/[A-Za-z]/.test(c) && 'eIOPpTZcrBoWXx'.includes(c))
          throw new Error(`formatTime: الحرف ${c} غير منقول`)
        out += c
    }
  }
  return out
}
