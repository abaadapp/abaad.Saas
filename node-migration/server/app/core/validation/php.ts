/**
 * C1 — قيم PHP في TypeScript وأوّليّاتها كما تعمل في PHP 8.4، لمحرّك التحقّق وتطبيع المدخلات.
 *
 *   null · boolean · number (الصحيح int، وغير الصحيح float) · bigint (int فوق 2^53) · PhpFloat (float بقيمةٍ صحيحة أو inf/nan) · string · PhpArray (مصفوفةٌ مرتّبة) · كائن (ملفّ مرفوع)
 *
 * النصّ في PHP بايتات. النصّ هنا نصّ JS، والبايت الذي لا يصلح UTF-8 يُحمل كـU+DC80..U+DCFF (surrogateescape) فلا يضيع:
 * `toBytes`/`fromBytes` عكسان، و`validUtf8` تقول أيحمل النصّ بايتًا فاسدًا.
 */
export class PhpFloat {
  constructor(public readonly value: number) {}
}
/** استثناء PHP الذي يصير 500 في Laravel (خطأ برمجيّ أو TypeError…)؛ `php` صنفُه هناك */
export class PhpError extends Error {
  constructor(
    public readonly php: string,
    message: string
  ) {
    super(message)
    this.name = 'PhpError'
  }
}
export type PhpKey = string | number
export type PhpValue = null | boolean | number | bigint | PhpFloat | string | PhpArray | object

const INT_KEY = /^(0|-?[1-9]\d*)$/
/** مفتاح مصفوفة PHP: «12» تصير 12، و«012» و«1.5» تبقى نصًّا */
export const phpKey = (k: PhpKey): PhpKey =>
  typeof k === 'string' && k.length < 18 && INT_KEY.test(k) && Number.isSafeInteger(Number(k))
    ? Number(k)
    : k

/** مصفوفة PHP: مرتّبة بالإدراج، مفاتيحها int أو نصّ */
export class PhpArray {
  readonly m = new Map<PhpKey, PhpValue>()
  /** nNextFreeElement: الأوّل 0، وبعد مفتاحٍ سالبٍ n يكون n+1 (‏PHP 8.3+) */
  private next: number | null = null
  static list(values: Iterable<PhpValue>): PhpArray {
    const a = new PhpArray()
    for (const v of values) a.push(v)
    return a
  }
  static of(entries: Iterable<readonly [PhpKey, PhpValue]>): PhpArray {
    const a = new PhpArray()
    for (const [k, v] of entries) a.set(k, v)
    return a
  }
  get size() {
    return this.m.size
  }
  has(k: PhpKey) {
    return this.m.has(phpKey(k))
  }
  get(k: PhpKey): PhpValue | undefined {
    return this.m.get(phpKey(k))
  }
  set(k: PhpKey, v: PhpValue) {
    const key = phpKey(k)
    this.m.set(key, v)
    if (typeof key === 'number' && (this.next === null || key >= this.next)) this.next = key + 1
  }
  push(v: PhpValue) {
    this.set(this.next ?? 0, v)
  }
  delete(k: PhpKey) {
    this.m.delete(phpKey(k))
  }
  keys(): PhpKey[] {
    return [...this.m.keys()]
  }
  values(): PhpValue[] {
    return [...this.m.values()]
  }
  entries() {
    return this.m.entries()
  }
  isList(): boolean {
    let i = 0
    for (const k of this.m.keys()) if (k !== i++) return false
    return true
  }
  clone(): PhpArray {
    const a = new PhpArray()
    for (const [k, v] of this.m) a.m.set(k, v instanceof PhpArray ? v.clone() : v)
    a.next = this.next
    return a
  }
}
export const isArr = (v: unknown): v is PhpArray => v instanceof PhpArray
export const isInt = (v: unknown): v is number | bigint =>
  typeof v === 'bigint' || (typeof v === 'number' && Number.isInteger(v))
export const isFloat = (v: unknown): v is number | PhpFloat =>
  v instanceof PhpFloat || (typeof v === 'number' && !Number.isInteger(v))
export const isObj = (v: unknown): v is object =>
  typeof v === 'object' && v !== null && !(v instanceof PhpArray) && !(v instanceof PhpFloat)
