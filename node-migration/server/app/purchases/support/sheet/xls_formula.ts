/** C11 — Reader\Xls::getFormulaFromStructure: رموزُ صيغةٍ في BIFF8 إلى نصِّها. يُحتاج إليها حيث لم يحفظ الملفُّ نتيجة */
import { float14 } from '../../../t3/money.js'
import { Unreadable } from './cell.js'
import { columnName } from './shift.js'
import { XLS_FUNCTIONS, XLS_VARIADIC } from './tables.js'

/** ما يلتقطه القارئُ فتبقى الخليّةُ بقيمتها المحفوظة */
export class NoFormula extends Error {}
/** أسماءُ المصنّف وأوراقُه التي تشير إليها الصيغ */
export type Links = { names: string[]; external: string[]; books: string[]; refs: [number, number, number][]; sheets: string[] }
const OPERATORS: Record<number, string> = { 0x03: '+', 0x04: '-', 0x05: '*', 0x06: '/', 0x07: '^', 0x08: '&', 0x09: '<', 0x0a: '<=', 0x0b: '=', 0x0c: '>=', 0x0d: '>', 0x0e: '<>', 0x0f: ' ', 0x10: ',', 0x11: ':' }
const ERROR: Record<number, string> = { 0x00: '#NULL!', 0x07: '#DIV/0!', 0x0f: '#VALUE!', 0x17: '#REF!', 0x1d: '#NAME?', 0x24: '#NUM!', 0x2a: '#N/A' }
export const errorName = (code: number): string => ERROR[code] ?? ''
/** ‎readUnicodeString‎: رايةٌ ثمّ محارفُ بايتٍ أو بايتين */
export function unicode(d: Buffer, count: number): { value: string; size: number } {
  const wide = (d.readUInt8(0) & 1) === 1
  const size = 1 + count * (wide ? 2 : 1)
  return { value: d.toString(wide ? 'utf16le' : 'latin1', 1, size), size }
}
type Base = { row: number; column: number } | null

