/**
 * C2 — ورقةٌ واحدة كما يكتبها PhpSpreadsheet بخاناتٍ ملوّنة ومدموجة (`setCellValue` و`getStyle`). أجزاءُ XML مطابقةٌ بايتًا بايتًا؛
 * والحاوية (zip) تختلف بالضغط والتاريخ وحدهما. النصُّ الذي يبدأ بـ«=» يبقى نصًّا (TextOnlyBinder).
 */
import { phpTrim } from '../t5/php.js'
import { iso8601, numberFormat, round, type T } from './php.js'
import { PARTS } from './plain_parts.js'
import { column, strWidth, zip } from './xlsx.js'

export type Look = Partial<{
  bold: boolean
  size: number
  color: string
  fill: string
  align: string
  format: string
  quoted: boolean
}>
/** عددٌ عشريّ في PHP يُكتب بكسرٍ ولو كان صحيحًا (5350.0)، والصحيحُ بلا كسر */
export type Value = string | { int: number } | { float: number }
type Kind = 's' | 'n' | 'e'
type Cell = { value: string; kind: Kind; look: number }

const ERRORS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CALC!']
const NUMERIC = /^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][+-]?[0-2]?\d{1,3})?$/
/** ما له رقمٌ في Excel نفسِه لا يُكتب في الملفّ (NumberFormat::builtInFormatCodeIndex) */
const BUILT_IN: Record<string, number> = { '#,##0': 3, '#,##0.00': 4 }
const DEFAULT_WIDTH = 9.140625
const MAX_TEXT = 32767

const escText = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** (string) على عددٍ عشريّ بدقّة PHP الافتراضيّة (١٤ رقمًا) */
const short = (x: number) => String(Number(x.toPrecision(14)))
/** StringHelper::convertToString: الصحيحُ ثمّ كسرُه بأربعة عشر رقمًا معنويًّا (4899.053 ← 4899.052999999999884) */
function floatText(x: number): string {
  const whole = Math.floor(Math.abs(x))
  const fraction = /^0\.(\d+)$/.exec(short(Math.abs(x) - whole))
  const text = fraction ? `${x < 0 ? '-' : ''}${whole}.${fraction[1]}` : short(x)
  return text
}
/** StringHelper::controlCharacterPHP2OOXML */
const ooxml = (s: string) =>
  s.replace(/_(x[0-9A-F]{4}_)/g, '_x005F_$1').replace(
    // eslint-disable-next-line no-control-regex
    /[\0-\x08\x0B\x0C\x0E-\x1F]/g,
    (ch) => `_x${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`
  )
/** DefaultValueBinder: النصُّ الذي يُقرأ عددًا يصير عددًا، إلّا ما بدأ بصفرٍ أو طال عن ١٥ رقمًا */
function bind(raw: Value): Omit<Cell, 'look'> {
  if (typeof raw !== 'string') {
    if ('int' in raw) return { value: String(raw.int), kind: 'n' }
    const text = floatText(raw.float)
    return { value: text.includes('.') ? text : text + '.0', kind: 'n' }
  }
  const digits = raw.replace(/^[+-]+/, '')
  const padded = digits.length > 1 && digits[0] === '0' && digits[1] !== '.'
  if (NUMERIC.test(raw) && !padded && Number.isFinite(Number(raw))) {
    if (/[eE.]/.test(raw)) return bind({ float: Number(raw) })
    if (Math.abs(Number(raw)) <= 999999999999999) return bind({ int: Number(raw) })
  }
  if (ERRORS.includes(raw)) return { value: raw, kind: 'e' }
  const cut = [...raw].slice(0, MAX_TEXT).join('')
  return { value: cut.replace(/\r\n?/g, '\n'), kind: 's' }
}
/** Font::calculateColumnWidth التقديريّ: بحجم خطّ الخانة، وحشوةٌ بعرض «n» */
function widthOf(text: string, size: number): number {
  const pixels = (n: number) => Math.trunc((Math.trunc(8.26 * n) * size) / 11)
  const lines = text.split('\n').map((line) => pixels(strWidth(line)) + pixels(1))
  return round(round((Math.max(...lines) * DEFAULT_WIDTH) / 64, 4), 3)
}

export class PlainBook {
  private readonly cells = new Map<number, Map<number, Cell>>()
  /** الأنماطُ بترتيب نشأتها؛ وما لا تحمله خانةٌ في الآخر يُسقط (garbageCollect) */
  private readonly looks: Look[] = [{}]
  private readonly merges: { row: number; from: number; to: number }[] = []
  private selected = ['A1', 'A1']