export const isScalar = (v: unknown) => v !== null && v !== undefined && !isArr(v) && !isObj(v)
/** float يحفظ أنّه float ولو كان صحيح القيمة */
export const float = (n: number): number | PhpFloat =>
  Number.isInteger(n) || !Number.isFinite(n) ? new PhpFloat(n) : n
export const gettype = (v: PhpValue): string =>
  v === null
    ? 'NULL'
    : typeof v === 'boolean'
      ? 'boolean'
      : isInt(v)
        ? 'integer'
        : isFloat(v)
          ? 'double'
          : typeof v === 'string'
            ? 'string'
            : isArr(v)
              ? 'array'
              : 'object'

/** قيمة JS (كائن/مصفوفة/قيمة) إلى قيمة PHP. undefined ⇒ null */
export function fromJs(v: unknown): PhpValue {
  if (v === undefined || v === null) return null
  if (Array.isArray(v)) return PhpArray.list(v.map(fromJs))
  if (v instanceof Map) return PhpArray.of([...v].map(([k, x]) => [k, fromJs(x)] as const))
  if (typeof v === 'number' && !Number.isFinite(v)) return new PhpFloat(v)
  if (
    typeof v === 'object' &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
  )
    return PhpArray.of(Object.entries(v).map(([k, x]) => [k, fromJs(x)] as const))
  return v as PhpValue
}
/** قيمة PHP إلى JS: القائمة مصفوفة، وغيرها كائن (المصفوفة الفارغة `[]` كما في json_encode) */
export function toJs(v: PhpValue): any {
  if (v instanceof PhpFloat) return v.value
  if (!isArr(v)) return v
  if (v.isList()) return v.values().map(toJs)
  const o: Record<string, any> = {}
  for (const [k, x] of v.entries())
    Object.defineProperty(o, String(k), {
      value: toJs(x),
      enumerable: true,
      writable: true,
      configurable: true,
    })
  return o
}

/* ───── البايتات ───── */
const ESC = /[\uDC80-\uDCFF]/
const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
export function fromBytes(b: Uint8Array): string {
  try {
    return strict.decode(b)
  } catch {
    /* فيه بايت فاسد */
  }
  let out = ''
  for (let i = 0; i < b.length;) {
    const c = b[i]
    const n =
      c < 0x80
        ? 1
        : c >= 0xc2 && c <= 0xdf
          ? 2
          : c >= 0xe0 && c <= 0xef
            ? 3
            : c >= 0xf0 && c <= 0xf4
              ? 4
              : 0
    let ok: string | null = null
    if (n && i + n <= b.length) {
      try {
        ok = strict.decode(b.subarray(i, i + n))
      } catch {
        /* فاسد */
      }
    }
    if (ok !== null) {
      out += ok
      i += n
    } else {
      out += String.fromCharCode(0xdc00 + c)
      i++
    }
  }
  return out
}
/** أيحمل بايتًا لا يصلح UTF-8؟ — البديل المنخفض المفرد وحده؛ والزوج السليم حرف */
export function validUtf8(s: string): boolean {
  if (!ESC.test(s)) return true
  return !/(?<![\uD800-\uDBFF])[\uDC80-\uDCFF]/.test(s)
}
export function toBytes(s: string): Buffer {
  if (validUtf8(s)) return Buffer.from(s, 'utf8')
  const parts: Buffer[] = []
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    parts.push(
      ch.length === 1 && c >= 0xdc80 && c <= 0xdcff
        ? Buffer.from([c - 0xdc00])
        : Buffer.from(ch, 'utf8')
    )
  }
  return Buffer.concat(parts)
}
const ASCII = /^\p{ASCII}*$/u
export const strlen = (s: string) => (ASCII.test(s) ? s.length : toBytes(s).length)
const loose = new TextDecoder('utf-8', { ignoreBOM: true })
/** كما تفكّه mbstring: كلّ تتابعٍ فاسد (أطول جزءٍ صالح) حرفٌ واحد «?» */
const mbDecode = (s: string) =>
  validUtf8(s) ? s : loose.decode(toBytes(s)).replaceAll('\ufffd', '?')