export function formulaText(structure: Buffer, links: Links, number: (b: Buffer) => number, base: Base = null): string {
  const size = structure.readUInt16LE(0)
  let extra = structure.subarray(2 + size)
  /** عنوانٌ: صفٌّ، ثمّ عمودٌ في بايته الأوّل ورايتا النسبيّة في أعلاه */
  const address = (row: number, flags: number, relative: boolean): string => {
    const [c, r] = [(flags & 0x4000) !== 0, (flags & 0x8000) !== 0]
    const column = relative && c && base ? (base.column + (flags & 0xff)) & 0xff : flags & 0xff
    const line = relative && r && base ? base.row + 1 + (row > 32767 ? row - 65536 : row) : row + 1
    return `${c ? '' : '$'}${columnName(column + 1)}${r ? '' : '$'}${line}`
  }
  const cell = (d: Buffer, relative = false) => address(d.readUInt16LE(0), d.readUInt16LE(2), relative)
  const area = (d: Buffer, relative = false) => `${address(d.readUInt16LE(0), d.readUInt16LE(4), relative)}:${address(d.readUInt16LE(2), d.readUInt16LE(6), relative)}`
  /** ‎readSheetRangeByRefIndex‎، وما لا يُعرف ‎#REF!‎ */
  const inSheet = (index: number, reference: string): string => {
    const ref = links.refs[index]
    if (!ref) return `!${reference}`
    const [book, first, last] = ref
    if (links.books[book] === undefined) throw new Unreadable('external book')
    if (links.books[book] !== 'internal' || first === 0xffff || last === 0xffff) return '#REF!'
    const [from, to] = [links.sheets[first], links.sheets[last]]
    if (from === undefined || to === undefined) throw new Unreadable('sheet reference')
    const range = (from === to ? from : `${from}:${to}`).replaceAll("'", "''")
    return `${/[ !"@#£$%&{()}<>=+'|^,;-]/u.test(range) ? `'${range}'` : range}!${reference}`
  }
  /** ثابتٌ لا يُعرف نوعُه يُسقط الصيغةَ بعد قراءة رموزها كلِّها */
  let unknown = false
  const constant = (): string => {
    const kind = extra.readUInt8(0)
    if (kind === 0x02) {
      const s = unicode(extra.subarray(3), extra.readUInt16LE(1))
      extra = extra.subarray(3 + s.size)
      return `"${s.value}"`
    }
    unknown ||= ![0x00, 0x01, 0x04, 0x10].includes(kind)
    const v = kind === 0x00 ? '' : kind === 0x01 ? float14(number(extra.subarray(1, 9))) : kind === 0x04 ? (extra.readUInt8(1) ? 'TRUE' : 'FALSE') : errorName(extra.readUInt8(1))
    extra = extra.subarray(9)
    return v
  }
  const matrix = (): string => {
    const [columns, lines] = [extra.readUInt8(0) + 1, extra.readUInt16LE(1) + 1]
    extra = extra.subarray(3)
    return `{${Array.from({ length: lines }, () => Array.from({ length: columns }, constant).join(',')).join(';')}}`
  }
  const read = (data: Buffer): string => {
    const stack: string[] = []
    // مسافاتٌ وأسطرٌ تسبق الرمزَ التالي، أو قوسَ الفتح، أو قوسَ الإغلاق
    const space = ['', '', '', '', '', '']
    const take = (...at: number[]) => at.map((i) => space.splice(i, 1, '')[0]).join('')
    const pop = () => stack.pop() ?? ''
    const call = (name: string, count: number) => {
      const args = Array.from({ length: count }, pop).reverse()
      stack.push(`${take(1, 0)}${name}(${args.join(',')})`)
    }
    for (let p = 0; p < data.length; ) {
      const [id, d] = [data.readUInt8(p), data.subarray(p + 1)]
      const kind = id >= 0x40 && id < 0x80 ? (id & 0x1f) | 0x20 : id
      const leaf = (value: string, length: number) => {
        stack.push(take(1, 0) + value)
        p += length
      }
      if (OPERATORS[id]) {
        const right = pop()
        stack.push(pop() + take(1, 0) + OPERATORS[id] + right)
        p++
      } else if (id === 0x12 || id === 0x13) {
        stack.push(`${take(1, 0)}${id === 0x12 ? '+' : '-'}${pop()}`)
        p++
      } else if (id === 0x14) {
        stack.push(`${pop()}${take(1, 0)}%`)
        p++
      } else if (id === 0x15) {
        stack.push(`${take(3, 2)}(${pop()}${take(5, 4)})`)
        p++
      } else if (id === 0x16) leaf('', 1)
      else if (id === 0x17) {
        const s = unicode(d.subarray(1), d.readUInt8(0))
        leaf(`"${s.value.replaceAll('"', '""')}"`, 2 + s.size)
      } else if (id === 0x19) {
        const flag = d.readUInt8(0)
        if (flag === 0x04) p += 2 * d.readUInt16LE(1) + 6
        else if (flag === 0x10) {
          call('SUM', 1)
          p += 4
        } else if (flag === 0x40 || flag === 0x41) {
          const type = d.readUInt8(1)
          if (type > 5) throw new NoFormula('space')
          space[type] = (type % 2 ? '\n' : ' ').repeat(d.readUInt8(2))
          p += 4
        } else if ([0x01, 0x02, 0x08].includes(flag)) p += 4
        else throw new NoFormula('attribute')
      } else if (id === 0x1c) leaf(errorName(d.readUInt8(0)), 2)
      else if (id === 0x1d) leaf(d.readUInt8(0) ? 'TRUE' : 'FALSE', 2)
      else if (id === 0x1e) leaf(String(d.readUInt16LE(0)), 3)
      else if (id === 0x1f) leaf(float14(number(d.subarray(0, 8))), 9)
      else if (kind === 0x20) leaf(matrix(), 8)
      else if (kind === 0x21) {
        const f = XLS_FUNCTIONS[d.readUInt16LE(0)]
        if (!f) throw new NoFormula('function')
        call(f[0], f[1])
        p += 3
      } else if (kind === 0x22) {
        const [count, f] = [d.readUInt8(0), XLS_VARIADIC[d.readUInt16LE(1)]]
        if (f === undefined) throw new NoFormula('function')
        if (f !== '') call(f, count)
        else {
          // دالّةٌ من خارج إكسل: اسمُها أوّلُ وسائطها
          const args = Array.from({ length: count - 1 }, pop).reverse()
          stack.push(`${take(1, 0)}${pop()}(${args.join(',')})`)
        }
        p += 4
      } else if (kind === 0x23) leaf(links.names[d.readUInt16LE(0) - 1] ?? '', 5)
      else if (kind === 0x24) leaf(cell(d), 5)
      else if (kind === 0x25) leaf(area(d), 9)
      else if (kind === 0x26 || kind === 0x27) {
        const length = d.readUInt16LE(4)
        const inner = read(d.subarray(6, 6 + length))
        if (kind === 0x26) extra = extra.subarray(2 + 8 * extra.readUInt16LE(0))
        leaf(inner, 7 + length)
      } else if (kind === 0x29) {
        const length = d.readUInt16LE(0)
        leaf(read(d.subarray(2, 2 + length)), 3 + length)
      } else if (kind === 0x2c) leaf(cell(d, true), 5)
      else if (kind === 0x2d) leaf(area(d, true), 9)
      else if (kind === 0x39) leaf(links.external[d.readUInt16LE(2) - 1] ?? '', 7)
      else if (kind === 0x3a) leaf(inSheet(d.readUInt16LE(0), cell(d.subarray(2))), 7)
      else if (kind === 0x3b) leaf(inSheet(d.readUInt16LE(0), area(d.subarray(2))), 11)
      else throw new NoFormula(`token ${id}`)
    }
    return stack[0] ?? ''
  }
  const text = read(structure.subarray(2, 2 + size))
  if (unknown) throw new NoFormula('constant')
  return text
}
