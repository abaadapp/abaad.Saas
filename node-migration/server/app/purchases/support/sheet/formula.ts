/**
 * C11 — حاسبُ صيغ PhpSpreadsheet بقدر ما يبلغه ملفُّ استيراد: العواملُ والمراجعُ والنطاقات ودوالُّ النصّ والحساب والمنطق الشائعة.
 * دالّةٌ يعرفها PhpSpreadsheet ولا تُحسب هنا: ‎Unsupported‎، فتُؤخذ القيمةُ المحفوظةُ في الملفّ إن وُجدت. وخطأُ الصيغة نفسُه (‎Refused‎) يردّ الملفّ كما في Laravel.
 */
import { float14 } from '../../../t3/money.js'
import { roundN } from '../../../t5/round.js'
import { FUNCTIONS } from './tables.js'

export class Unsupported extends Error {}
class Refused extends Error {}
/** ما يجعل DefaultValueBinder يعدّ «=…» نصًّا لا صيغة */
class NotFormula extends Error {}

type Scalar = string | number | boolean | null
class Matrix {
  /** `at` موضعُ أوّل خليّةٍ من النطاق في الورقة */
  constructor(
    readonly rows: Scalar[][],
    readonly at: [number, number] = [-1, -1],
    /** هل تُعدّ خلاياه خلايا؟ ناتجُ دالّةٍ متعدّدة الوسائط قيمٌ مكتوبة */
    readonly cells = true
  ) {}
  get single(): boolean {
    return this.rows.length === 1 && this.rows[0].length === 1
  }
  get flat(): Scalar[] {
    return this.rows.flat()
  }
}
type Value = Scalar | Matrix
type Expr =
  | { k: 'value'; v: Scalar; float?: boolean }
  | { k: 'name'; v: string }
  | { k: 'ref'; a: [number, number]; b: [number | null, number] }
  | { k: 'sheet' }
  | { k: 'neg' | 'percent'; x: Expr }
  | { k: 'op'; op: string; l: Expr; r: Expr }
  | { k: 'call'; name: string; args: Expr[] }

const ERRORS = new Set(['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#GETTING_DATA', '#SPILL!', '#CONNECT!', '#BLOCKED!', '#UNKNOWN!', '#FIELD!', '#CALC!'])
const isError = (v: Scalar): boolean => typeof v === 'string' && ERRORS.has(v)
const PRECEDENCE: Record<string, number> = { '^': 4, '*': 3, '/': 3, '+': 2, '-': 2, '&': 1, '>': 0, '<': 0, '=': 0, '>=': 0, '<=': 0, '<>': 0 }
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
const letters = (s: string) => [...s.toUpperCase()].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1

