/** C11 — ReferenceHelper::updateFormulaReferences: صيغةُ XLSX المشتركةُ تُنقل من خليّتها الأولى إلى غيرها، وما عليه ‎$‎ أو معه اسمُ ورقةٍ يبقى */
import { Unreadable } from './cell.js'

const name = (n: number): string => (n > 26 ? name(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26))
const index = (s: string) => [...s.toUpperCase()].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0)
export { name as columnName }

// ‎\w‎ و‎\d‎ في ‎/u‎ عند PHP تشملان حروفَ العربيّة وأرقامَها
const SHEET = String.raw`((?:[\p{L}\p{N}_]*|'[^!]*')!)`
const CELL = String.raw`(\$?[a-z]{1,3}\$?\p{Nd}+)`
const [ROWS, COLUMNS, AREA, ONE] = [
  String.raw`${SHEET}?(\$?\p{Nd}+):(\$?\p{Nd}+)`,
  String.raw`${SHEET}?(\$?[a-z]{1,3}):(\$?[a-z]{1,3})`,
  `${SHEET}?${CELL}:${CELL}`,
  String.raw`${SHEET}?(?<![:a-z1-9_.$])${CELL}(?=[^:!\p{Nd}'])`,
].map((p) => new RegExp(p, 'giu'))
const literally = (s: string) => s.replace(/[.\\+*?[^\]$(){}=!<>|:\-#/]/g, '\\$&')

export function shift(formula: string, rows: number, columns: number): string {
  const move = (ref: string): string => {
    const m = /^(\$?)([A-Z]{1,3})(\$?)(\d{1,7})$/i.exec(ref)
    if (!m || Number(m[4]) > 1_048_576 || index(m[2]) > 16_384) throw new Unreadable(`reference ${ref}`)
    const x = m[1] ? index(m[2]) : Math.min(index(m[2]) + columns, 16_384)
    if (x < 1) throw new Unreadable(`reference ${ref}`)
    return `${m[1]}${m[1] ? m[2] : name(x)}${m[3]}${m[3] || Number(m[4]) < 1 ? m[4] : Math.min(Number(m[4]) + rows, 1_048_576)}`
  }
  return formula
    .split('"')
    .map((block, i) => {
      if (i % 2) return block
      const padded = ` ${block.replace(/(\w*|'[^!]*')!/g, (_m, sheet: string) => {
        // اسمُ ورقةٍ حرفُه الأخيرُ ليس لاتينيًّا يُقرأ فارغًا، فينكسر القارئ
        if (sheet === '') throw new Unreadable('sheet name')
        return "'\uFFFD'!"
      })} `
      /** كلُّ مرجعٍ وما يصير إليه، مرتّبةً من الأبعد فلا يُنقل المنقول */
      const moves = new Map<number, [RegExp, string]>()
      const add = (key: number, pattern: string, to: string) => moves.set(key, [new RegExp(pattern, 'gi'), literally(to).replaceAll('\\$', '$')])
      const at = (ref: string) => {
        const m = /^(\$?)([A-Z]+)(\$?)(\d+)$/i.exec(ref)!
        return { column: index(m[2]) + 100_000, row: Number(m[4]) + 10_000_000, fixedColumn: m[1] ? 1 : 0, fixedRow: m[3] ? 1 : 0 }
      }
      for (const [, sheet, a, b] of padded.matchAll(ROWS)) {
        const to = `${move(`$A${a}`).slice(2)}:${move(`$A${b}`).slice(2)}`
        if (to !== `${a}:${b}` && !sheet) add(Number(`100000${10_000_000 + Number(a.replace('$', ''))}`), `(?<!\\d\\$!)${literally(`${a}:${b}`)}(?!\\d)`, to)
      }
      for (const [, sheet, a, b] of padded.matchAll(COLUMNS)) {
        const to = `${move(`${a}$1`).slice(0, -2)}:${move(`${b}$1`).slice(0, -2)}`
        if (to !== `${a}:${b}` && !sheet) add(Number(`${index(a.replace('$', '')) + 100_000}10000000`), `(?<![A-Z$!])${literally(`${a}:${b}`)}(?![A-Z])`, to)
      }
      for (const [, sheet, a, b] of padded.matchAll(AREA)) {
        const to = `${move(a)}:${move(b)}`
        if (to !== `${a}:${b}` && !sheet) add(Number(`${at(a).column}${at(a).row}`), `(?<![A-Z]\\$!)${literally(`${a}:${b}`)}(?!\\d)`, to)
      }
      for (const [, sheet, a] of padded.matchAll(ONE)) {
        const [to, p] = [move(a), at(a)]
        if (to !== a && !sheet) add(Number(`${p.row}${p.fixedRow}${p.column}${p.fixedColumn}`), `(?<![A-Z$!])${literally(a)}(?!\\d)`, to)
      }
      if (!moves.size) return block
      const down = columns > 0 || rows > 0
      return [...moves]
        .sort(([a], [b]) => (down ? b - a : a - b))
        .reduce((s, [, [from, to]]) => s.replace(from, () => to), block)
        .replaceAll('\\', '')
    })
    .join('"')
}