/** mb_strlen بترميز UTF-8 */
export function mbStrlen(s: string): number {
  let n = 0
  for (const char of mbDecode(s)) n += char === '' ? 0 : 1
  return n
}

/* ───── النصوص ───── */
export const trim = (s: string) => s.replace(/^[ \n\r\t\v\0]+|[ \n\r\t\v\0]+$/g, '')
export const lower = (s: string) => mbDecode(s).toLowerCase()
export const upper = (s: string) => mbDecode(s).toUpperCase()
export function ucfirst(s: string): string {
  s = mbDecode(s)
  const c = s.codePointAt(0)
  if (c === undefined) return ''
  const f = String.fromCodePoint(c)
  return upper(f) + s.slice(f.length)
}
const snakeCache = new Map<string, string>()
export function snake(value: string): string {
  let r = snakeCache.get(value)
  if (r !== undefined) return r
  r = value
  if (!/^[a-z]+$/.test(value)) {
    r = value.replace(/(^|[ \t\r\n\f\v])([a-z])/g, (_, a, b) => a + b.toUpperCase()) // ucwords
    r = r.replace(/[\s\u0085\u180e]+/gu, '')
    r = lower(r.replace(/([^\n])(?=[A-Z])/gu, '$1_'))
  }
  if (snakeCache.size < 5000) snakeCache.set(value, r)
  return r
}
export const studly = (value: string) =>
  value
    .replace(/[-_]/g, ' ')
    .split(/\s+/u)
    .filter((w) => w !== '')
    .map(ucfirst)
    .join('')