// ───── القراءة ─────
const SHEET = `(?:(?:[^\\s,!&%^/*+<>=:\`"'-]*|'(?:[^']|'')*'|"(?:[^"]|"")+")!)`
const TOKEN = new RegExp(
  `^(?:(?<string>"(?:[^"]|"")*")|@?(?:_xlfn\\.)?(?:_xlws\\.)?(?<call>(?:__xludf\\.)?\\p{L}[\\p{L}\\p{N}.]*)\\s*\\(|(?<sheet>${SHEET})?\\$?(?<col>[a-z]{1,3})\\$?(?<row>\\d{1,7})(?![\\w.\\p{L}\\p{N}])|(?<columns>\\$?[a-z]{1,3}:\\$?[a-z]{1,3})(?![\\w.(])|(?<lines>\\$?[1-9]\\d{0,6}:\\$?[1-9]\\d{0,6})(?![\\w.])|(?<number>[-+]?\\d*\\.?\\d+(?:e[-+]?\\d+)?)|(?<table>[\\p{L}_\\\\][\\p{L}\\p{N}._]+\\[)|(?<name>${SHEET}?[_\\p{L}][_\\p{L}\\p{N}.]*)|(?<error>#[A-Z][A-Z0_/]*[!?]?))`,
  'iu'
)
const CELL = new RegExp(`^${SHEET}?\\$?[a-z]{1,3}\\$?\\d{1,7}(?![\\w.\\p{L}\\p{N}])`, 'iu')
const NAME = new RegExp(`^${SHEET}?[_\\p{L}]`, 'iu')
function parse(text: string): Expr {
  let at = 0
  /** ما خُتم به آخرُ معامَل، وهل جاور معاملٌ معاملًا بلا عامل (صيغةٌ لا تُحسب) */
  let last: 'value' | 'cell' | 'call' = 'value'
  let broken = false
  let joined = false
  let skipped = -1
  const skip = () => {
    if (at === skipped) return
    while ('\n\r'.includes(text[at] ?? 'x')) at++
    while (text[at] === ' ') at++
    skipped = at // وسطرٌ جديدٌ بعد المسافات ليس فراغًا عند المحلّل
  }
  const peek = () => (skip(), text[at])
  const operator = (): string | null => {
    const c = peek()
    const two = text.slice(at, at + 2)
    if (['>=', '<=', '<>'].includes(two)) return two
    // PhpSpreadsheet يضمّ أيَّ عاملَي مقارنةٍ متجاورين؛ وما لا يعرفه منهما يجعل النصَّ نصًّا
    if ('<>='.includes(c) && '<>='.includes(text[at + 1] ?? 'x')) throw new NotFormula(two)
    return c in PRECEDENCE ? c : null
  }
  const binary = (level: number, given?: Expr): Expr => {
    let left = given ?? unary()
    for (;;) {
      const op = operator()
      if (op === null) {
        const c = peek()
        if (c === undefined || c === ')' || c === ',') return left
        const spaced = text[at - 1] === ' ', rest = text.slice(at)
        // مسافةٌ بين مرجعين تقاطعٌ، وبين قيمةٍ واسمٍ كذلك؛ وما سواهما يأكل المحلّلُ أوّلَ بايتٍ منه عاملًا ويمضي
        if (spaced && last === 'cell' && CELL.test(rest)) throw new Unsupported('intersection')
        if (!(spaced && last === 'value' && NAME.test(rest))) {
          if (['(', ':', '~', '{'].includes(c)) throw new Refused(`unexpected ${c}`)
          if (!TOKEN.test(rest) || c > '\x7f') throw new NotFormula(c)
          at++
          if (peek() === undefined) throw new Refused('operand after operand')
        }
        broken = true
        left = unary()
        continue
      }
      if (PRECEDENCE[op] < level) return left
      at += op.length
      left = { k: 'op', op, l: left, r: binary(PRECEDENCE[op] + 1) }
    }
  }
  /** فاصلةٌ خارج دالّة: اتّحادٌ عند المحلّل، ولا يتخطّى بعدها مسافة */
  const union = (first: Expr): Expr => {
    while (peek() === ',') {
      at++
      if (at === text.length) throw new Refused('unexpected ,')
      if (' \n\r'.includes(text[at])) throw new NotFormula(',')
      joined = true
      first = binary(0)
    }
    return first
  }
  const unary = (): Expr => {
    if (peek() === '-') {
      at++
      return { k: 'neg', x: unary() }
    }
    if (peek() === '+') {
      at++
      return unary()
    }
    let x = primary()
    while (peek() === '%') {
      at++
      x = { k: 'percent', x }
    }
    return x
  }
  const primary = (): Expr => {
    const c = peek()
    if (c === '(') {
      at++
      const x = union(binary(0))
      if (peek() !== ')') throw new Refused("expecting ')'")
      at++
      return x
    }
    const g = TOKEN.exec(text.slice(at))
    if (!g?.groups) {
      if (c === ')' || c === ',' || (c !== undefined && (c in PRECEDENCE || c === '%' || c === '~' || c === ':'))) throw new Refused(`unexpected ${c}`)
      if (c === '{') throw new Unsupported('matrix')
      if (c === '[') throw new Refused('structured reference')
      throw new NotFormula(c ?? '')
    }
    const m = g.groups
    at += g[0].length
    last = m.sheet !== undefined || m.col !== undefined || m.columns !== undefined ? 'cell' : 'value'
    if (m.string !== undefined) return { k: 'value', v: m.string.slice(1, -1).replaceAll('""', '"') }
    if (m.call !== undefined) return call(m.call.toUpperCase())
    if (m.sheet !== undefined) {
      const rest = /^\s*:\s*(?:[^\s:!()]*!)?\$?[a-z]{1,3}\$?\d{1,7}(?![\w.])/i.exec(text.slice(at))
      at += rest?.[0].length ?? 0
      if (peek() === ':' && at === text.length - 1) throw new NotFormula(':')
      return { k: 'sheet' }
    }
    if (m.col !== undefined) {
      const a: [number, number] = [Number(m.row) - 1, letters(m.col)]
      if (peek() !== ':') return { k: 'ref', a, b: a }
      at++
      skip()
      const e = /^\$?([a-z]{1,3})\$?(\d{1,7})(?![\w.\p{L}\p{N}])/iu.exec(text.slice(at))
      if (at === text.length) throw new NotFormula(':')
      if (!e) throw new Unsupported('range')
      at += e[0].length
      return { k: 'ref', a, b: [Number(e[2]) - 1, letters(e[1])] }
    }
    if (m.columns !== undefined) {
      const [from, to] = m.columns.replaceAll('$', '').split(':').map(letters)
      return { k: 'ref', a: [0, from], b: [null, to] }
    }
    if (m.lines !== undefined || m.table !== undefined) throw new Unsupported('rows')
    if (m.number !== undefined) return literal(m.number)
    if (m.error !== undefined) return { k: 'value', v: m.error }
    const word = m.name!.toUpperCase()
    if (['TRUE', 'FALSE', 'NULL'].includes(word)) last = 'call' // ثابتٌ لا اسم
    if (word === 'TRUE' || word === 'FALSE') return { k: 'value', v: word === 'TRUE' }
    if (word === 'NULL') return { k: 'value', v: null }
    return { k: 'name', v: m.name! }
  }
  const call = (name: string): Expr => {
    const args: Expr[] = []
    if (peek() === ')') at++
    else
      for (;;) {
        const c = peek()
        if (c === undefined) throw new Refused("expecting ')'")
        if (c === ',' || (c === ')' && args.length)) args.push({ k: 'value', v: null })
        else args.push(binary(0))
        const end = peek()
        at++
        if (end === ')') break
        if (end !== ',') throw new Refused("expecting ')'")
      }
    const count = FUNCTIONS[name]
    if (count !== undefined && !accepts(count, args.length)) throw new Refused(`arguments of ${name}`)
    last = 'call'
    return { k: 'call', name, args }
  }
  let out = union(binary(0))
  // قوسُ إغلاقٍ بلا فتح: يُغلق ما قبله ويُكمل
  while (peek() === ')') {
    at++
    out = union(binary(0, out))
  }
  if (peek() !== undefined) throw new Refused(`unexpected ${peek()}`)
  if (broken) throw new Refused('operand after operand')
  if (joined) throw new Unsupported('union')
  return out
}
/** ما بلغ 1e15 يُحفظ بنصّه: صحيحًا بأرقامه أو عشريًّا بأُسّه */
function literal(s: string): Expr {
  const n = Number(s)
  const float = !/^[-+]?\d+$/.test(s) || Math.abs(n) > 2 ** 63
  if (Math.abs(n) < 1e15 || (float && !Number.isInteger(n))) return { k: 'value', v: n, float }
  if (float) return { k: 'value', v: float14(n), float }
  const [i, max] = [BigInt(s.replace('+', '')), 2n ** 63n - 1n]
  return { k: 'value', v: String(i > max ? max : i) }
}
/** ‎'2'‎ عددٌ بعينه، و‎'1+'‎ فأكثر، و‎'1-3'‎ مدًى، و‎'2,4'‎ أحدُهما، و‎'*'‎ أيُّ عدد */
function accepts(rule: string, n: number): boolean {
  if (/^\d+$/.test(rule)) return n === Number(rule)
  const m = /(\d*)([-+,])(\d*)/.exec(rule)
  if (!m) return true
  return n >= Number(m[1]) && (m[2] === '+' || n <= Number(m[3])) // و‎'2,4'‎ عددان متتاليان في كلّ الجدول
}
const trim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
const body = (formula: string) => trim(trim(formula).slice(1))
/** هل يقرأ المحلّلُ هذا النصَّ صيغةً؟ وما كان خطأً في صيغةٍ يبقى صيغةً تُرفض عند حسابها */
export function parses(v: string): boolean {
  try {
    parse(body(v))
  } catch (e) {
    return !(e instanceof NotFormula)
  }
  return true
}

