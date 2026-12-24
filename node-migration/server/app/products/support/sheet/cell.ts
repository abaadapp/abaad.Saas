/** C14 — قيمةُ الخانة في PhpSpreadsheet: النوعُ من النصّ (DefaultValueBinder) والعددُ كما يحسبه ‎`0 + $value`‎ */
import { float, type PhpFloat } from '../../../core/validation/php.js'
import { NotPorted } from '../../../t3/sale.js'

export type Cell = null | boolean | number | bigint | PhpFloat | string
/** ما يردّه Laravel «تعذّر قراءة الملف» */
export class Unreadable extends Error {}

const INT = /^[ \t\n\r\v\f]*[+-]?\d+[ \t\n\r\v\f]*$/
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
export const isNumericText = (s: string) => NUMERIC.test(s)
/** ‎0 + "نصّ عدديّ"‎: صحيحٌ ما دام يسعه int64، وإلّا عشريّ */
export function toNumber(s: string): Cell {
  if (INT.test(s)) {
    const n = BigInt(s.trim().replace(/^\+/, ''))
    if (n >= -(2n ** 63n) && n < 2n ** 63n) return Number.isSafeInteger(Number(n)) ? Number(n) : n
  }
  return real(Number(s))
}
/** عشريٌّ يُحفظ عشريًّا متى خرج عن المدى الذي يُكتب فيه الصحيحُ سواء */
export const real = (n: number): Cell => (Number.isInteger(n) && Math.abs(n) >= 1e15 ? float(n) : n)
/** DataType::checkString */
export const text = (s: string) => [...s].slice(0, 32767).join('').replace(/\r\n?/g, '\n')

const ERRORS = new Set(['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CALC!'])
export const errorCode = (s: string | null) => (s !== null && ERRORS.has(s) ? s : '#NULL!')
/** DefaultValueBinder::dataTypeForValue ثمّ setValueExplicit */
export function bindText(value: string): Cell {
  if (value.length > 1 && value[0] === '=') throw new NotPorted('spreadsheet formula without a stored result')
  if (/^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][+-]?[0-2]?\d{1,3})?\n?$/.test(value)) {
    const digits = value.replace(/^[+-]+/, '')
    const code = digits.length > 1 && digits[0] === '0' && digits[1] !== '.' // رمزٌ بصفرٍ بادئ
    const long = !/[eE.]/.test(value) && Math.abs(Number(value)) > 999_999_999_999_999
    if (!code && !long && isNumericText(value) && Number.isFinite(Number(value))) return toNumber(value)
  }
  return text(value)
}
