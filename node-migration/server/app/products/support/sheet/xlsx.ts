/**
 * C14 — Reader\Xlsx في PhpSpreadsheet بوضع «البيانات وحدها»: الورقةُ الأولى بقيمها، وأسماءُ الأوراق.
 * نتيجةُ المعادلة هي المخزونةُ في الملفّ (Laravel يعيد حسابها)؛ ومعادلةٌ بلا نتيجةٍ مخزونة غيرُ منقولة.
 */
import { inflateRawSync } from 'node:zlib'
import { posix } from 'node:path'
import { NotPorted } from '../../../t3/sale.js'
import { bindText, errorCode, isNumericText, text, toNumber, Unreadable, type Cell } from './cell.js'

// ───── الأرشيف ─────
export function unzip(b: Buffer): Map<string, () => Buffer> {
  let end = b.length - 22
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Unreadable('not a zip archive')
  const files = new Map<string, () => Buffer>()
  let at = b.readUInt32LE(end + 16)
  for (let i = 0, n = b.readUInt16LE(end + 10); i < n; i++) {
    if (at + 46 > b.length || b.readUInt32LE(at) !== 0x02014b50) throw new Unreadable('broken zip directory')
    const method = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), full = b.readUInt32LE(at + 24)
    const nameLength = b.readUInt16LE(at + 28), offset = b.readUInt32LE(at + 42)
    const name = b.toString('utf8', at + 46, at + 46 + nameLength).replace(/\\/g, '/')
    files.set(name.toLowerCase(), () => {
      if (full > 200 * 1024 * 1024) throw new Unreadable('oversized zip entry')
      const from = offset + 30 + b.readUInt16LE(offset + 26) + b.readUInt16LE(offset + 28)
      const raw = b.subarray(from, from + size)
      return method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: 200 * 1024 * 1024 })
    })
    at += 46 + nameLength + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32)
  }
  return files
}

// ───── XML: ما يلزم منه — الاسمُ بلا بادئة نطاقه ─────
export type Node = { name: string; attrs: Record<string, string>; children: Node[]; text: string }
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const entity = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (all, k: string) =>
    k[0] === '#' ? String.fromCodePoint(k[1] === 'x' ? Number.parseInt(k.slice(2), 16) : Number(k.slice(1))) : (ENTITIES[k] ?? all))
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

function open(bytes: Buffer): Book | null {
  const files = unzip(bytes)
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
function value(c: Node, strings: string[]): Cell {
  const type = c.attrs.t ?? '', v = child(c, 'v')?.text ?? null, f = child(c, 'f')
  if (f && (f.text !== '' || f.attrs.t?.toLowerCase() === 'shared')) {
    if (v === null || v === '') throw new NotPorted('spreadsheet formula without a stored result')
    return type === 'b' ? v === '1' : type === 'e' ? errorCode(v) : type === 'str' ? text(v) : isNumericText(v) ? toNumber(v) : text(v)
  }
  switch (type) {
    case 's': return v === null || v === '' ? '' : text(strings[Number.parseInt(v, 10)] ?? '')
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
/** أبعدُ عمودٍ وُصف بعرضٍ أو إخفاءٍ أو طيّ — يدخل في عرض الجدول ولو فرغت خاناته */
function describedColumns(sheet: Node | undefined): number {
  const on = (s?: string) => s !== undefined && ['1', 'true', 'on'].includes(s.toLowerCase())
  return children(child(sheet, 'cols'), 'col').reduce((n, { attrs: a }) =>
    a.width !== undefined || on(a.hidden) || on(a.collapsed) || Number.parseInt(a.outlineLevel ?? '0', 10) > 0 ? Math.max(n, Number.parseInt(a.max, 10)) : n, 1)
}
export function readXlsx(bytes: Buffer): { sheets: string[]; rows: Cell[][] } | null {
  const book = open(bytes)
  if (!book) return null
  if (!book.sheets.length) throw new Unreadable('no worksheet')
  // وضعُ البيانات وحدها لا يقرأ الورقةَ النشطة: الأولى دائمًا
  const sheet = child(book.read(book.sheets[0].path), 'worksheet')
  const rows: Cell[][] = []
  let width = describedColumns(sheet)
  for (const [i, row] of children(child(sheet, 'sheetData'), 'row').entries())
    for (const [j, c] of children(row, 'c').entries()) {
      const at = c.attrs.r ? /^\$?([A-Z]{1,3})\$?(\d{1,7})$/i.exec(c.attrs.r) : ['', '', String(i + 1)]
      if (!at) throw new Unreadable('Invalid cell coordinate')
      const col = at[1] ? columnIndex(at[1].toUpperCase()) : j + 1
      // الخانةُ الفارغة خانةٌ: تمدّ عرضَ الجدول وطولَه
      ;(rows[Number(at[2]) - 1] ??= [])[col - 1] = value(c, book.strings)
      width = Math.max(width, col)
    }
  return { sheets: book.sheets.map((s) => s.name), rows: Array.from({ length: Math.max(1, rows.length) }, (_, r) => Array.from({ length: width }, (_x, c) => rows[r]?.[c] ?? null)) }
}
