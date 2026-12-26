/**
 * C2 — XlsxWriter وWorkbook: ملفّ Excel كما يكتبه Laravel. أجزاء XML مطابقةٌ بايتًا بايتًا؛ والحاوية (zip) تختلف بالضغط والتاريخ وحدهما.
 */
import { phpTrim } from '../t5/php.js'
import { crc32, deflateRawSync } from 'node:zlib'
import { DAY, numberFormat, parse, r3, round, t, type Locale } from './php.js'
import { baseCurrency } from './money.js'
import type { Ctx } from './context.js'

export type Kind = 'text' | 'money' | 'number' | 'int' | 'auto' | 'date' | 'datetime'
type Spec = Partial<{
  bold: boolean
  italic: boolean
  size: number
  color: string
  fill: string
  align: string
  format: string
}>
/** عددٌ يُكتب عشريًّا كما في PHP (5.0) ولو كان صحيحًا */
type Cell = { value: string; style: number; numeric: boolean; width: number }
type Sheet = {
  name: string
  xml: string[]
  widths: Map<number, number>
  merges: string[]
  freeze: number | null
}

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
/** ما لا يقبله XML يُحذف */
const inXml = (code: number) =>
  [0x9, 0xa, 0xd].includes(code) ||
  (code >= 0x20 && code <= 0xd7ff) ||
  (code >= 0xe000 && code <= 0xfffd) ||
  code >= 0x10000
const clean = (s: string) => [...s].filter((ch) => inXml(ch.codePointAt(0)!)).join('')

/** var_export لعددٍ عشريّ: أقصرُ كتابةٍ تعيد العدد، و«.0» للصحيح */
export function floatText(x: number): string {
  if (!Number.isFinite(x)) return '0'
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0'
  const [mantissa, exponent] = x.toExponential().split('e')
  const e = Number(exponent)
  if (e < -5 || e >= 17) {
    const m = mantissa.includes('.') ? mantissa : mantissa + '.0'
    return `${m}E${e >= 0 ? '+' : ''}${e}`
  }
  const s = String(x)
  return s.includes('.') ? s : s + '.0'
}
/** عمودٌ بالحروف: 1 ← A، 27 ← AA */
export function column(index: number): string {
  let letters = ''
  for (let i = index; i > 0; i = Math.floor((i - 1) / 26))
    letters = String.fromCharCode(65 + ((i - 1) % 26)) + letters
  return letters
}
const WIDE =
  /[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uA960-\uA97C\uAC00-\uD7A3\uF900-\uFAFF\uFE10-\uFE19\uFE30-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{20000}-\u{3FFFD}]/u
/** mb_strwidth */
export const strWidth = (s: string) => [...s].reduce((n, ch) => n + (WIDE.test(ch) ? 2 : 1), 0)

const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
/** نصٌّ يُقرأ عددًا في الخانات «التلقائيّة»: لا صفرَ بادئًا (هاتف، رمز) ولا علامةً موجبة ولا أطولَ من ١٥ */
const autoNumber = (s: string) =>
  NUMERIC.test(s) && !/^[+\s]|^-?0\d/.test(s) && Buffer.byteLength(s) <= 15

export class Workbook {
  private sheets: Sheet[] = []
  private styles = new Map<string, number>([['', 0]])
  private formats = ['']
  private xfs: { font: number; fill: number; numFmt: number; align: string | null }[] = [
    { font: 0, fill: 0, numFmt: 0, align: null },
  ]
  private fonts = new Map<string, number>([['||||', 0]])
  private fills = new Map<string, number>([
    ['none', 0],
    ['gray125', 1],
  ])
  private numFmts = new Map<string, number>()
  private at = 1
  private kinds: Kind[] = []
  private firstTable = true
  private rows = 0
  private readonly locale: Locale
  private readonly moneyFormat: string

  constructor(title: string, locale: Locale, moneyFormat: string) {
    this.locale = locale
    this.moneyFormat = moneyFormat
    this.sheet(title)
  }
  static async blank(c: Ctx, title: string): Promise<Workbook> {
    const { decimals } = await baseCurrency(c)
    return new Workbook(title, c.locale, decimals > 0 ? '#,##0.' + '0'.repeat(decimals) : '#,##0')
  }

