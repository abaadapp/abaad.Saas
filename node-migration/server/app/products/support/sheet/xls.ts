/** C14 — Reader\Xls في PhpSpreadsheet بوضع «البيانات وحدها»: حاويةُ OLE2 ثمّ سجلّاتُ BIFF8 للورقة الأولى. نتيجةُ المعادلة هي المخزونة. */
import { NotPorted } from '../../../t3/sale.js'
import { errorCode, real, text, Unreadable, type Cell } from './cell.js'

const FREE = 0xfffffff0
/** OLERead: تيّارُ ‎Workbook‎ أو ‎Book‎، أو null لما ليس حاويةً أو لا مصنّف فيه */
export function workbookStream(b: Buffer): Buffer | null {
  if (b.length < 512 || b.toString('latin1', 0, 8) !== '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') return null
  const size = 1 << b.readUInt16LE(30), small = 1 << b.readUInt16LE(32)
  const sector = (n: number) => b.subarray((n + 1) * size, (n + 2) * size)
  const words = (x: Buffer) => Array.from({ length: x.length >> 2 }, (_, i) => x.readUInt32LE(i * 4))
  const table = Array.from({ length: 109 }, (_, i) => b.readUInt32LE(76 + i * 4))
  for (let next = b.readUInt32LE(68), left = b.readUInt32LE(72); left > 0 && next < FREE; left--) {
    const part = words(sector(next))
    next = part.pop()!
    table.push(...part)
  }
  const fat = table.filter((n) => n < FREE).flatMap((n) => words(sector(n)))
  const chain = (start: number, links: number[], read: (n: number) => Buffer) => {
    const out: Buffer[] = []
    for (let n = start; n < FREE && out.length <= links.length; n = links[n] ?? FREE) out.push(read(n))
    return Buffer.concat(out)
  }
  const directory = chain(b.readUInt32LE(48), fat, sector)
  const entries = Array.from({ length: directory.length >> 7 }, (_, i) => directory.subarray(i * 128, i * 128 + 128)).map((e) => ({
    name: e.toString('utf16le', 0, Math.max(0, Math.min(64, e.readUInt16LE(64)) - 2)).toUpperCase(),
    type: e[66], start: e.readUInt32LE(116), size: e.readUInt32LE(120),
  }))
  const book = entries.find((e) => e.type === 2 && (e.name === 'WORKBOOK' || e.name === 'BOOK'))
  if (!book) return null
  if (book.size >= b.readUInt32LE(56)) return chain(book.start, fat, sector).subarray(0, book.size)
  const root = entries.find((e) => e.type === 5)!
  const store = chain(root.start, fat, sector)
  const mini = words(chain(b.readUInt32LE(60), fat, sector))
  return chain(book.start, mini, (n) => store.subarray(n * small, (n + 1) * small)).subarray(0, book.size)
}

type Rec = { id: number; at: number; data: Buffer }
function* records(b: Buffer, from = 0): Generator<Rec> {
  for (let p = from; p + 4 <= b.length;) {
    const size = b.readUInt16LE(p + 2)
    yield { id: b.readUInt16LE(p), at: p, data: b.subarray(p + 4, p + 4 + size) }
    p += 4 + size
  }
}
const chars = (b: Buffer, wide: boolean) => b.toString(wide ? 'utf16le' : 'latin1')
/** نصٌّ بطوله (بايتان) ثمّ رايةُ ضغطه */
const longText = (b: Buffer) => { const n = b.readUInt16LE(0), wide = (b[2] & 1) === 1; return chars(b.subarray(3, 3 + n * (wide ? 2 : 1)), wide) }
/** جدولُ النصوص المشترك: النصُّ قد ينقطع عند ‎CONTINUE‎ وتتبدّل رايةُ ضغطه بعدها */
function sharedStrings(parts: Buffer[]): string[] {
  const out: string[] = []
  let part = 0, p = 8
  const roll = () => { while (part < parts.length && p >= parts[part].length) { p -= parts[part].length; part++ } return part < parts.length }
  for (let left = parts[0].readUInt32LE(4); left > 0 && roll(); left--) {
    const head = parts[part]
    let count = head.readUInt16LE(p)
    const flags = head[p + 2]
    p += 3
    let wide = (flags & 1) === 1
    const runs = flags & 8 ? head.readUInt16LE(p) : 0
    if (flags & 8) p += 2
    const extra = flags & 4 ? head.readUInt32LE(p) : 0
    if (flags & 4) p += 4
    let s = ''
    while (count > 0) {
      if (p >= parts[part].length) {
        if (++part >= parts.length) break
        wide = (parts[part][0] & 1) === 1
        p = 1
      }
      const unit = wide ? 2 : 1, take = Math.min(count, Math.floor((parts[part].length - p) / unit))
      s += chars(parts[part].subarray(p, p + take * unit), wide)
      p += take * unit
      count -= take
      if (take === 0 && count > 0) p = parts[part].length
    }
    p += runs * 4 + extra
    out.push(s)
  }
  return out
}
/** XlsBase::getIEEE754 — كما تحسبه PHP حرفًا بحرف (ومنه أنّ RK الصفريّ صفر) */
function rk(n: number): number {
  let v: number
  if (n & 2) v = n >> 2
  else {
    const exp = (n & 0x7ff00000) >>> 20
    v = (0x100000 | (n & 0x000ffffc)) / 2 ** (20 - (exp - 1023))
    if (n < 0) v = -v
  }
  return n & 1 ? v / 100 : v
}
/** XlsBase::extractNumber */
function double(b: Buffer): number {
  const high = b.readUInt32LE(4), low = b.readUInt32LE(0)
  const exp = ((high & 0x7ff00000) >>> 20) - 1023
  let v = (0x100000 | (high & 0x000fffff)) / 2 ** (20 - exp)
  if (low >= 0x80000000) v += 1 / 2 ** (21 - exp)
  if (low & 0x7fffffff) v += (low & 0x7fffffff) / 2 ** (52 - exp)
  return high >= 0x80000000 ? -v : v
}
const ERROR: Record<number, string> = { 0x00: '#NULL!', 0x07: '#DIV/0!', 0x0f: '#VALUE!', 0x17: '#REF!', 0x1d: '#NAME?', 0x24: '#NUM!', 0x2a: '#N/A' }