export const pregQuote = (s: string) =>
  s.replace(/[.\\+*?[^\]$(){}=!<>|:\-#/&]/g, (c) => (c === '&' ? c : '\\' + c))
/** تهريب نصٍّ داخل RegExp بعلم u */
export const reEsc = (s: string) => s.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')
/** str_replace بقائمتين: كلّ بحثٍ يمرّ على ناتج ما قبله */
export function strReplace(pairs: Array<[string, string]>, subject: string): string {
  for (const [a, b] of pairs) if (a !== '') subject = subject.split(a).join(b)
  return subject
}
/** Str::is بنمطٍ واحد */
export function strIs(pattern: string, value: string): boolean {
  if (pattern === '*' || pattern === value) return true
  if (!validUtf8(pattern)) throw new PhpError('ErrorException', 'preg_match(): Compilation failed')
  if (!validUtf8(value)) return false
  return new RegExp('^' + pattern.split('*').map(reEsc).join('.*') + '$', 'su').test(value)
}

/* ───── الأعداد ───── */
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
export const isNumericStr = (s: string) => NUMERIC.test(s)
export const isNumeric = (v: PhpValue | undefined): boolean =>
  typeof v === 'number' ||
  typeof v === 'bigint' ||
  v instanceof PhpFloat ||
  (typeof v === 'string' && NUMERIC.test(v))
const I64_MAX = 9223372036854775807n
const I64_MIN = -9223372036854775808n

/** خاناتٌ مدوَّرة إلى `k` رقمًا معنويًّا (نصفُ القيمة المضبوط إلى الزوجيّ كما في zend_dtoa) وموضع الفاصلة */
function sig(n: number, k: number): [string, number] {
  const [mant, e] = Math.abs(n).toExponential(100).split('e')
  const all = mant.replace('.', '')
  let head = all.slice(0, k)
  let at = Number(e) + 1
  const rest = all.slice(k)
  // نصفٌ تامٌّ يُقرَّب إلى الزوجيّ: يُترك الرأسُ بأصفاره، كما في PHP (6.8353512808680E+14)
  if (/^50*$/.test(rest) && Number(head[k - 1]) % 2 === 0) return [head, at]
  if (
    rest[0] > '5' ||
    (rest[0] === '5' && (/[1-9]/.test(rest.slice(1)) || Number(head[k - 1]) % 2 === 1))
  ) {
    head = String(BigInt(head) + 1n)
    if (head.length > k) at++
  }
  return [head.replace(/0+$/, ''), at]
}
/** zend_gcvt: عشريٌّ ما كان موضع الفاصلة بين -3 والدقّة، وإلّا أسّيّ */
function gcvt(neg: boolean, digits: string, decpt: number, precision: number, E: string): string {
  const sign = neg ? '-' : ''
  if (decpt < -3 || decpt > precision)
    return `${sign}${digits[0]}.${digits.slice(1) || '0'}${E}${decpt - 1 < 0 ? '-' : '+'}${Math.abs(decpt - 1)}`
  if (decpt <= 0) return `${sign}0.${'0'.repeat(-decpt)}${digits}`
  if (digits.length <= decpt) return sign + digits + '0'.repeat(decpt - digits.length)
  return `${sign}${digits.slice(0, decpt)}.${digits.slice(decpt)}`
}
/** ‎(string) $float‎ بـprecision=14 (إعداد PHP الافتراضيّ) */
export function floatToString(n: number, precision = 14): string {
  if (Number.isNaN(n)) return 'NAN'
  if (!Number.isFinite(n)) return n > 0 ? 'INF' : '-INF'
  if (n === 0) return Object.is(n, -0) ? '-0' : '0'
  const [d, at] = sig(n, precision)
  return gcvt(n < 0, d, at, precision, 'E')
}
/** json_encode(float) بـserialize_precision=-1: أقصر تمثيل */
function floatToJson(n: number): string {
  const [mant, e] = Math.abs(n).toExponential().split('e')
  return gcvt(n < 0, mant.replace('.', ''), Number(e) + 1, 17, 'e')
}
/** ‎(string) $v‎ — المصفوفة تُطلق ErrorException في Laravel («Array to string conversion») */
export function str(v: PhpValue | undefined): string {
  if (v === null || v === undefined || v === false) return ''
  if (v === true) return '1'
  if (typeof v === 'string') return v
  if (typeof v === 'bigint') return String(v)
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : floatToString(v)
  if (v instanceof PhpFloat) return floatToString(v.value)
  if (isArr(v)) throw new PhpError('ErrorException', 'Array to string conversion')
  const s = (v as any).phpString
  if (typeof s === 'function') return s.call(v)
  throw new PhpError('Error', 'Object could not be converted to string')
}
/** نصٌّ عدديّ ⇒ int (bigint) أو float، كما تقرؤه zend_strtod/_is_numeric_string */
function numOf(s: string): { i?: bigint; d: number; oflow: number } {
  const t = s.trim()
  if (/^[+-]?\d+$/.test(t)) {
    const b = BigInt(t.replace(/^\+/, ''))
    if (b >= I64_MIN && b <= I64_MAX) return { i: b, d: Number(b), oflow: 0 }
    return { d: Number(t), oflow: b > 0n ? 1 : -1 }
  }
  return { d: Number(t.replace(/^([+-]?)\./, '$10.')), oflow: 0 }
}
/** مقارنة نصّين رخوةً (zendi_smart_str_compare): <0 أو 0 أو >0؛ والنصّان العدديّان يُقارنان عددًا */
export function smartCompare(a: string, b: string): number {
  if (NUMERIC.test(a) && NUMERIC.test(b)) {
    const x = numOf(a)
    const y = numOf(b)
    if (x.i !== undefined && y.i !== undefined) return x.i < y.i ? -1 : x.i > y.i ? 1 : 0
    // int أمام عددٍ فاض عن 64 بتًّا: الفائض أبعد، بلا تحويلٍ يُضيّع الفرق
    if (x.i !== undefined && y.oflow) return -y.oflow
    if (y.i !== undefined && x.oflow) return x.oflow
    if (!(x.oflow !== 0 && x.oflow === y.oflow && x.d - y.d === 0)) {
      return x.d < y.d ? -1 : x.d > y.d ? 1 : 0
    }
  }
  return a === b ? 0 : Buffer.compare(toBytes(a), toBytes(b))
}
/** `==` بين قيمتين كما في PHP 8 */
export function looseEq(a: PhpValue, b: PhpValue): boolean {
  if (typeof a === 'string' && typeof b === 'string') return a === b || smartCompare(a, b) === 0
  if (typeof a === 'boolean' || typeof b === 'boolean' || a === null || b === null) {
    if (a === null && typeof b === 'string') return b === ''
    if (b === null && typeof a === 'string') return a === ''
    return truthy(a) === truthy(b)
  }
  if (isArr(a) || isArr(b)) {
    if (!isArr(a) || !isArr(b) || a.size !== b.size) return false
    for (const [k, v] of a.entries()) if (!b.has(k) || !looseEq(v, b.get(k)!)) return false
    return true
  }
  if (isObj(a) || isObj(b)) return a === b
  if (typeof a === 'string' || typeof b === 'string') {
    const [s, n] = typeof a === 'string' ? [a, b] : [b as string, a]
    if (NUMERIC.test(s)) return numEq(numOf(s).i ?? numOf(s).d, n as any)
    return s === str(n)
  }
  return numEq(a as any, b as any)
}
const numEq = (a: number | bigint | PhpFloat, b: number | bigint | PhpFloat) => {
  if (isFloat(a) || isFloat(b))
    return (
      Number(a instanceof PhpFloat ? a.value : a) === Number(b instanceof PhpFloat ? b.value : b)
    )
  return BigInt(a as number | bigint) === BigInt(b as number | bigint)
}
export function truthy(v: PhpValue): boolean {
  if (v instanceof PhpFloat) return v.value !== 0
  if (isArr(v)) return v.size > 0
  if (typeof v === 'string') return v !== '' && v !== '0'
  return !!v
}
/** `===` بين قيمتين كما في PHP (المصفوفتان بالمفاتيح نفسها وترتيبها وأنواعها) */
export function identical(a: PhpValue, b: PhpValue): boolean {
  if (isArr(a) && isArr(b)) {
    if (a.size !== b.size) return false
    const eb = [...b.entries()]
    let i = 0
    for (const [k, v] of a.entries()) {
      const [k2, v2] = eb[i++]
      if (k !== k2 || !identical(v, v2)) return false
    }
    return true
  }
  if (a instanceof PhpFloat || b instanceof PhpFloat)
    return isFloat(a) && isFloat(b) && numEq(a as any, b as any)
  return a === b
}
/** filter_var(…, FILTER_VALIDATE_INT) !== false — والقيمة عددًا */
export function filterInt(v: PhpValue): bigint | false {
  if (isArr(v) || isObj(v)) return false
  const s = trim(str(v))
  if (!/^(0|[+-]0|[+-]?[1-9]\d*)$/.test(s)) return false
  if (s.length > 20) return false
  const b = BigInt(s.replace(/^\+/, ''))
  return b >= I64_MIN && b <= I64_MAX ? b : false
}

const narrow = (b: bigint): number | bigint => (Number.isSafeInteger(Number(b)) ? Number(b) : b)
/** ‎(int) $v‎ — number، أو bigint فوق 2^53. ما جاوز 64 بتًّا: النصُّ يقف عند الحدّ، والعائم يُلتفّ */
export function toInt(v: PhpValue): number | bigint {
  if (v === null || typeof v === 'boolean') return Number(v)
  if (typeof v === 'bigint') return v
  if (isArr(v)) return v.size ? 1 : 0
  if (typeof v === 'number' || v instanceof PhpFloat) {
    const d = v instanceof PhpFloat ? v.value : v
    return Number.isFinite(d) ? narrow(BigInt.asIntN(64, BigInt(Math.trunc(d)))) : 0
  }
  if (typeof v !== 'string')
    throw new PhpError('ErrorException', 'Object could not be converted to int')
  const m = /^[ \t\n\r\v\f]*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/.exec(v)
  if (!m) return 0
  const digits = m[1].replace(/^\+/, '')
  const d = Math.trunc(Number(digits))
  if (!Number.isFinite(d)) return 0
  const b = BigInt(/^-?\d+$/.test(digits) ? digits : d)
  return narrow(b > I64_MAX ? I64_MAX : b < I64_MIN ? I64_MIN : b)
}

/* ───── كسورٌ عشريّة دقيقة (Brick\Math\BigNumber) ───── */
export type Dec = { u: bigint; s: number }
/** BigNumber::of(نصّ): NumberFormatException لما ليس عددًا (لا يلتقطه Laravel فيصير 500) */
export function dec(s: string): Dec {
  const m = /^([-+])?(\d+)?(\.)?(\d+)?(?:[eE]([-+]?\d+))?$/.exec(s)
  if (!m || (m[2] === undefined && m[4] === undefined))
    throw new PhpError(
      'Brick\\Math\\Exception\\NumberFormatException',
      `Value "${s}" does not represent a valid number.`
    )
  const frac = m[4] ?? ''
  let u = BigInt((m[2] ?? '') + frac || '0')
  if (m[1] === '-') u = -u
  let scale = frac.length - Number(m[5] ?? 0)
  if (scale < 0) {
    u *= 10n ** BigInt(-scale)
    scale = 0
  }
  return { u, s: scale }
}
export function decCmp(a: Dec, b: Dec): number {
  const k = Math.max(a.s, b.s)
  const x = a.u * 10n ** BigInt(k - a.s)
  const y = b.u * 10n ** BigInt(k - b.s)
  return x < y ? -1 : x > y ? 1 : 0
}

/** str_getcsv($s, ',', '"', '\\') — ترجمة php_fgetcsv حالةً بحالة، على البايتات */
export function strGetcsv(input: string): Array<string | null> {
  const buf = ASCII.test(input) ? input : toBytes(input).toString('latin1')
  const back = buf === input ? (s: string) => s : (s: string) => fromBytes(Buffer.from(s, 'latin1'))
  const trail = (s: string) =>
    s.endsWith('\r\n') ? s.length - 2 : /[\r\n]$/.test(s) ? s.length - 1 : s.length
  const out: Array<string | null> = []
  const limit = trail(buf)
  const tail = buf.slice(limit)
  let p = 0
  let more = true
  let first = true
  while (more) {
    let inc = p < limit
    if (inc) {
      let t = p
      while (buf[t] !== ',' && /[ \t\n\r\v\f]/.test(buf[t] ?? '')) t++
      if (buf[t] === '"' && t < limit) p = t
    }
    if (first && p === limit) return [null]
    first = false
    let field = ''
    if (inc && buf[p] === '"') {
      let state = 0
      let from = ++p // 0 داخل الاقتباس، 1 بعد «\»، 2 بعد علامة اقتباس
      for (inc = p < limit; ; inc = p < limit) {
        if (!inc) {
          if (state === 2) {
            field += buf.slice(from, p - 1)
            from = p
          } else {
            field += buf.slice(from, p) + tail
            from = p
          } // لم يُغلق: يُلحق آخر السطر
          break
        }
        if (state === 1) {
          p++
          state = 0
        } else if (state === 2) {
          if (buf[p] !== '"') {
            field += buf.slice(from, p - 1)
            from = p
            break
          }
          field += buf.slice(from, p)
          from = ++p
          state = 0
        } else {
          if (buf[p] === '"') state = 2
          else if (buf[p] === '\\') state = 1
          p++
        }
      }
      while (inc && buf[p] !== ',') {
        p++
        inc = p < limit
      }
      field += buf.slice(from, p)
      if (inc) p++
    } else {
      const from = p
      while (inc && buf[p] !== ',') {
        p++
        inc = p < limit
      }
      field = buf.slice(from, p)
      field = field.slice(0, trail(field))
      if (buf[p] === ',') p++
    }
    out.push(back(field))
    more = inc
  }
  return out
}

/* ───── JSON ───── */
/** json_validate($s) */
export function jsonValidate(s: string): boolean {
  try {
    jsonDecode(s)
    return true
  } catch {
    return false
  }
}
/** json_decode($s, true): أعدادٌ بأنواعها، ومفاتيح بترتيبها، والأخير يغلب */
export function jsonDecode(s: string, depth = 512): PhpValue {
  if (!validUtf8(s)) throw new SyntaxError('Malformed UTF-8')
  let i = 0
  const err = (): never => {
    throw new SyntaxError(`json syntax error at ${i}`)
  }
  const ws = () => {
    while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\n' || s[i] === '\r')) i++
  }
  const NUM = /-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y
  const string = (): string => {
    let out = ''
    i++
    for (;;) {
      const c = s[i]
      if (c === undefined || c < ' ') err()
      if (c === '"') {
        i++
        return out
      }
      if (c !== '\\') {
        out += c
        i++
        continue
      }
      const e = s[i + 1]
      const at = '"\\/bfnrt'.indexOf(e ?? '\0')
      if (at >= 0) {
        out += '"\\/\b\f\n\r\t'[at]
        i += 2
        continue
      }
      const hex = (k: number) => {
        const h = s.slice(k, k + 4)
        return /^[0-9a-fA-F]{4}$/.test(h) ? Number.parseInt(h, 16) : -1
      }
      if (e !== 'u') err()
      const a = hex(i + 2)
      if (a < 0) err()
      if (a >= 0xd800 && a <= 0xdbff) {
        const b = s[i + 6] === '\\' && s[i + 7] === 'u' ? hex(i + 8) : -1
        if (b < 0xdc00 || b > 0xdfff) err() // Single unpaired high surrogate
        out += String.fromCharCode(a, b)
        i += 12
        continue
      }
      if (a >= 0xdc00 && a <= 0xdfff) err()
      out += String.fromCharCode(a)
      i += 6
    }
  }
  const value = (d: number): PhpValue => {
    ws()
    const c = s[i]
    if (c === '"') return string()
    if (c === '{' || c === '[') {
      if (d >= depth - 1) throw new SyntaxError('Maximum stack depth exceeded')
      const a = new PhpArray()
      const close = c === '{' ? '}' : ']'
      i++
      ws()
      if (s[i] === close) {
        i++
        return a
      }
      for (;;) {
        if (close === '}') {
          ws()
          if (s[i] !== '"') err()
          const k = string()
          ws()
          if (s[i] !== ':') err()
          i++
          a.set(k, value(d + 1))
        } else a.push(value(d + 1))
        ws()
        if (s[i] === ',') {
          i++
          continue
        }
        if (s[i] === close) {
          i++
          return a
        }
        err()
      }
    }
    const w = /true|false|null/y
    w.lastIndex = i
    const word = w.exec(s)
    if (word) {
      i += word[0].length
      return word[0] === 'null' ? null : word[0] === 'true'
    }
    NUM.lastIndex = i
    const m = NUM.exec(s)
    if (!m) return err()
    i += m[0].length
    if (m[1] !== undefined || m[2] !== undefined) return float(Number(m[0]))
    const b = BigInt(m[0])
    if (b < I64_MIN || b > I64_MAX) return float(Number(m[0]))
    return Number.isSafeInteger(Number(b)) ? Number(b) : b
  }
  const v = value(0)
  ws()
  if (i !== s.length) err()
  return v
}
/** json_encode($v) بلا أعلام (كما يردّ Laravel JsonResponse): ‎\uXXXX‎ لغير ASCII و‎\/‎ */
export function jsonEncode(v: any): string {
  if (v instanceof PhpFloat || (typeof v === 'number' && !Number.isInteger(v))) {
    const n = v instanceof PhpFloat ? v.value : v
    if (!Number.isFinite(n))
      throw new PhpError('InvalidArgumentException', 'Inf and NaN cannot be JSON encoded')
    return n === 0 ? (Object.is(n, -0) ? '-0' : '0') : floatToJson(n)
  }
  if (typeof v === 'string') {
    if (!validUtf8(v))
      throw new PhpError(
        'InvalidArgumentException',
        'Malformed UTF-8 characters, possibly incorrectly encoded'
      )
    return JSON.stringify(v)
      .replace(/\//g, '\\/')
      .replace(/[\u007f-\uffff]/g, (c) =>
        c === '\x7f' ? c : '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')
      )
  }
  if (typeof v === 'bigint') return String(v)
  if (v === null || v === undefined) return 'null'
  if (typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(jsonEncode).join(',') + ']'
  if (isArr(v))
    return v.isList()
      ? '[' + v.values().map(jsonEncode).join(',') + ']'
      : '{' +
          [...v.entries()].map(([k, x]) => jsonEncode(String(k)) + ':' + jsonEncode(x)).join(',') +
          '}'
  if (v instanceof Map) return jsonEncode(PhpArray.of(v))
  return (
    '{' +
    Object.entries(v)
      .map(([k, x]) => jsonEncode(k) + ':' + jsonEncode(x))
      .join(',') +
    '}'
  )
}
