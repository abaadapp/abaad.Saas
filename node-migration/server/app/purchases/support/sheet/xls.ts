/**
 * C11 — Reader\Xls في PhpSpreadsheet بوضع «البيانات وحدها»: حاويةُ OLE2 ثمّ سجلّاتُ الورقة النشطة، BIFF8 ‏(إكسل 97 وما بعده) وBIFF5 ‏(إكسل 5 و95).
 * أصلُه قارئُ C14 ‏(products/support/sheet/xls.ts)، وزيد عليه BIFF5. نتيجةُ الصيغة هي المحفوظةُ في الملفّ.
 */
import { DOS_PAGES } from './tables.js'
import { errorName, formulaText, NoFormula, unicode, type Links } from './xls_formula.js'
import { type Bounds, errorCode, Grid, real, string, Unreadable, type Cell } from './cell.js'

const FREE = 0xfffffff0
/** OLERead: تيّارُ ‎Workbook‎ أو ‎Book‎، أو null لما ليس حاويةً أو لا مصنّف فيه */
export function workbookStream(b: Buffer): Buffer | null {
  if (b.length < 512 || b.toString('latin1', 0, 8) !== '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') return null
  const size = 1 << b.readUInt16LE(30)
  const small = 1 << b.readUInt16LE(32)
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
    type: e[66],
    start: e.readUInt32LE(116),
    size: e.readUInt32LE(120),
  }))
  const book = entries.findLast((e) => e.name === 'WORKBOOK' || e.name === 'BOOK')
  if (!book) return null
  if (book.size >= b.readUInt32LE(56)) return chain(book.start, fat, sector).subarray(0, book.size)
  const root = entries.findLast((e) => e.name === 'ROOT ENTRY' || e.name === 'R')
  if (!root) return null
  const store = chain(root.start, fat, sector)
  const mini = words(chain(b.readUInt32LE(60), fat, sector))
  return chain(book.start, mini, (n) => store.subarray(n * small, (n + 1) * small)).subarray(0, book.size)
}