  constructor(private readonly title: string) {}

  set(col: number, row: number, value: Value): this {
    const cell = this.cell(col, row)
    Object.assign(cell, bind(value))
    if (typeof value === 'string' && value.length > 1 && value[0] === '=')
      cell.look = this.lookId({ ...this.looks[cell.look], quoted: true })
    return this
  }
  /** `getStyle(…)->…`: كلُّ نداءٍ نمطٌ جديد من نمط الخانة القائم */
  style(row: number, from: number, to: number, look: Look): this {
    for (let col = from; col <= to; col++) {
      const cell = this.cell(col, row)
      cell.look = this.lookId({ ...this.looks[cell.look], ...look })
    }
    const [first, last] = [`${column(from)}${row}`, `${column(to)}${row}`]
    this.selected = [first, from === to ? first : `${first}:${last}`]
    return this
  }
  merge(row: number, from: number, to: number): this {
    this.merges.push({ row, from, to })
    for (let col = from; col <= to; col++) this.cell(col, row)
    return this
  }

  private cell(col: number, row: number): Cell {
    const line = this.cells.get(row) ?? new Map<number, Cell>()
    this.cells.set(row, line)
    const found = line.get(col) ?? { value: '', kind: 's', look: 0 }
    line.set(col, found)
    return found
  }
  private lookId(look: Look): number {
    const key = (x: Look) => JSON.stringify(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
    const at = this.looks.findIndex((x) => key(x) === key(look))
    return at >= 0 ? at : this.looks.push(look) - 1
  }

  bytes(now: T): Buffer {
    const lines = [...this.cells].sort(([a], [b]) => a - b)
    const used = new Set(lines.flatMap(([, line]) => [...line.values()].map((x) => x.look)))
    const kept = this.looks.map((_, i) => i).filter((i) => i === 0 || used.has(i))
    const strings = new Map<string, number>()
    const wide = Math.max(...lines.flatMap(([, line]) => [...line.keys()]))
    const write = (cell: Cell, ref: string) => {
      const look = kept.indexOf(cell.look)
      if (!look && cell.value === '') return ''
      const open = `<c r="${ref}"${look ? ` s="${look}"` : ''}`
      if (cell.value === '') return `${open}/>`
      if (cell.kind === 'n') return `${open}><v>${cell.value}</v></c>`
      if (cell.kind === 'e') return `${open} t="e"><v>${escText(cell.value)}</v></c>`
      if (!strings.has(cell.value)) strings.set(cell.value, strings.size)
      return `${open} t="s"><v>${strings.get(cell.value)}</v></c>`
    }
    const data = lines.map(([row, line]) => {
      const cells = [...line]
        .sort(([a], [b]) => a - b)
        .map(([col, cell]) => write(cell, `${column(col)}${row}`))
      return `<row r="${row}" spans="1:${wide}">${cells.join('')}</row>`
    })
    const fill: Record<string, string> = {
      title: escText(this.title),
      now: iso8601(now),
      sheet: this.sheetXml(data.join(''), wide, lines[lines.length - 1][0]),
      strings: this.stringsXml([...strings.keys()]),
      styles: this.stylesXml(kept.map((i) => this.looks[i])),
    }
    return zip(PARTS.map(([name, body]) => [name, body.replace(/«(\w+)»/g, (_, key) => fill[key])]))
  }

  /** calculateColumnWidths: أعرضُ ما يُعرض في العمود (المنسَّقُ لا المخزون)، والمدموجُ لا يُقاس */
  private widths(wide: number): number[] {
    const merged = (row: number, col: number) =>
      this.merges.some((m) => m.row === row && col >= m.from && col <= m.to)
    const out = Array<number>(wide).fill(-1)
    for (const [row, line] of this.cells)
      for (const [col, cell] of line) {
        if (cell.value === '' || merged(row, col)) continue
        const look = this.looks[cell.look]
        const decimals = look.format?.split('.')[1]?.length ?? 0
        const plain = cell.kind === 'n' ? cell.value.replace(/\.0$/, '') : cell.value
        const shown =
          look.format && cell.kind === 'n' ? numberFormat(Number(cell.value), decimals) : plain
        out[col - 1] = Math.max(out[col - 1], widthOf(shown, look.size ?? 11))
      }
    return out.map((w) => (w === -1 ? DEFAULT_WIDTH : w))
  }
  private sheetXml(data: string, wide: number, last: number): string {
    const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    const names = [
      `xmlns="${main}"`,
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
      'xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"',
      'xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"',
      'xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main"',
      'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="x14ac"',
      'xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac"',
    ]
    const cols = this.widths(wide)
      .map(
        (w, i) =>
          `<col min="${i + 1}" max="${i + 1}" width="${w}" bestFit="true" customWidth="true" style="0"/>`
      )
      .join('')
    const merges = this.merges
      .map((m) => `<mergeCell ref="${column(m.from)}${m.row}:${column(m.to)}${m.row}"/>`)
      .join('')
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
      `<worksheet ${names.join(' ')}>`,
      '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/></sheetPr>',
      `<dimension ref="A1:${column(wide)}${last}"/>`,
      '<sheetViews><sheetView tabSelected="1" workbookViewId="0" showGridLines="true" showRowColHeaders="1" rightToLeft="true">',
      `<selection activeCell="${this.selected[0]}" sqref="${this.selected[1]}"/></sheetView></sheetViews>`,
      '<sheetFormatPr defaultRowHeight="14.4" outlineLevelRow="0" outlineLevelCol="0"/>',
      `<cols>${cols}</cols><sheetData>${data}</sheetData>`,
      merges && `<mergeCells>${merges}</mergeCells>`,
      '<printOptions gridLines="false" gridLinesSet="true"/>',
      '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>',
      '<pageSetup paperSize="1" orientation="default" scale="100" fitToHeight="1" fitToWidth="1" pageOrder="downThenOver"/>',
      '</worksheet>',
    ].join('')
  }
  private stringsXml(strings: string[]): string {
    const items = strings.map((s) => {
      const text = ooxml(s)
      const padded = phpTrim(text) !== text
      return `<si><t${padded ? ' xml:space="preserve"' : ''}>${escText(text)}</t></si>`
    })
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${strings.length}">${items.join('')}</sst>`
  }
  private stylesXml(looks: Look[]): string {
    const table = (first: string[]) => {
      const list = [...first]
      const id = (item: string) => {
        if (!list.includes(item)) list.push(item)
        return list.indexOf(item)
      }
      return { list, id }
    }
    const [fonts, fills, formats] = [
      table([]),
      table(['none', 'gray125'].map((x) => `<patternFill patternType="${x}"/>`)),
      table([]),
    ]
    const flag = (x: unknown) => (x ? 1 : 0)
    const xfs = looks.map((x) => {
      const font = fonts.id(
        `<font><b val="${flag(x.bold)}"/><i val="0"/><strike val="0"/><u val="none"/><sz val="${x.size ?? 11}"/><color rgb="FF${x.color ?? '000000'}"/><name val="Calibri"/></font>`
      )
      const solid = `<patternFill patternType="solid"><fgColor rgb="FF${x.fill}"/><bgColor rgb="FF000000"/></patternFill>`
      const fill = x.fill ? fills.id(solid) : 0
      const format = x.format ? (BUILT_IN[x.format] ?? 164 + formats.id(x.format)) : 0
      const quote = x.quoted ? ' quotePrefix="1"' : ''
      const head = `<xf xfId="0" fontId="${font}"${quote} numFmtId="${format}" fillId="${fill}" borderId="0" applyFont="${flag(font)}" applyNumberFormat="${flag(format)}" applyFill="${flag(fill)}" applyBorder="0" applyAlignment="${flag(x.align)}"`
      return x.align
        ? `${head}><alignment horizontal="${x.align}" vertical="bottom" textRotation="0" wrapText="false" shrinkToFit="false"/></xf>`
        : `${head}/>`
    })
    const codes = formats.list
      .map((code, i) => `<numFmt numFmtId="${164 + i}" formatCode="${escText(code)}"/>`)
      .join('')
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      codes ? `<numFmts count="${formats.list.length}">${codes}</numFmts>` : '<numFmts count="0"/>',
      `<fonts count="${fonts.list.length}">${fonts.list.join('')}</fonts>`,
      `<fills count="${fills.list.length}">${fills.list.map((x) => `<fill>${x}</fill>`).join('')}</fills>`,
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>',
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
      `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>`,
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/>',
      '<tableStyles defaultTableStyle="TableStyleMedium9" defaultPivotStyle="PivotTableStyle1"/></styleSheet>',
    ].join('')
  }
}