// ───── القيم ─────
const text = (v: Scalar): string => (v === null ? '' : v === true ? 'TRUE' : v === false ? 'FALSE' : typeof v === 'number' ? decimal(v) : v)
/** StringHelper::convertToString لعددٍ عشريّ */
function decimal(v: number): string {
  if (!Number.isFinite(v)) throw new Unsupported('infinite')
  const s = float14(v)
  const frac = float14(Math.abs(v) - Math.floor(Math.abs(v)))
  return frac.startsWith('0.') ? `${v < 0 ? '-' : ''}${Math.floor(Math.abs(v))}.${frac.slice(2)}` : s
}
const isNumeric = (v: Scalar): boolean => typeof v === 'number' || (typeof v === 'string' && NUMERIC.test(v))
/** Engine\FormattedNumber::convertToNumberIfFormatted — «1,234» و«5%» و«$3» و«1/2» */
function formatted(s: string): number | null {
  const plain = s.trim().replace(/(\d),(?=\d)/g, '$1').replace(/([+-])\s+(?=\d)/g, '$1')
  if (NUMERIC.test(plain)) return Number(plain)
  const fraction = /^\s*(-?)(?:(\d*)\s+)?(\d+)\/(\d+)\s*$/.exec(s)
  if (fraction) return Number(fraction[4]) === 0 ? null : (fraction[1] ? -1 : 1) * (Number(fraction[2] ?? 0) + Number(fraction[3]) / Number(fraction[4]))
  const percent = /^ *([-+])? *(\d+\.?\d*(?:e[-+]?\d*)?) *% *$/i.exec(plain) ?? /^ *([-+])? *% *([-+])? *(\d+\.?\d*(?:e[-+]?\d*)?) *$/i.exec(plain)
  if (percent) return (Number.parseFloat((percent[1] ?? (percent.length > 3 ? percent[2] : '') ?? '') + percent[percent.length - 1]) || 0) / 100
  const grouped = s.replace(/(\d),(?=\d)/g, '$1')
  const money = /^ *([-+])? *[$€£¥] *([-+])? *(\d+\.?\d*(?:e[-+]?\d*)?) *$/i.exec(grouped) ?? /^ *([-+])? *(\d+\.?\d*(?:e[-+]?\d*)?) *[$€£¥] *$/i.exec(grouped)
  if (money) {
    const n = Number((money[1] ?? (money.length > 3 ? money[2] : '') ?? '') + money[money.length - 1])
    return Number.isFinite(n) ? n : null
  }
  return null
}
/** الصفرُ السالبُ لا يخرج إلّا وأحدُ المضروبين عشريّ */
const times = (a: number, b: number) => (Object.is(a * b, -0) && Number.isInteger(a) && Number.isInteger(b) && !Object.is(a, -0) && !Object.is(b, -0) ? 0 : a * b)
/** ما بلغ 1e15 يفترق فيه صحيحُ PHP وعشريُّها، ولا نوعَ له هنا: لا يُحسب */
function big(n: number): number {
  if (Number.isInteger(n) && Math.abs(n) >= 1e15) throw new Unsupported('integer beyond 1e15')
  return n
}
class Failed extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}
/** معاملُ عمليّةٍ حسابيّة */
function operand(v: Scalar): number {
  if (typeof v === 'number') return v
  if (v === null) return 0
  if (typeof v === 'boolean') return v ? 1 : 0
  if (v.startsWith('#')) throw new Failed(v)
  const n = formatted(v)
  if (n === null) throw new Failed('#VALUE!')
  return n
}
const one = (v: Value): Scalar => {
  if (!(v instanceof Matrix)) return v
  if (!v.single) throw new Unsupported('array operand')
  return v.rows[0][0]
}
function compare(a: Scalar, b: Scalar, op: string): Scalar {
  if (isError(a)) return a
  if (isError(b)) return b
  const upper = (v: Scalar) => (typeof v === 'string' ? v.toUpperCase() : v)
  const [x, y] = [upper(a), upper(b)]
  let less: boolean
  let same: boolean
  if (isNumeric(x) && isNumeric(y)) {
    same = Math.abs(Number(x) - Number(y)) < 1e-13
    less = Number(x) < Number(y) && !same
  } else if ((x === null && isNumeric(y)) || (y === null && isNumeric(x))) {
    const [m, n] = [Number(Boolean(x)), Number(Boolean(y))]
    same = m === n
    less = m < n
  } else {
    const [m, n] = [x, y].map((v) => Buffer.from(typeof v === 'boolean' ? (v ? '1' : '') : text(v)))
    same = m.equals(n)
    less = Buffer.compare(m, n) < 0
  }
  return op === '=' ? same : op === '<>' ? !same : op === '<' ? less : op === '<=' ? less || same : op === '>' ? !less && !same : !less
}