type Rec = { id: number; data: Buffer }
function* records(b: Buffer, from = 0): Generator<Rec> {
  for (let p = from; p + 4 <= b.length; ) {
    const n = b.readUInt16LE(p + 2)
    yield { id: b.readUInt16LE(p), data: b.subarray(p + 4, p + 4 + n) }
    p += 4 + n
  }
}
const chars = (b: Buffer, wide: boolean) => b.toString(wide ? 'utf16le' : 'latin1')
/** جدولُ النصوص المشترك: النصُّ قد ينقطع عند ‎CONTINUE‎ وتتبدّل رايةُ ضغطه بعدها */
function sharedStrings(parts: Buffer[]): string[] {
  const out: string[] = []
  let part = 0
  let p = 8
  const roll = () => {
    while (part < parts.length && p >= parts[part].length) {
      p -= parts[part].length
      part++
    }
    return part < parts.length
  }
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
      const unit = wide ? 2 : 1
      const take = Math.min(count, Math.floor((parts[part].length - p) / unit))
      s += chars(parts[part].subarray(p, p + take * unit), wide)
      p += take * unit
      count -= take
      if (count > 0 && p < parts[part].length) throw new Unreadable('half a character')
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
  const high = b.readUInt32LE(4)
  const low = b.readUInt32LE(0)
  const exp = ((high & 0x7ff00000) >>> 20) - 1023
  let v = (0x100000 | (high & 0x000fffff)) / 2 ** (20 - exp)
  if (low >= 0x80000000) v += 1 / 2 ** (21 - exp)
  v += (low & 0x7fffffff) / 2 ** (52 - exp)
  return high >= 0x80000000 ? -v : v
}
/** CodePage::numberToName ثمّ StringHelper::decodeCodepage */
function decoder(page: number): (b: Buffer) => string {
  const dos = DOS_PAGES[page]
  if (dos) return (b) => [...b].map((c) => (c < 128 ? String.fromCharCode(c) : dos[c - 128])).join('')
  if (page === 367) return (b) => b.toString('latin1')
  if (page === 1200)
    return (b) => {
      if (b.length % 2) throw new Unreadable('half a character')
      return b.toString('utf16le')
    }
  const name = page === 10000 ? 'macintosh' : page === 932 ? 'shift_jis' : page === 936 ? 'gbk' : page === 950 ? 'big5' : page === 65001 ? 'utf-8' : `windows-${page}`
  try {
    const d = new TextDecoder(name)
    return (b) => d.decode(b)
  } catch {
    throw new Unreadable(`codepage ${page}`)
  }
}
function isActive(b: Buffer, from: number): boolean {
  let depth = 0
  for (const { id, data } of records(b, from)) {
    if (id === 0x809) depth++
    else if (id === 0x0a && --depth === 0) return false
    else if (id === 0x23e && depth === 1 && (data.readUInt16LE(0) & 0x0400) !== 0) return true
  }
  return false
}
export function readXls(b: Buffer, bounds: Bounds): Cell[][] {
  const sheets: { at: number; type: number }[] = []
  const links: Links = { names: [], external: [], books: [], refs: [], sheets: [] }
  let strings: string[] = []
  let sst: Buffer[] | null = null
  let old = false
  let decode = decoder(1252)
  for (const r of records(b)) {
    if (sst && r.id !== 0x3c) {
      strings = sharedStrings(sst)
      sst = null
    }
    if (r.id === 0x809) {
      const version = r.data.readUInt16LE(0)
      if (version !== 0x600 && version !== 0x500) throw new Unreadable('BIFF version')
      old = version === 0x500
    }
    if (r.id === 0x2f) throw new Unreadable('encrypted workbook')
    if (r.id === 0x42) decode = decoder(r.data.readUInt16LE(0))
    if (r.id === 0x85) {
      sheets.push({ at: r.data.readUInt32LE(0), type: r.data[5] })
      links.sheets.push(old ? '' : unicode(r.data.subarray(7), r.data.readUInt8(6)).value)
    }
    if (!old) linkOf(r, links)
    if (r.id === 0xfc) sst = [r.data]
    else if (r.id === 0x3c && sst) sst.push(r.data)
    if (r.id === 0x0a) break
  }
  const tables = sheets.filter((s) => s.type === 0)
  if (!tables.length) throw new Unreadable('no worksheet')
  // النشطةُ من WINDOW2 في الورقة نفسها: آخرُ من يقول إنّه النشط، وإلّا الأولى
  const active = tables.findLast((s) => isActive(b, s.at)) ?? tables[0]
  /** نصٌّ طولُه في خانتين: يونيكود في BIFF8 وبترميز الملفّ في BIFF5 */
  const long = (d: Buffer) => {
    const n = d.readUInt16LE(0)
    if (old) return decode(d.subarray(2, 2 + n))
    const wide = (d[2] & 1) === 1
    return chars(d.subarray(3, 3 + n * (wide ? 2 : 1)), wide)
  }
  // كلُّ الأوراق تُقرأ وتُعدّ في الحدود، والنشطةُ وحدها تُعاد
  const grids = tables.map((s) => xlsTable(s.at))
  return Grid.chosen(grids, grids[tables.indexOf(active)])

  function xlsTable(from: number): Grid {
  const grid = new Grid(bounds)
  /** صيغةٌ تنتظر نصَّ نتيجتها في السجلّ التالي */
  let pending: ((saved: string) => void) | null = null
  /** صيغٌ مشتركة: رموزُها عند خليّةِ أوّلها، ونصوصُها تُكتب بعد الورقة */
  const shared = new Map<string, Buffer>()
  const parts: { row: number; column: number; base: string; saved: Cell }[] = []
  let base = ''
  let depth = 0
  for (const { id, data: d } of records(b, from)) {
    if (id === 0x809) {
      depth++
      continue
    }
    if (id === 0x0a) {
      if (--depth === 0) break
      continue
    }
    if (depth !== 1) continue // رسمٌ مضمَّن له BOF خاصّ
    const row = d.length >= 4 ? d.readUInt16LE(0) : 0
    const col = d.length >= 4 ? d.readUInt16LE(2) : 0
    const put = (value: Cell, column = col) => {
      if (grid.allow(row, column)) grid.set(row, column, value)
    }
    switch (id) {
      case 0x27e:
        put(real(rk(d.readInt32LE(6))))
        break
      case 0xbd:
        for (let i = 0; col + i <= d.readUInt16LE(d.length - 2); i++) put(real(rk(d.readInt32LE(6 + i * 6))), col + i)
        break
      case 0x203:
        put(real(double(d.subarray(6, 14))))
        break
      case 0xfd:
        put(string(strings[d.readUInt32LE(6)] ?? ''))
        break
      case 0x204:
        put(string(long(d.subarray(6))))
        break
      case 0x205:
        put(d[7] === 1 ? errorCode(errorName(d[6])) : d[6] !== 0)
        break
      case 0x201:
        grid.allow(row, col) // الفارغةُ تُعدّ ولا تُكتب
        break
      case 0x06: {
        const structure = d.subarray(20)
        const sharing = (d.readUInt16LE(14) & 8) !== 0 && structure[2] === 0x01
        if (sharing) base = `${structure.readUInt16LE(3)},${structure.readUInt16LE(5)}`
        if (!grid.allow(row, col)) break
        const at = base
        const write = (saved: Cell) => {
          if (old) grid.set(row, col, saved)
          else if (sharing) parts.push({ row, column: col, base: at, saved })
          else {
            // الصيغةُ تُقرأ ولو حُفظت نتيجتُها: ما لا يُفكّ منها يترك النتيجةَ وحدها، وما ينكسر يردّ الملفّ
            const literal = text(structure)
            if (literal === null) grid.set(row, col, saved)
            else grid.formula(row, col, literal, saved)
          }
        }
        if (d[12] !== 255 || d[13] !== 255) write(real(double(d.subarray(6, 14))))
        else if (d[6] === 0) pending = write
        else if (d[6] === 1) write(d[8] !== 0)
        else if (d[6] === 2) write(errorCode(errorName(d[8])))
        else write(null)
        break
      }
      case 0x4bc:
        shared.set(base, d.subarray(8))
        break
      case 0x207:
        pending?.(string(long(d)))
        pending = null
        break
    }
  }
  for (const p of parts)
    if (grid.allow(p.row, p.column)) grid.formula(p.row, p.column, text(shared.get(p.base) ?? Buffer.alloc(0), p) ?? unknown(), p.saved)
  return grid
  }
  function text(structure: Buffer, at?: { row: number; column: number }): string | null {
    try {
      return `=${formulaText(structure, links, double, at)}`
    } catch (e) {
      if (e instanceof NoFormula) return null
      throw e
    }
  }
  function unknown(): never {
    throw new Unreadable('shared formula')
  }
}
/** سجلّاتُ الروابط في مطلع المصنّف: الأسماءُ، والمصنّفاتُ المشارُ إليها، ومراجعُ الأوراق */
function linkOf({ id, data: d }: Rec, links: Links): void {
  if (id === 0x18) links.names.push(unicode(d.subarray(14), d.readUInt8(3)).value)
  else if (id === 0x23) links.external.push(unicode(d.subarray(7), d.readUInt8(6)).value)
  else if (id === 0x1ae) links.books.push(d.length <= 4 && d[2] === 0x01 && d[3] === 0x04 ? 'internal' : 'other')
  else if (id === 0x17) for (let i = 0; i < d.readUInt16LE(0); i++) links.refs.push([d.readUInt16LE(2 + 6 * i), d.readUInt16LE(4 + 6 * i), d.readUInt16LE(6 + 6 * i)])
}
