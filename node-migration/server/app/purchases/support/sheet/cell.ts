/** C11 — خليّةُ PhpSpreadsheet: قيمتُها كما تصل من ‎toArray(null, true, false)‎، والجدولُ الذي تُجمع فيه بحدوده */

export type Cell = string | number | boolean | null
/** ما يرميه القارئُ في Laravel فيُردّ «تعذّر قراءة الملف» */
export class Unreadable extends Error {}
/** SheetRefused: ملفٌّ يُردّ بسببه */
export class TooLarge extends Error {}

const ERRORS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CALC!']
export const errorCode = (v: string): string => (ERRORS.includes(v) ? v : '#NULL!')
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
export const isNumeric = (v: string): boolean => NUMERIC.test(v)
/** ‎(string) $float‎ بدقّة 14 كاملةً — وfloat14 في T3 للمبالغ وحدها: لا يكتب ما بلغ 1e14 ولا ما دون 1e-4 بالأُسّ */
export function float14(v: number): string {
  if (v === 0) return Object.is(v, -0) ? '-0' : '0'
  let [mantissa, exp] = v.toExponential(13).split('e'), kept = false
  // النصفُ التامّ يُقرَّب في PHP إلى الزوجيّ، وفي JS إلى الأعلى. وما انتهى به إلى صفرٍ يُبقي أصفارَه في الأُسّ: 6.8353512808680E+14
  const [exact, power] = v.toExponential(100).split('e')
  const half = /^(-?\d\.\d{12}(\d))50*$/.exec(exact)
  if (half && Number(half[2]) % 2 === 0) [mantissa, exp, kept] = [half[1], power, true]
  const e = Number(exp)
  const trimmed = kept ? mantissa : mantissa.replace(/\.?0+$/, '')
  if (e < -4 || e >= 14) return `${trimmed.includes('.') ? trimmed : trimmed + '.0'}E${e < 0 ? '-' : '+'}${Math.abs(e)}`
  // من الأرقام المقرَّبة نفسِها: ‎toFixed‎ يعيد التقريبَ بقاعدة JS
  const sign = mantissa.startsWith('-') ? '-' : '', digits = mantissa.replace(/[-.]/g, '')
  const s = e < 0 ? `0.${'0'.repeat(-e - 1)}${digits}` : `${digits.slice(0, e + 1)}.${digits.slice(e + 1)}`
  return sign + s.replace(/0+$/, '').replace(/\.$/, '')
}
/** عددٌ عشريٌّ في PHP: ما بلغ 1e14 (15 خانة، ودقّةُ PHP ‏14) يُكتب بالأُسّ ولو كان صحيحًا، فيُحفظ بنصّه */
export const real = (n: number): Cell => (Number.isInteger(n) && Math.abs(n) >= 1e14 ? float14(n) : n)
/** ‎(int) $float‎ لعددٍ صحيح القيمة: ما فوق دقّة JS يُحفظ بأرقامه نصًّا */
export const integral = (n: number): Cell => (Number.isInteger(n) && n >= -(2 ** 63) && n < 2 ** 63 ? digits(BigInt(n)) : real(n))
const digits = (n: bigint): Cell => (Number.isSafeInteger(Number(n)) ? Number(n) : String(n))
/** ‎(int) $float‎ بلا فحص: ما فوق 64 خانةً يلتفّ */
export const wrapped = (n: number): Cell => (Number.isInteger(n) ? digits(BigInt.asIntN(64, BigInt(n))) : Number.isFinite(n) ? n : 0)
/** نصٌّ عدديّ: أرقامُه وحدها عددٌ صحيحٌ من 64 خانة، وما كُتب بفاصلةٍ أو أُسٍّ عشريّ */
export function whole(text: string): Cell {
  if (!/^\s*[+-]?\d+\s*$/.test(text)) return real(Number(text))
  const n = BigInt(text.trim().replace('+', ''))
  return n === BigInt.asIntN(64, n) ? digits(n) : real(Number(text))
}
/** DataType::checkString */
export const string = (v: string): string => [...v].slice(0, 32767).join('').replace(/\r\n?/g, '\n')

/** DefaultValueBinder: النصُّ الذي يُقرأ عددًا يصير عددًا، فيسقط ما قبله من «+» وما بعده من أصفار */
export function bind(v: string): string | number {
  if (/^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][-+]?[0-2]?\d{1,3})?$/.test(v)) {
    const digits = v.replace(/^[+-]+/, '')
    if (digits.length > 1 && digits[0] === '0' && digits[1] !== '.') return v
    if (!/[eE.]/.test(v) && Math.abs(Number(v)) > 999_999_999_999_999) return v
    // أرقامٌ وحدها عددٌ صحيح، وما كُتب بفاصلةٍ أو أُسٍّ عشريّ
    return Number.isFinite(Number(v)) ? ((/[eE.]/.test(v) ? real(Number(v)) : Number(v) || 0) as string | number) : v
  }
  return string(v)
}