  private get current(): Sheet {
    return this.sheets[this.sheets.length - 1]
  }
  sheet(title: string): this {
    this.sheets.push({
      name: this.uniqueName(title),
      xml: [],
      widths: new Map(),
      merges: [],
      freeze: null,
    })
    this.at = 1
    this.kinds = []
    this.firstTable = true
    this.rows = 0
    return this
  }
  private uniqueName(title: string): string {
    const cut = [...title.replace(/[*:/\\?[\]]/g, ' ')].slice(0, 28).join('')
    const base = phpTrim(cut) || 'Sheet'
    const taken = new Set(this.sheets.map((s) => s.name.toLowerCase()))
    let name = base
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`
    return name
  }

  private indexOf(map: Map<string, number>, key: string, from = 0): number {
    const found = map.get(key)
    if (found !== undefined) return found
    map.set(key, from + map.size)
    return from + map.size - 1
  }
  private style(spec: Spec): number {
    const kept = Object.fromEntries(Object.entries(spec).filter(([, v]) => v)) as Spec
    const key = JSON.stringify(Object.keys(kept).length ? kept : [])
    const found = this.styles.get(key)
    if (found !== undefined) return found
    const font = this.indexOf(
      this.fonts,
      [kept.bold ? 'b' : '', kept.italic ? 'i' : '', kept.size ?? '', kept.color ?? '', ''].join(
        '|'
      )
    )
    const fill = kept.fill ? this.indexOf(this.fills, kept.fill) : 0
    const numFmt = kept.format ? this.indexOf(this.numFmts, kept.format, 164) : 0
    this.xfs.push({ font, fill, numFmt, align: kept.align ?? null })
    this.formats.push(kept.format ?? '')
    this.styles.set(key, this.xfs.length - 1)
    return this.xfs.length - 1
  }
  private text(value: string, style = 0): Cell {
    const s = clean(value)
    return { value: s, style, numeric: false, width: strWidth(s) }
  }
  private number(value: number, style: number, asFloat = true): Cell {
    return {
      value: asFloat ? floatText(value) : String(value),
      style,
      numeric: true,
      width: numberFormat(value, 2).length,
    }
  }
  private typed(value: unknown, kind: Kind, look: Spec = {}): Cell {
    if (value === null || value === undefined || value === '')
      return this.text('', this.style(look))
    if (value === '—') return this.text('—', this.style(look))
    if (kind === 'date' || kind === 'datetime') return this.date(String(value), kind, look)
    const isNumber = typeof value === 'number'
    const numeric = isNumber || (typeof value === 'string' && NUMERIC.test(value))
    if (kind === 'money' && numeric)
      return this.number(r3(Number(value)), this.style({ format: this.moneyFormat, ...look }))
    if (kind === 'number' && numeric) return this.number(Number(value), this.style(look))
    if (kind === 'int' && numeric)
      return this.number(Math.trunc(Number(value)), this.style(look), false)
    if (kind === 'auto' && typeof value === 'string' && autoNumber(value))
      return this.number(Number(value), this.style(look), !/^[ \t\n\r\v\f]*-?\d+\s*$/.test(value))
    return this.text(String(value), this.style(look))
  }
  /** يومٌ أو لحظة: عددُ الأيّام منذ 1899-12-30 كما يعدّها Excel */
  private date(value: string, kind: 'date' | 'datetime', look: Spec): Cell {
    if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return this.text(value, this.style(look))
    const at = parse(kind === 'date' ? value.slice(0, 10) : value)
    const format = kind === 'date' ? 'yyyy-mm-dd' : 'yyyy-mm-dd hh:mm'
    const cell = this.number((at - parse('1899-12-30')) / DAY, this.style({ format, ...look }))
    return { ...cell, width: format.length }
  }
  private write(cells: Map<number, Cell>, measure = true) {
    const { widths, xml } = this.current
    let out = `<row r="${this.at}">`
    for (const [col, cell] of [...cells].sort((a, b) => a[0] - b[0])) {
      const ref = `<c r="${column(col)}${this.at}"${cell.style ? ` s="${cell.style}"` : ''}`
      out += cell.numeric
        ? `${ref}><v>${cell.value}</v></c>`
        : `${ref} t="inlineStr"><is><t xml:space="preserve">${esc(cell.value)}</t></is></c>`
      if (measure && (widths.get(col) ?? 0) < cell.width) widths.set(col, cell.width)
    }
    xml.push(out + '</row>')
    this.at++
  }

  line(text: string, spec: Spec = {}): this {
    this.write(new Map([[1, this.text(text, this.style(spec))]]), false)
    return this
  }
  gap(): this {
    this.at++
    return this
  }
  pair(label: string, value: unknown): this {
    this.write(
      new Map([
        [1, this.text(label)],
        [2, this.typed(value, 'auto')],
      ])
    )
    return this
  }
  table(columns: { label: string; kind: Kind }[]): this {
    this.kinds = columns.map((x) => x.kind)
    const style = this.style({
      bold: true,
      color: 'FFFFFF',
      fill: '111111',
      align: this.locale === 'en' ? 'left' : 'right',
    })
    this.write(new Map(columns.map((x, i) => [i + 1, this.text(x.label, style)])))
    if (this.firstTable) this.current.freeze = this.at
    this.firstTable = false
    return this
  }
  row(values: unknown[], fill?: string | null): this {
    const look: Spec = fill ? { fill } : {}
    this.write(new Map(values.map((v, i) => [i + 1, this.typed(v, this.kinds[i] ?? 'text', look)])))
    this.rows++
    return this
  }
  endTable(): this {
    if (this.rows === 0) this.line(t(this.locale, 'لا توجد نتائج'), { italic: true })
    return this.gap()
  }

  /** سطورُ المجاميع تحت الجدول: عنوانٌ وقيمةٌ بخطٍّ عريض */
  totals(rows: [string, number, Kind?][], column1 = 1): this {
    const bold = this.style({ bold: true })
    for (const [label, value, kind] of rows)
      this.write(
        new Map([
          [column1, this.text(label, bold)],
          [column1 + 1, this.typed(value, kind ?? 'money', { bold: true })],
        ])
      )
    return this.gap()
  }

  /** أجزاءُ الملفّ بأسمائها، بترتيب كتابتها */
  parts(): [string, string][] {
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    const pkg = 'http://schemas.openxmlformats.org/package/2006'
    const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
    const n = this.sheets.length
    return [
      ...this.sheets.map((s, i): [string, string] => [
        `xl/worksheets/sheet${i + 1}.xml`,
        `${head}<worksheet xmlns="${main}" xmlns:r="${rel}">${this.sheetBody(s)}</worksheet>`,
      ]),
      [
        '[Content_Types].xml',
        `${head}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${this.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`).join('')}</Types>`,
      ],
      [
        '_rels/.rels',
        `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ],
      [
        'xl/workbook.xml',
        `${head}<workbook xmlns="${main}" xmlns:r="${rel}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${this.sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
      ],
      [
        'xl/_rels/workbook.xml.rels',
        `${head}<Relationships xmlns="${pkg}/relationships">${this.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
      ],
      ['xl/styles.xml', head + this.stylesBody(main)],
    ]
  }
  private sheetBody(s: Sheet): string {
    const rtl = this.locale === 'en' ? '' : ' rightToLeft="1"'
    const top = `A${s.freeze}`
    const pane =
      s.freeze !== null && s.freeze > 1
        ? `><pane ySplit="${s.freeze - 1}" topLeftCell="${top}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="${top}" sqref="${top}"/></sheetView>`
        : '/>'
    const cols = [...s.widths]
      .sort((a, b) => a[0] - b[0])
      .map(([i, chars]) => {
        const width = Math.min(60, Math.max(8, chars * 1.15 + 2))
        return `<col min="${i}" max="${i}" width="${round(width, 2)}" customWidth="1"/>`
      })
      .join('')
    return `<sheetViews><sheetView workbookViewId="0"${rtl}${pane}</sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${s.xml.join('')}</sheetData>`
  }
  private stylesBody(main: string): string {
    const numFmts = [...this.numFmts]
      .map(([code, id]) => `<numFmt numFmtId="${id}" formatCode="${esc(code)}"/>`)
      .join('')
    const fonts = [...this.fonts.keys()]
      .map((key) => {
        const [bold, italic, size, color] = key.split('|')
        return `<font>${bold ? '<b/>' : ''}${italic ? '<i/>' : ''}<sz val="${size || 11}"/>${color ? `<color rgb="FF${color}"/>` : ''}<name val="Calibri"/><family val="2"/></font>`
      })
      .join('')
    const fills = [...this.fills.keys()]
      .map((key) =>
        key === 'none' || key === 'gray125'
          ? `<fill><patternFill patternType="${key}"/></fill>`
          : `<fill><patternFill patternType="solid"><fgColor rgb="FF${key}"/><bgColor indexed="64"/></patternFill></fill>`
      )
      .join('')
    const xfs = this.xfs
      .map(
        (x) =>
          `<xf numFmtId="${x.numFmt}" fontId="${x.font}" fillId="${x.fill}" borderId="0" xfId="0"${x.numFmt ? ' applyNumberFormat="1"' : ''}${x.font ? ' applyFont="1"' : ''}${x.fill ? ' applyFill="1"' : ''}${x.align ? ` applyAlignment="1"><alignment horizontal="${x.align}"/></xf>` : '/>'}`
      )
      .join('')
    return `<styleSheet xmlns="${main}">${numFmts ? `<numFmts count="${this.numFmts.size}">${numFmts}</numFmts>` : ''}<fonts count="${this.fonts.size}">${fonts}</fonts><fills count="${this.fills.size}">${fills}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${xfs}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  }
  bytes(): Buffer {
    return zip(this.parts())
  }
}

/** حاوية ZIP (deflate) — أسماءٌ لاتينيّة وتاريخٌ ثابت */
export function zip(parts: [string, string][]): Buffer {
  const files: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const [name, body] of parts) {
    const raw = Buffer.from(body, 'utf8')
    const packed = deflateRawSync(raw)
    const path = Buffer.from(name, 'latin1')
    const shared = Buffer.alloc(26)
    shared.writeUInt16LE(20, 0)
    shared.writeUInt16LE(8, 4)
    shared.writeUInt16LE(0x21, 8)
    shared.writeUInt32LE(crc32(raw), 10)
    shared.writeUInt32LE(packed.length, 14)
    shared.writeUInt32LE(raw.length, 18)
    shared.writeUInt16LE(path.length, 22)
    files.push(Buffer.from('PK\u0003\u0004', 'latin1'), shared, path, packed)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    directory.push(Buffer.from('PK\u0001\u0002\u0014\u0000', 'latin1'), shared, tail, path)
    offset += 30 + path.length + packed.length
  }
  const index = Buffer.concat(directory)
  const end = Buffer.alloc(22)
  end.write('PK\u0005\u0006', 0, 'latin1')
  end.writeUInt16LE(parts.length, 8)
  end.writeUInt16LE(parts.length, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, index, end])
}
