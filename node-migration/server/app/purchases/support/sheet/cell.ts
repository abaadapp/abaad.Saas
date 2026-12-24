/** C11 — خليّةُ PhpSpreadsheet: قيمتُها كما تصل من ‎toArray(null, true, false)‎، والجدولُ الذي تُجمع فيه ثمّ تُحسب صيغُه */
import { float14 } from '../../../t3/money.js'
import { evaluate, parses, Unsupported } from './formula.js'

export type Cell = string | number | boolean | null
/** ما يرميه القارئُ في Laravel فيُردّ «تعذّر قراءة الملف» */
export class Unreadable extends Error {}
/** صيغةٌ يحسبها Laravel ولا يحسبها هذا القارئ، ولا نتيجةَ محفوظةً لها: تُردّ بالرسالة نفسها (LARAVEL-DIFFERENCES، C11-7) */
export class Uncalculated extends Unreadable {}

const ERRORS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CALC!']
export const errorCode = (v: string): string => (ERRORS.includes(v) ? v : '#NULL!')
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
export const isNumeric = (v: string): boolean => NUMERIC.test(v)
/** عددٌ عشريٌّ في PHP: ما بلغ 1e15 يُكتب بالأُسّ ولو كان صحيحًا، فيُحفظ بنصّه */
export const real = (n: number): Cell => (Number.isInteger(n) && Math.abs(n) >= 1e15 ? float14(n) : n)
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
    return Number.isFinite(Number(v)) ? (real(Number(v)) as string | number) : v
  }
  return string(v)
}

/** صيغةٌ لم تُحسب بعد، ومعها القيمةُ التي حفظها الملفّ لها إن وُجدت */
export class Formula {
  constructor(
    readonly text: string,
    readonly saved?: Cell
  ) {}
}
/** ‎`setValue`‎: نصٌّ يبدأ بـ«=» صيغةٌ ما دام المحلّلُ يقرؤه */
export const typed = (v: string, saved?: Cell): Cell | Formula => (v[0] === '=' && parses(v) ? new Formula(v, saved) : bind(v))

const MAX = 2_000_000
export class Grid {
  private readonly rows: (Cell | Formula | undefined)[][] = []
  private width = 1
  private height = 1
  private count = 0
  /** بُعدُ عمودٍ يُضبط بلا خليّةٍ فيه يمدّ الجدول */
  widen(columns: number): void {
    if (columns > 16_384) throw new Unreadable('column out of range')
    this.width = Math.max(this.width, columns)
  }
  set(row: number, column: number, value: Cell | Formula): void {
    if (row < 0 || column < 0 || row >= 1_048_576 || column >= 16_384 || ++this.count > MAX) throw new Unreadable('cell out of range')
    ;(this.rows[row] ??= [])[column] = value
    this.width = Math.max(this.width, column + 1)
    this.height = Math.max(this.height, row + 1)
  }
  /** تنسيقُ خليّةٍ يُنشئها فارغة */
  mark(row: number, column: number): void {
    if (this.get(row, column) === undefined) this.set(row, column, null)
  }
  get(row: number, column: number): Cell | Formula | undefined {
    return this.rows[row]?.[column]
  }
  /** أبعدُ صفٍّ فيه قيمة — لنطاق الأعمدة ‎A:A‎ */
  get size(): [number, number] {
    return [this.height, this.width]
  }
  toArray(): Cell[][] {
    if (this.height * this.width > MAX * 4) throw new Unreadable('too many cells')
    const values = new Map<string, Cell>()
    const open = new Set<string>()
    const value = (r: number, c: number): Cell => {
      const cell = this.rows[r]?.[c]
      if (!(cell instanceof Formula)) return cell ?? null
      const key = `${r},${c}`
      if (values.has(key)) return values.get(key)!
      if (open.has(key)) return 0 // مرجعٌ يدور: PhpSpreadsheet يعيد ما لم يُحسب بعد صفرًا
      open.add(key)
      let out: Cell
      try {
        out = evaluate(cell.text, r, c, value, () => this.size)
      } catch (e) {
        if (!(e instanceof Unsupported)) throw new Unreadable((e as Error).message)
        // دالّةٌ لا يحسبها هذا القارئ: القيمةُ المحفوظةُ في الملفّ، وإلّا رُدّ الملفّ كما يُردّ ما لا يُقرأ
        if (cell.saved === undefined) throw new Uncalculated(`formula: ${e.message}`)
        out = cell.saved
      }
      values.set(key, out)
      return out
    }
    return Array.from({ length: this.height }, (_, r) => Array.from({ length: this.width }, (_x, c) => value(r, c)))
  }
}