/** خليّةُ صيغة: قيمتُها المحفوظةُ في الملفّ، وإلّا فنصُّها — ولا يُحسب شيء */
export const stored = (literal: string, saved: Cell | undefined): Cell => (saved === null || saved === undefined || saved === '' ? string(literal) : saved)

/** حدودُ Sheet في Laravel: ما خارجها يُقبل منه ألفُ خليّةٍ تُفحص قيمتُها، وما زاد يردّ الملفّ */
export const LIMITS = { rows: 50_000, columns: 100, probes: 1000 }
export class Bounds {
  private probes = 0
  private filled = false
  private cells = 0
  /** ‎SheetFilter::readCell‎ */
  allow(row: number, column: number): boolean {
    if (row < LIMITS.rows && column < LIMITS.columns) return true
    return ++this.probes <= LIMITS.probes
  }
  seen(row: number, column: number, value: Cell): void {
    if ((row >= LIMITS.rows || column >= LIMITS.columns) && value !== null && value !== false && String(value).replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '') !== '') this.filled = true
  }
  /** خليّةٌ جديدةٌ في الذاكرة: لا تزيد على ما تسعه الحدود، ولو قال الملفُّ إنّ صفَّها مكرَّرٌ مليون مرّة */
  add(): void {
    if (++this.cells > LIMITS.rows * LIMITS.columns + LIMITS.probes) throw new TooLarge('الملفّ أكبر من الحدّ المسموح للاستيراد.')
  }
  get broken(): boolean {
    return this.filled || this.probes > LIMITS.probes
  }
}

const MAX = 8_000_000
export class Grid {
  private readonly rows: Cell[][] = []
  private width = 1
  private height = 1
  private readonly formulas = new Set<number | string>()
  constructor(private readonly bounds: Bounds) {}
  /** يُسأل قبل كلّ خليّةٍ كما يسأل قارئُها: من لم يُقبل لا يُكتب */
  allow(row: number, column: number): boolean {
    return this.bounds.allow(row, column)
  }
  /** خليّةُ صيغةٍ تُكتب بنتيجتها، والحدودُ ترى نصَّ الصيغة */
  formula(row: number, column: number, literal: string, saved: Cell | undefined): void {
    this.set(row, column, stored(literal, saved), literal)
    this.formulas.add(row * 16_384 + column)
  }
  set(row: number, column: number, value: Cell, written = value): void {
    if (row === -1) return // ‎A0‎: يُقبل عنوانًا ولا يُقرأ
    if (row < 0 || column < 0 || row >= 1_048_576 || column >= 16_384) throw new Unreadable('cell out of range')
    const line = (this.rows[row] ??= [])
    if (line[column] === undefined) this.bounds.add()
    line[column] = value
    this.width = Math.max(this.width, column + 1)
    this.height = Math.max(this.height, row + 1)
    this.bounds.seen(row, column, written)
    this.formulas.delete(row * 16_384 + column)
  }
  /** ‎B01‎: خليّةٌ غيرُ ‎B1‎، تمدّ الجدولَ ولا تُقرأ قيمتُها، وصيغتُها تُحسب من صيغ الورقة */
  shadow(row: number, column: number, name: string, written: Cell, formula: boolean): void {
    const kept = this.formulas.has(row * 16_384 + column)
    this.set(row, column, this.rows[row]?.[column] ?? null, written)
    if (kept) this.formulas.add(row * 16_384 + column)
    if (formula) this.formulas.add(name)
    else this.formulas.delete(name)
  }
  widen(columns: number): void {
    this.width = Math.max(this.width, columns)
  }
  /** تنسيقُ خليّةٍ يُنشئها فارغة */
  mark(row: number, column: number): void {
    if (this.rows[row]?.[column] === undefined) this.set(row, column, null)
  }
  /** استبدالُ الصيغ في Laravel (‎Sheet::neutralise‎) ينشّط كلَّ ورقةٍ فيها صيغة: فآخرُها هي ما يُعاد، ولو كان النشطُ غيرها */
  static chosen(tables: Grid[], active: Grid): Cell[][] {
    return (tables.findLast((t) => t.formulas.size > 0) ?? active).toArray()
  }
  toArray(): Cell[][] {
    if (this.height * this.width > MAX) throw new Unreadable('too many cells')
    return Array.from({ length: this.height }, (_, r) => Array.from({ length: this.width }, (_x, c) => this.rows[r]?.[c] ?? null))
  }
}
