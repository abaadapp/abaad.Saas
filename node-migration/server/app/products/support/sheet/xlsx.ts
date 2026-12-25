/**
 * C14 — Reader\Xlsx في PhpSpreadsheet بوضع «البيانات وحدها»، ثمّ ‎Sheet::bound‎ و‎Sheet::neutralise‎: كلُّ الأوراق تُقرأ وتُعدّ في الحدود، وتعود الأولى —
 * أو آخرُ ورقةٍ فيها صيغة، لأنّ استبدالَ صيغها ينشّطها. ولا تُحسب صيغة: نتيجتُها المخزونة، وإلّا فنصُّها.
 */
import { inflateRawSync } from 'node:zlib'
import { posix } from 'node:path'
import { Bounds, LIMITS, TooLarge, Unreadable } from '../../../purchases/support/sheet/cell.js'
import { shift } from '../../../purchases/support/sheet/shift.js'
import { bindText, errorCode, isNumericText, text, toNumber, type Cell } from './cell.js'

const MAX_UNZIPPED = 200 * 1024 * 1024
// ───── الأرشيف ─────
export function unzip(b: Buffer): Map<string, () => Buffer> {
  let end = b.length - 22
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Unreadable('not a zip archive')
  const files = new Map<string, () => Buffer>()
  let at = b.readUInt32LE(end + 16), total = 0
  for (let i = 0, n = b.readUInt16LE(end + 10); i < n; i++) {
    if (at + 46 > b.length || b.readUInt32LE(at) !== 0x02014b50) throw new Unreadable('broken zip directory')
    const method = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), full = b.readUInt32LE(at + 24)
    total += full
    const nameLength = b.readUInt16LE(at + 28), offset = b.readUInt32LE(at + 42)
    const name = b.toString('utf8', at + 46, at + 46 + nameLength).replace(/\\/g, '/')
    files.set(name.toLowerCase(), () => {
      const from = offset + 30 + b.readUInt16LE(offset + 26) + b.readUInt16LE(offset + 28)
      const raw = b.subarray(from, from + size)
      return method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: MAX_UNZIPPED })
    })
    at += 46 + nameLength + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32)
  }
  if (total > MAX_UNZIPPED) throw new TooLarge('الملفّ أكبر من الحدّ المسموح للاستيراد.')
  return files
}

// ───── XML: ما يلزم منه — الاسمُ بلا بادئة نطاقه ─────
export type Node = { name: string; attrs: Record<string, string>; children: Node[]; text: string }
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const entity = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (all: string, k: string) =>
    k[0] === '#' ? String.fromCodePoint(k[1] === 'x' ? Number.parseInt(k.slice(2), 16) : Number(k.slice(1))) : (ENTITIES[k] ?? unknown(all)))
const unknown = (entity: string): never => { throw new Unreadable(`entity ${entity}`) }
const local = (name: string) => name.slice(name.indexOf(':') + 1)
export function parseXml(source: string): Node {
  const root: Node = { name: '', attrs: {}, children: [], text: '' }
  const stack = [root]
  const token = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g
  let last = 0
  for (const m of source.matchAll(token)) {
    if (m.index !== last) throw new Unreadable('malformed XML')
    last = m.index + m[0].length
    const top = stack[stack.length - 1]
    if (m[1] !== undefined) top.text += m[1]
    else if (m[2] !== undefined) {
      if (stack.length < 2 || stack.pop()!.name !== local(m[2])) throw new Unreadable('malformed XML')
    } else if (m[3] !== undefined) {
      const attrs: Record<string, string> = {}
      for (const a of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = entity(a[2] ?? a[3])
      const node: Node = { name: local(m[3]), attrs, children: [], text: '' }
      top.children.push(node)
      if (!m[5]) stack.push(node)
    } else if (m[6] !== undefined) top.text += entity(m[6].replace(/\r\n?/g, '\n'))
  }
  if (last !== source.length || stack.length !== 1) throw new Unreadable('malformed XML')
  return root
}
const child = (n: Node | undefined, name: string) => n?.children.find((c) => c.name === name)
const children = (n: Node | undefined, name: string) => n?.children.filter((c) => c.name === name) ?? []

// ───── المصنّف ─────
/** StringHelper::controlCharacterOOXML2PHP — ‎_xHHHH_‎ */
const unescape = (s: string) =>
  s.replace(/_x([0-9A-F]{4})_(?:_x(D[C-F][0-9A-F]{2})_)?/g, (_, a: string, b?: string) =>
    String.fromCharCode(Number.parseInt(a, 16), ...(b ? [Number.parseInt(b, 16)] : [])))
/** ‎<si>‎ أو ‎<is>‎: نصٌّ واحد أو مقاطعُ منسَّقة تُضمّ */
const rich = (n: Node | undefined): string => {
  const t = child(n, 't')
  return t ? unescape(t.text) : children(n, 'r').map((r) => unescape(child(r, 't')?.text ?? '')).join('')
}
const columnIndex = (letters: string) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0)
type Book = { sheets: { name: string; path: string }[]; strings: string[]; read: (path: string) => Node }