// ───── الدوالّ ─────
/** نصُّ الوسيط؛ والخطأُ يعود هو نفسُه */
const str = (v: Scalar): string => {
  if (isError(v)) throw new Failed(String(v))
  return text(v)
}
const int = (v: Scalar, min: number): number => {
  const n = v === null ? 0 : typeof v === 'boolean' ? Number(v) : isNumeric(v) ? Math.trunc(Number(v)) : Number.NaN
  if (Number.isNaN(n) || n < min) throw new Failed('#VALUE!')
  return n
}
const num = (v: Scalar): number => {
  if (v === null) return 0
  if (typeof v === 'boolean') return Number(v)
  if (isNumeric(v)) return Number(v)
  throw new Failed(isError(v) ? String(v) : '#VALUE!')
}
const limited = (s: string): string => {
  if ([...s].length > 32767) throw new Failed('#VALUE!')
  return s
}
const slice = (s: string, from: number, n?: number) => [...s].slice(from, n === undefined ? undefined : from + n).join('')
const find = (needle: string, hay: string, from: number): number => {
  const [n, h] = [[...needle], [...hay]]
  if (h.length < from) throw new Failed('#VALUE!')
  for (let i = from - 1; i <= h.length; i++) if (n.every((c, k) => c === h[i + k])) return i + 1
  throw new Failed('#VALUE!')
}
const replace = (old: string, start: number, count: number, by: string) => limited(slice(old, 0, start - 1) + by + slice(old, start + count - 1))
/** دوالُّ القيمة الواحدة: تُطبَّق على كلّ خليّةٍ من نطاقٍ يُعطى لها */
const SCALAR: Record<string, (...a: Scalar[]) => Scalar> = {
  LEFT: (s, n) => slice(str(s), 0, n === undefined ? 1 : int(n, 0)),
  RIGHT: (s, n) => {
    const v = [...str(s)]
    // وما زاد على طوله تعدّه ‎mb_substr‎ من آخره كما تعدّه slice
    return v.slice(v.length - (n === undefined ? 1 : int(n, 0))).join('')
  },
  MID: (s, a, n) => {
    const v = str(s)
    const from = int(a, 1)
    return slice(v, from - 1, int(n, 0))
  },
  LEN: (s) => [...str(s)].length,
  UPPER: (s) => str(s).toUpperCase(),
  LOWER: (s) => str(s).toLowerCase(),
  TRIM: (s) => text(s).replace(/ +/g, ' ').replace(/^ +| +$/g, ''),
  CLEAN: (s) => text(s).replace(/[\x00-\x1f]/g, ''),
  EXACT: (a, b) => {
    const x = str(a)
    return x === str(b)
  },
  T: (v) => (typeof v === 'string' ? v : ''),
  FIND: (n, h, from) => {
    const [a, b] = [str(n), str(h)]
    return find(a, b, from === undefined ? 1 : int(from, 1))
  },
  SEARCH: (n, h, from) => {
    const [a, b] = [str(n), str(h)]
    return find(a.toLowerCase(), b.toLowerCase(), from === undefined ? 1 : int(from, 1))
  },
  REPLACE: (old, start, count, by) => {
    const [from, n] = [int(start, 1), int(count, 0)]
    const v = str(old)
    return replace(v, from, n, str(by))
  },
  SUBSTITUTE: (s, a, b, nth) => {
    const [v, from, to] = [str(s), str(a), str(b)]
    if (nth === undefined || nth === null) return limited(from === '' ? v : v.replaceAll(from, to))
    if (typeof nth === 'boolean') return '#VALUE!'
    let left = int(nth, 1)
    if (from === '') throw new Unsupported('empty search')
    for (let at = -1; ; ) {
      at = v.indexOf(from, at + 1)
      if (at < 0) return v
      if (--left === 0) return limited(v.slice(0, at) + to + v.slice(at + from.length))
    }
  },
  REPT: (s, n) => {
    if (!isNumeric(n) || Number(n) < 0) return '#VALUE!'
    if (isError(s)) return s
    if (text(s).length * Number(n) > 200_000) return '#VALUE!'
    return limited(text(s).repeat(Math.trunc(Number(n))))
  },
  VALUE: (v) => {
    if (v === null) return 0
    if (isError(v)) return v
    const bare = String(v).replace(/^[ \t\n\r\0\x0B$]+|[ \t\n\r\0\x0B$]+$/g, '').replaceAll(',', '')
    if (NUMERIC.test(bare)) return Number(bare)
    if (/\d/.test(bare)) throw new Unsupported('date text')
    return '#VALUE!'
  },
  ISBLANK: (v) => v === null,
  ISNUMBER: (v) => typeof v === 'number',
  ISTEXT: (v) => typeof v === 'string' && !isError(v),
  ISNONTEXT: (v) => !(typeof v === 'string' && !isError(v)),
  ISLOGICAL: (v) => typeof v === 'boolean',
  ISERROR: (v) => isError(v),
  ISERR: (v) => isError(v) && v !== '#N/A',
  ISNA: (v) => v === '#N/A',
  NOT: (v) => {
    if (typeof v !== 'string') return !v
    const w = v.toUpperCase()
    return w === 'TRUE' ? false : w === 'FALSE' ? true : '#VALUE!'
  },
  ABS: (v) => Math.abs(num(v)),
  INT: (v) => Math.floor(num(v)),
  SQRT: (v) => (num(v) < 0 ? '#NUM!' : Math.sqrt(num(v))),
  SIGN: (v) => Math.sign(num(v)),
  ROUND: (v, d) => {
    const n = num(v)
    return round(n, Math.trunc(num(d)))
  },
  MOD: (a, b) => {
    const [x, y] = [num(a), num(b)]
    if (y === 0) return '#DIV/0!'
    return Math.sign(x) === -Math.sign(y) ? y + (x % y) : x % y
  },
  POWER: (a, b) => {
    const [x, y] = [num(a), num(b)]
    if (x === 0 && y <= 0) return y === 0 ? '#NUM!' : '#DIV/0!'
    return Number.isNaN(x ** y) ? '#NUM!' : x ** y
  },
}
function round(n: number, digits: number): number {
  return roundN(n, digits)
}
/** وسائطُ دوالّ القوائم: قيمةٌ وهل جاءت من خليّة */
const items = (args: Value[]): { v: Scalar; cell: boolean }[] => args.flatMap((a): { v: Scalar; cell: boolean }[] => (a instanceof Matrix ? a.flat.map((v) => ({ v, cell: a.cells })) : [{ v: a, cell: false }]))
/** ‎(string) $float‎ بخاناته الأربع عشرة، حيث لا يمرّ العددُ بـconvertToString */
const short = (v: Scalar): string => (Number.isFinite(v) ? float14(v as number) : text(v))
const join = (args: Scalar[], write = text): Scalar => {
  let out = ''
  for (const a of args) {
    if (isError(a)) return a
    out += write(a)
    if (write === text && [...out].length > 32767) return '#CALC!'
  }
  return [...out].slice(0, 32767).join('')
}
const LIST: Record<string, (args: Value[]) => Scalar> = {
  CONCATENATE: () => null, // تُحسب في ‎call‎: تحتاج موضع الصيغة
  CONCAT: (a) => join(items(a).map((i) => i.v)),
  TEXTJOIN: ([d, skip, ...rest]) => {
    const all = items(rest).map((i) => i.v)
    const kept: string[] = []
    for (const v of all) {
      if (isError(v)) return v
      if (one(skip) !== false && one(skip) !== 0 && (v === null || (typeof v === 'string' && v.trim() === ''))) continue
      kept.push(short(v))
    }
    return kept.join(text(one(d)))
  },
  SUM: (a) => {
    let out = 0
    for (const { v, cell } of items(a)) {
      if (isNumeric(v)) out += Number(v)
      else if (typeof v === 'boolean') out += Number(v)
      else if (isError(v)) return v
      else if (v !== null && !cell) return '#VALUE!'
    }
    return out
  },
  COUNT: (a) => items(a).filter(({ v, cell }: { v: Scalar; cell: boolean }) => typeof v === 'number' || (!cell && (v === null || typeof v === 'boolean' || isNumeric(v)))).length,
  COUNTA: (a) => items(a).filter(({ v, cell }) => v !== null || !cell).length,
  AVERAGE: (a) => {
    let sum = 0
    let n = 0
    for (const { v, cell } of items(a)) {
      if (typeof v === 'string' && !isNumeric(v) && !cell) return '#VALUE!'
      if (typeof v === 'number' || (!cell && (typeof v === 'boolean' || isNumeric(v)))) {
        sum += Number(v)
        n++
      }
    }
    return n ? sum / n : '#DIV/0!'
  },
  MAX: (a) => extreme(a, Math.max),
  MIN: (a) => extreme(a, Math.min),
  PRODUCT: (a) => {
    const all = items(a).map((i) => i.v).filter((v) => v !== null)
    let out = all.length ? 1 : 0
    for (const v of all) {
      if (!isNumeric(v)) return isError(v) ? v : '#VALUE!'
      out *= Number(v)
    }
    return out
  },
  AND: (a) => logical(a, (yes, n) => yes === n),
  OR: (a) => logical(a, (yes) => yes > 0),
  XOR: (a) => logical(a, (yes) => yes % 2 === 1),
  HYPERLINK: ([url, label]) => {
    const word = (v: Value) => ((v = v instanceof Matrix ? v.flat[0] : v), typeof v === 'boolean' ? (v ? '1' : '') : text(v as Scalar))
    const link = word(url)
    if (link.trim() === '') return '#REF!'
    const shown = label === undefined ? '' : word(label)
    return shown.trim() === '' ? link : shown
  },
  TRUE: () => true,
  FALSE: () => false,
  NA: () => '#N/A',
}
function extreme(args: Value[], pick: (a: number, b: number) => number): Scalar {
  let out: number | null = null
  for (const { v } of items(args)) {
    if (isError(v)) return v
    if (typeof v === 'number') out = out === null ? v : pick(out, v)
  }
  return out ?? 0
}
function logical(args: Value[], verdict: (yes: number, count: number) => boolean): Scalar {
  let yes = 0
  let n = 0
  for (const { v, cell } of items(args)) {
    if (typeof v === 'boolean') yes += Number(v)
    else if (typeof v === 'number') yes += v !== 0 ? 1 : 0
    else if (typeof v === 'string' && !cell && ['TRUE', 'FALSE'].includes(v.toUpperCase())) yes += v.toUpperCase() === 'TRUE' ? 1 : 0
    else continue
    n++
  }
  return n ? verdict(yes, n) : '#VALUE!'
}

