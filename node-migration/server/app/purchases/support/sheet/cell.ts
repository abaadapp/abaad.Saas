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
/** عددٌ صحيحٌ من 64 خانة: ما فوق دقّة JS يُحفظ بأرقامه نصًّا */
export function whole(text: string): Cell {
  const n = Number(text)
  if (!Number.isInteger(n) || Number.isSafeInteger(n)) return n
  if (Math.abs(n) >= 2 ** 63) return real(n)
  return String(BigInt(/^[+-]?\d+$/.test(text.trim()) ? text.trim().replace('+', '') : n))
}
/** DataType::checkString */
export const string = (v: string): string => [...v].slice(0, 32767).join('').replace(/\r\n?/g, '\n')

/** DefaultValueBinder: النصُّ الذي يُقرأ عددًا يصير عددًا، فيسقط ما قبله من «+» وما بعده من أصفار */
export function bind(v: string): string | number {
  if (/^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][-+]?[0-2]?\d{1,3})?$/.test(v)) {
    const digits = v.replace(/^[+-]+/, '')
    if (digits.length > 1 && digits[0] === '0' && digits[1] !== '.') return v
    if (!/[eE.]/.test(v) && Math.abs(Number(v)) > 999_999_999_999_999) return v
    return Number.isFinite(Number(v)) ? (/[eE.]/.test(v) ? (real(Number(v)) as string | number) : Number(v)) : v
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
export const typed = (v: string, saved?: Cell): Cell | Formula => (v.length > 1 && v[0] === '=' && parses(v) ? new Formula(v, saved) : bind(v))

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
      open.delete(key)
      if (typeof out === 'number') out = real(out)
      values.set(key, out)
      return out
    }
    return Array.from({ length: this.height }, (_, r) => Array.from({ length: this.width }, (_x, c) => value(r, c)))
  }
}
/** ‎A→0‎ */
export const columnOf = (letters: string): number => [...letters.toUpperCase()].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1