function open(files: Map<string, () => Buffer>): Book | null {
  const read = (path: string): Node => {
    const file = files.get(posix.normalize(path).replace(/^\//, '').toLowerCase())
    return file ? parseXml(file().toString('utf8').replace(/^\uFEFF/, '')) : parseXml('')
  }
  const relations = (path: string) => children(child(read(path), 'Relationships'), 'Relationship').map((r) => r.attrs)
  const main = relations('_rels/.rels').find((r) => /\/officeDocument$/.test(r.Type) && /workbook.*\.xml/.test(posix.basename(r.Target)))
  if (!main) return null
  const target = main.Target.replace(/^\//, ''), dir = posix.dirname(target)
  const parts = relations(`${dir}/_rels/${posix.basename(target)}.rels`)
  const at = (t: string) => (t.startsWith('/') ? t.slice(1) : `${dir}/${t}`)
  const strings = parts.find((r) => /\/sharedStrings$/.test(r.Type))
  const byId = new Map(parts.filter((r) => /\/worksheet$/.test(r.Type)).map((r) => [r.Id, at(r.Target)]))
  const listed = children(child(child(read(target), 'workbook'), 'sheets'), 'sheet')
  return {
    read,
    strings: strings ? children(child(read(at(strings.Target)), 'sst'), 'si').map(rich) : [],
    sheets: listed.flatMap((s) => {
      const key = Object.keys(s.attrs).find((k) => k !== 'id' && local(k) === 'id')
      const path = byId.get(s.attrs[key ?? 'id'])
      return path === undefined ? [] : [{ name: s.attrs.name ?? '', path }]
    }),
  }
}
/** Date::convertIsoDate */
function isoDate(s: string): number {
  const m = /^\s*(\d{4,5})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?Z?)?\s*$/.exec(s)
  if (!m) throw new Unreadable('invalid ISO date')
  const days = (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000
  return days + (+(m[4] ?? 0) * 3600 + +(m[5] ?? 0) * 60 + +(m[6] ?? 0)) / 86400
}
const missing = (what: string): never => { throw new Unreadable(`missing ${what}`) }
function value(c: Node, strings: string[]): Cell {
  const type = c.attrs.t ?? '', v = child(c, 'v')?.text ?? null
  switch (type) {
    case 's': return v === null || v === '' ? '' : text(strings[Number.parseInt(v, 10)] ?? missing('shared string'))
    case 'b': return v === null ? null : v !== '0' && v !== ''
    case 'str': return text(v ?? '')
    case 'inlineStr': return text(rich(child(c, 'is')))
    case 'e': return errorCode(v)
    case 'd': return isoDate(v ?? '')
    default:
      if (v === null || (v === '' && type !== '')) return null
      if (isNumericText(v)) return toNumber(v)
      if (type !== '') throw new Unreadable('Invalid numeric value for datatype Numeric')
      return bindText(v)
  }
}
/** نتيجةُ صيغةٍ محفوظة في ‎<v>‎، وقد تكون فارغة */
function saved(c: Node): Cell {
  const type = c.attrs.t ?? '', v = child(c, 'v')?.text ?? ''
  if (type === 'b') return v !== '' && v !== '0'
  if (type === 'e') return v === '#VALUE!' && c.attrs.vm !== undefined ? '#SPILL!' : v
  return type === 'str' || type === 'inlineStr' || !isNumericText(v) ? text(v) : toNumber(v)
}
/** BaseParserClass::boolean: أيُّ عددٍ غير «0»، وإلّا ‎true‎ أو ‎TRUE‎ وحدهما */
const on = (s?: string) => s !== undefined && (isNumericText(s) ? s !== '0' : s === 'true' || s === 'TRUE')
/**
 * ما وُصف من الأعمدة (‎ColumnAndRowAttributes‎ بالمرشّح ‎SheetFilter‎): أبعدُ عمودٍ له عرضٌ أو إخفاءٌ أو طيٌّ يدخل في عرض الجدول ولو فرغت خاناته. ويُسأل المرشّحُ
 * عن كلّ عمودٍ في كلّ صفّ، فما وُصف بعد العمود 100 يُعدّ خلايا زائدة، ويردّ Laravel ملفًّا صغيرًا به.
 */
function describe(sheet: Node | undefined, bounds: Bounds): number {
  const cols = children(child(sheet, 'cols'), 'col'), columns = new Set<number>(), rows = new Set<number>()
  let row = 0, width = 1
  for (const { attrs } of children(child(sheet, 'sheetData'), 'row')) rows.add((row = attrs.r === undefined ? row + 1 : Number.parseInt(attrs.r, 10)))
  const span = (a: Record<string, string>) => [Number.parseInt(a.min, 10), Number.parseInt(a.max, 10)]
  if (cols.some(({ attrs }) => Math.max(...span(attrs)) > 16_384)) throw new Unreadable('column out of range') // ولو لا صفَّ فيه، وقبل الحدود
  if (!cols.length || !rows.size) return 1
  for (const { attrs: a } of cols) {
    const [from, max] = span(a), to = max === 16384 ? from : max // إلى آخر الأعمدة: يقف المقطعُ عند أوّله
    for (let i = from; i <= to; i++) columns.add(i)
    if (a.width !== undefined || on(a.hidden) || on(a.collapsed) || Number.parseInt(a.outlineLevel ?? '0', 10) > 0) width = Math.max(width, to)
  }
  const far = [...columns].filter((i) => i > LIMITS.columns)
  const ask = (r: number, list: Iterable<number>) => { for (const c of list) if (!bounds.allow(r - 1, c - 1)) return false; return true }
  const [first] = rows
  if (!ask(first, first > LIMITS.rows ? columns : far)) return width
  for (const r of rows) if (!ask(r, r > LIMITS.rows ? columns : far)) break
  return width
}
type Table = { rows: Cell[][]; width: number; formulas: Set<string> }
function table(sheet: Node | undefined, strings: string[], bounds: Bounds): Table {
  const t: Table = { rows: [], width: 1, formulas: new Set() }, masters = new Map<string, { row: number; col: number; formula: string }>()
  for (const [i, line] of children(child(sheet, 'sheetData'), 'row').entries())
    for (const [j, c] of children(line, 'c').entries()) {
      const at = c.attrs.r ? /^([A-Z]{1,3})\$?(\d{1,7})$/i.exec(c.attrs.r) : ['', '', String(i + 1)]
      if (!at) throw new Unreadable('Invalid cell coordinate')
      const row = Number(at[2]), col = at[1] ? columnIndex(at[1].toUpperCase()) : j + 1
      const f = c.attrs.t === 's' ? undefined : child(c, 'f'), sharing = f?.attrs.t?.toLowerCase() === 'shared'
      let formula = f && (f.text !== '' || sharing) ? `=${f.text.replace(/_xlfn\.|_xlws\./g, '')}` : null
      const allowed = bounds.allow(row - 1, col - 1)
      if (sharing && formula !== null) {
        const master = masters.get(f!.attrs.si ?? '')
        if (!master) masters.set(f!.attrs.si ?? '', { row, col, formula })
        else if (allowed) formula = shift(master.formula, row - master.row, col - master.col)
      }
      if (!allowed) continue
      if (row > 1_048_576 || col > 16_384) throw new Unreadable('cell out of range')
      let v = formula === null ? value(c, strings) : saved(c)
      if (formula !== null && (v === null || v === '')) {
        if (row === 0) throw new Unreadable('Row and Column Ids must be positive integer values')
        v = text(formula)
      }
      // الخانةُ الفارغة خانةٌ: تمدّ عرضَ الجدول وطولَه. والحدودُ ترى نصَّ الصيغة
      // ‎A0‎ يُقبل عنوانًا ولا مكانَ له في الجدول؛ و‎B01‎ خليّةٌ غيرُ ‎B1‎: تمدّ الجدولَ ولا تُقرأ قيمتُها
      if (row > 0) {
        const line = (t.rows[row - 1] ??= [])
        line[col - 1] = at[2][0] === '0' ? (line[col - 1] ?? null) : v
        t.width = Math.max(t.width, col)
      }
      t.formulas[formula === null ? 'delete' : 'add'](`${at[2]},${col}`)
      bounds.seen(row - 1, col - 1, formula ?? (typeof v === 'object' && v ? 1 : typeof v === 'bigint' ? 1 : (v as string | number | boolean | null)))
    }
  t.width = Math.max(t.width, describe(sheet, bounds))
  return t
}
/** null: أرشيفٌ ليس مصنّفَ ‎xlsx‎ */
export function readXlsx(bytes: Buffer): { sheets: string[]; rows: Cell[][] } | null {
  const book = open(unzip(bytes))
  if (!book) return null
  if (!book.sheets.length) throw new Unreadable('no worksheet')
  const bounds = new Bounds(), tables = book.sheets.map((s) => table(child(book.read(s.path), 'worksheet') ?? missing('worksheet part'), book.strings, bounds))
  if (bounds.broken) throw new TooLarge('الملفّ أكبر من الحدّ المسموح: :rows صفٍّ و:cols عمودًا.')
  const { rows, width } = tables.findLast((t) => t.formulas.size > 0) ?? tables[0], height = Math.max(1, rows.length)
  if (width * height > 8_000_000) throw new Unreadable('too many cells')
  return { sheets: book.sheets.map((s) => s.name), rows: Array.from({ length: height }, (_, r) => Array.from({ length: width }, (_x, c) => rows[r]?.[c] ?? null)) }
}