function isActive(b: Buffer, from: number): boolean {
  let depth = 0
  for (const { id, data } of records(b, from)) {
    if (id === 0x809) depth++
    else if (id === 0x0a && --depth === 0) return false
    else if (id === 0x23e && depth === 1 && (data.readUInt16LE(0) & 0x0400) !== 0) return true
  }
  return false
}
export function readXls(bytes: Buffer): { sheets: string[]; rows: Cell[][] } | null {
  const b = workbookStream(bytes)
  if (!b) return null
  const sheets: { name: string; at: number; type: number }[] = []
  let strings: string[] = [], sst: Buffer[] | null = null
  for (const r of records(b)) {
    if (sst && r.id !== 0x3c) { strings = sharedStrings(sst); sst = null }
    if (r.id === 0x809 && r.data.readUInt16LE(0) !== 0x600) throw new NotPorted('spreadsheet older than Excel 97 (BIFF5)')
    if (r.id === 0x2f) throw new Unreadable('encrypted workbook')
    if (r.id === 0x85) sheets.push({ at: r.data.readUInt32LE(0), type: r.data[5], name: chars(r.data.subarray(8, 8 + r.data[6] * (r.data[7] & 1 ? 2 : 1)), (r.data[7] & 1) === 1) })
    if (r.id === 0xfc) sst = [r.data]
    else if (r.id === 0x3c && sst) sst.push(r.data)
    if (r.id === 0x0a) break
  }
  const real0 = sheets.filter((s) => s.type === 0)
  if (!real0.length) throw new Unreadable('no worksheet')
  // النشطةُ من WINDOW2 في الورقة نفسها: آخرُ من يقول إنّه النشط، وإلّا الأولى
  const active = real0.findLast((s) => isActive(b, s.at)) ?? real0[0]
  const rows: Cell[][] = []
  let width = 1
  const put = (r: number, c: number, v: Cell) => { (rows[r] ??= [])[c] = v; width = Math.max(width, c + 1) }
  let pending: [number, number] | null = null, depth = 0
  for (const { id, data: d } of records(b, active.at)) {
    if (id === 0x809) { depth++; continue }
    if (id === 0x0a) { if (--depth === 0) break; continue }
    if (depth !== 1) continue // رسمٌ مضمَّن له BOF خاصّ
    const row = d.length >= 4 ? d.readUInt16LE(0) : 0, col = d.length >= 4 ? d.readUInt16LE(2) : 0
    switch (id) {
      case 0x27e: put(row, col, real(rk(d.readInt32LE(6)))); break
      case 0xbd: for (let i = 0; col + i <= d.readUInt16LE(d.length - 2); i++) put(row, col + i, real(rk(d.readInt32LE(6 + i * 6)))); break
      case 0x203: put(row, col, real(double(d.subarray(6, 14)))); break
      case 0xfd: put(row, col, text(strings[d.readUInt32LE(6)] ?? '')); break
      case 0x204: put(row, col, text(longText(d.subarray(6)))); break
      case 0x205: put(row, col, d[7] === 1 ? errorCode(ERROR[d[6]] ?? null) : d[6] !== 0); break
      case 0x06:
        if (d[12] !== 255 || d[13] !== 255) put(row, col, real(double(d.subarray(6, 14))))
        else if (d[6] === 0) pending = [row, col]
        else if (d[6] === 1) put(row, col, d[8] !== 0)
        else if (d[6] === 2) put(row, col, errorCode(ERROR[d[8]] ?? null))
        else put(row, col, '')
        break
      case 0x207: if (pending) { put(...pending, text(longText(d))); pending = null } break
    }
  }
  return { sheets: real0.map((s) => s.name), rows: Array.from({ length: Math.max(1, rows.length) }, (_, r) => Array.from({ length: width }, (_x, c) => rows[r]?.[c] ?? null)) }
}