// ───── الحساب ─────
/** ما صفرُه عشريٌّ في PHP فله سالب */
const FLOATS = new Set(['ROUND', 'POWER', 'SQRT', 'MOD', 'VALUE'])
const floating = (x: Expr): boolean => x.k === 'percent' || (x.k === 'neg' && floating(x.x)) || (x.k === 'value' && x.float === true) || (x.k === 'call' && FLOATS.has(x.name))
type Read = (row: number, column: number) => Scalar
export function evaluate(formula: string, row: number, _column: number, read: Read, size: () => [number, number]): Scalar {
  if (/^=\s*cmd\s*\|/im.test(formula)) return '#REF!'
  const source = body(formula)
  if (trim(formula)[0] !== '=') return trim(formula)
  if (source === '') return source
  const tree = parse(source)
  /** التقاطعُ الضمنيّ: من عمودٍ يُعطى حيث تُنتظر قيمة، الخليّةُ التي تقابل الصيغة */
  const single = (v: Value): Scalar => {
    if (!(v instanceof Matrix) || v.single) return one(v)
    const r = row - v.at[0]
    if (v.at[0] < 0) throw new Unsupported('array operand')
    if (v.rows[0].length === 1 && r >= 0 && r < v.rows.length) return v.rows[r][0]
    return '#VALUE!'
  }
  const run = (x: Expr): Value => {
    switch (x.k) {
      case 'value':
        return x.v
      case 'name':
        return '#NAME?'
      case 'sheet':
        throw new Unsupported('another sheet')
      case 'ref': {
        const [r1, r2] = [x.a[0], x.b[0] ?? size()[0] - 1].sort((a, b) => a - b)
        const [c1, c2] = [x.a[1], x.b[1]].sort((a, b) => a - b)
        if ((r2 - r1 + 1) * (c2 - c1 + 1) > 1_000_000) throw new Unsupported('range size')
        return new Matrix(Array.from({ length: r2 - r1 + 1 }, (_, r) => Array.from({ length: c2 - c1 + 1 }, (_y, c) => read(r1 + r, c1 + c))), [r1, c1])
      }
      case 'neg':
      case 'percent': {
        const v = run(x.x)
        const flip = (n: number) => big(n === 0 && x.k === 'neg' ? (floating(x.x) || Object.is(n, -0) ? -n : 0) : x.k === 'neg' ? -n : 0.01 * n)
        if (v instanceof Matrix) {
          const s = one(v)
          return new Matrix([[isNumeric(s) || typeof s === 'boolean' ? flip(Number(s)) : isError(s) ? s : '#VALUE!']])
        }
        return caught(() => flip(operand(v)))
      }
      case 'op': {
        const [l, r] = [run(x.l), run(x.r)]
        if (x.op === '&') {
          const cells = [l, r].map((v) => (v instanceof Matrix && v.single ? v.rows[0][0] : v))
          const range = cells.find((v): v is Matrix => v instanceof Matrix)
          if (!range) return join(cells as Scalar[], short)
          if (cells.every((v) => v instanceof Matrix)) throw new Unsupported('two ranges')
          // نطاقٌ مع قيمة: يُضمّ خليّةً خليّة
          return new Matrix(range.rows.map((line) => line.map((v) => join(cells.map((c) => (c instanceof Matrix ? v : c)), short))))
        }
        if (PRECEDENCE[x.op] === 0) {
          const v = compare(one(l), one(r), x.op)
          return l instanceof Matrix || r instanceof Matrix ? new Matrix([[v]]) : v
        }
        return caught(() => {
          const [a, b] = [operand(one(l)), operand(one(r))]
          if (x.op === '/' && b === 0) return '#DIV/0!'
          return big(x.op === '+' ? a + b : x.op === '-' ? a - b : x.op === '*' ? times(a, b) : x.op === '/' ? (a === 0 && Number.isInteger(b) && !floating(x.l) && !floating(x.r) ? 0 : a / b) : a ** b)
        })
      }
      case 'call':
        return call(x.name, x.args)
    }
  }
  const call = (name: string, args: Expr[]): Value => {
    if (FUNCTIONS[name] === undefined) return '#NAME?'
    if (name === 'IF') {
      const test = run(args[0])
      const c = test instanceof Matrix ? test.flat[0] : test
      if (isError(c)) return c
      // شرطٌ نصُّه فارغ: PhpSpreadsheet يخطئ في تقليم الفرع ويعيد نصًّا من داخله
      if (!(test instanceof Matrix) && (c === '' || c === '0')) throw new Unsupported('empty text condition')
      const yes = typeof c === 'string' ? c !== '' && c !== '0' : Boolean(c)
      return yes ? (run(args[1]) ?? 0) : args[2] ? (run(args[2]) ?? 0) : false
    }
    if (name === 'IFERROR' || name === 'IFNA') {
      const v = one(run(args[0]))
      return (name === 'IFNA' ? v === '#N/A' : isError(v)) ? (run(args[1]) ?? '') : (v ?? 0)
    }
    const values = args.map(run)
    if (name === 'CONCATENATE') return join(values.map(single))
    if (!name.startsWith('CONCAT') && LIST[name] && values.some((v) => v instanceof Matrix && !v.single && v.at[0] < 0)) throw new Unsupported('computed array')
    if (LIST[name]) return LIST[name](values)
    const f = SCALAR[name]
    if (!f) throw new Unsupported(name)
    const wide = values.filter((v): v is Matrix => v instanceof Matrix && !v.single)
    if (wide.length > 1) throw new Unsupported('array arguments')
    const at = (r: number, c: number) => caught(() => f(...values.map((v) => (!(v instanceof Matrix) ? v : v.single ? v.rows[0][0] : v.rows[r][c]))))
    return wide.length ? new Matrix(wide[0].rows.map((row, r) => row.map((_, c) => at(r, c)))) : values.some((v) => v instanceof Matrix) ? new Matrix([[at(0, 0)]], undefined, values.length === 1) : at(0, 0)
  }
  const out = run(tree)
  const v = out instanceof Matrix ? out.flat[0] : out
  return v === null || v === undefined ? 0 : typeof v === 'number' && !Number.isFinite(v) ? '#NUM!' : v
}
function caught(work: () => Scalar): Scalar {
  try {
    return work()
  } catch (e) {
    if (e instanceof Failed) return e.code
    throw e
  }
}

/** ReferenceHelper::updateFormulaReferences — المراجعُ النسبيّةُ تتحرّك، وما عليه ‎$‎ يبقى */
export function shift(formula: string, rows: number, columns: number): string {
  const name = (n: number): string => (n > 26 ? name(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))
  return formula
    .split('"')
    .map((p, i) =>
      i % 2
        ? p
        : p.replace(/(?<![\w.$])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w.(])/gi, (_m, fixedColumn: string, c: string, fixedRow: string, r: string) => {
            const x = fixedColumn ? letters(c) + 1 : letters(c) + 1 + columns
            const y = fixedRow ? Number(r) : Number(r) + rows
            if (x < 1) throw new RangeError('reference') // والصفُّ قبل الأوّل يُكتب كما هو، فيُقرأ اسمًا
            return fixedColumn + name(x) + fixedRow + y
          })
    )
    .join('"')
}
