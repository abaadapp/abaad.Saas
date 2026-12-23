/**
 * C11 — App\Support\Sheet::rows: صفوفُ ملفّ CSV أو XLSX كما يعيدها PhpSpreadsheet 5.9 (‎toArray(null, true, false, false)‎ بقراءة البيانات وحدها).
 * ما لا يُنقل يُقال باسمه: XLS الثنائيّ وODS وHTML وSYLK، وصيغةٌ في CSV. وصيغةُ XLSX تُقرأ بقيمتها المحفوظة في الملفّ.
 */
import { isUtf8 } from 'node:buffer'
import { inflateRawSync } from 'node:zlib'
import { sniffMime } from '../../core/validation/mime.js'
import { NotPorted } from '../../t3/sale.js'

export type Cell = string | number | boolean | null
export class Unreadable extends Error {}

export function rows(file: Buffer): Cell[][] {
  const magic = file.subarray(0, 8).toString('latin1')
  if (magic.startsWith('PK\x03\x04')) return xlsx(file)
  if (magic === '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') throw new NotPorted('spreadsheet import: binary .xls (BIFF)')
  if (magic.startsWith('ID;P')) throw new NotPorted('spreadsheet import: SYLK')
  const head = file.toString('latin1').trim()
  if (/^<[^>]+>/.test(head) && /<\/[^>]+>$/.test(head)) throw new NotPorted('spreadsheet import: HTML/XML table')
  if (file.length === 1 || sniffMime(file) !== null || !isText(file)) throw new Unreadable('not a spreadsheet')
  return csv(file)
}

/** ما تسمّيه libmagic نصًّا: بلا محارف تحكّمٍ غير المألوفة؛ وJSON عندها نوعٌ آخر لا يُقرأ جدولًا */
function isText(file: Buffer): boolean {
  if (file.some((b) => (b < 32 && !(b >= 7 && b <= 13) && b !== 27) || b === 127)) return false
  if (!/^\s*[[{]/.test(file.toString('latin1', 0, 256))) return true
  try {
    JSON.parse(file.toString('utf8'))
    return false
  } catch {
    return true
  }
}

// ───── CSV ─────
const DELIMITERS = [',', ';', '\t', '|', ':', ' ', '~']
export function csv(file: Buffer): Cell[][] {
  const text = (isUtf8(file) ? file.toString('utf8') : new TextDecoder('windows-1256').decode(file)).replace(/^\uFEFF/, '')
  let lines = text.split(/(?<=\n)/).filter((l) => l !== '')
  let delimiter: string | null = null
  if (lines.length && lines[0].replace(/^[\r\n]+|[\r\n]+$/g, '').length === 5 && /^sep=/i.test(lines[0])) {
    delimiter = lines[0][4]
    lines = lines.slice(1)
  }
  delimiter ??= infer(lines)
  const grid: Cell[][] = []
  for (let i = 0; i < lines.length; ) {
    const [fields, next] = record(lines, i, delimiter)
    i = next
    grid.push(fields.map(typed))
  }
  return rectangle(grid)
}
/** الفاصلُ الأقلُّ تفاوتًا بين الأسطر (Csv\Delimiter::infer) */
function infer(lines: string[]): string {
  const counts: number[][] = DELIMITERS.map(() => [])
  let n = 0
  for (let i = 0; i < lines.length; ) {
    let line = ''
    // ما بين علامتي الاقتباس لا يُعدّ، ولو امتدّ أسطرًا
    do line = (line + lines[i++]).replace(/(?<!\\)"[^]*?(?<!\\)"/g, '')
    while (/(?<!\\)"/.test(line) && i < lines.length)
    if (/(?<!\\)"/.test(line) || line === '' || ++n >= 1000) break
    DELIMITERS.forEach((d, k) => counts[k].push(line.split(d).length - 1))
  }
  if (!n) return ','
  const size = counts[0].length
  let best = ','
  let min = Infinity
  DELIMITERS.forEach((d, k) => {
    const s = [...counts[k]].sort((a, b) => a - b)
    const mid = Math.floor((n - 1) / 2)
    const median = n % 2 ? s[mid] : (s[mid] + s[mid + 1]) / 2
    if (median === 0) return
    const spread = s.reduce((t, v) => t + (v - median) ** 2, 0) / size
    if (spread < min) [min, best] = [spread, d]
  })
  return best
}
/** fgetcsv: سجلٌّ قد يمتدّ أسطرًا داخل الاقتباس، و‎\‎ تحمي ما بعدها داخله */
function record(lines: string[], start: number, delimiter: string): [string[], number] {
  let i = start
  let s = lines[i++]
  const end = () => s.length - (/\r?\n$|\r$/.exec(s)?.[0].length ?? 0)
  if (end() === 0) return [[''], i]
  const out: string[] = []
  let p = 0
  for (;;) {
    let q = p
    while (q < end() && s[q] !== delimiter && /[ \t\v\f]/.test(s[q])) q++
    if (s[q] === '"' && q < end()) {
      let field = ''
      q++
      for (;;) {
        if (q >= s.length) {
          if (i >= lines.length) break
          s = lines[i++]
          q = 0
          continue
        }
        if (s[q] === '\\' && q + 1 < s.length) {
          field += s[q] + s[q + 1]
          q += 2
        } else if (s[q] === '"') {
          if (s[q + 1] === '"') {
            field += '"'
            q += 2
          } else {
            q++
            break
          }
        } else field += s[q++]
      }
      const next = s.indexOf(delimiter, q)
      const stop = next < 0 ? end() : next
      out.push(field + s.slice(q, Math.max(q, stop)))
      if (next < 0) return [out, i]
      p = next + 1
    } else {
      const next = s.indexOf(delimiter, p)
      out.push(s.slice(p, next < 0 ? end() : next))
      if (next < 0) return [out, i]
      p = next + 1
    }
  }
}
const newlines = (v: string) => v.replace(/\r\n?/g, '\n')
/** DefaultValueBinder: النصُّ الذي يُقرأ عددًا يصير عددًا، فيسقط ما قبله من «+» وما بعده من أصفار */
function typed(v: string): Cell {
  if (v === '') return null
  if (/^true$/i.test(v)) return true
  if (/^false$/i.test(v)) return false
  if (v.length > 1 && v[0] === '=') throw new NotPorted('spreadsheet import: formula in CSV')
  return bind(v)
}
export function bind(v: string): string | number {
  if (/^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][-+]?[0-2]?\d{1,3})?$/.test(v)) {
    const digits = v.replace(/^[+-]+/, '')
    if (digits.length > 1 && digits[0] === '0' && digits[1] !== '.') return v
    if (!/[eE.]/.test(v) && Math.abs(Number(v)) > 999_999_999_999_999) return v
    return Number.isFinite(Number(v)) ? Number(v) : v
  }
  return newlines(v)
}
/** ‎A1‎ إلى أبعد خليّةٍ فيها قيمة (أو أبعدِ خليّةٍ مكتوبة: `blanks`) */
function rectangle(grid: Cell[][], blanks = false): Cell[][] {
  let width = 1
  let height = 1
  grid.forEach((r, y) =>
    r.forEach((v, x) => {
      if (blanks ? v !== undefined : v !== null) [width, height] = [Math.max(width, x + 1), Math.max(height, y + 1)]
    })
  )
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => grid[y]?.[x] ?? null))
}

// ───── XLSX ─────
function unzip(file: Buffer): Map<string, () => string> {
  const out = new Map<string, () => string>()
  const at = file.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  if (at < 0) throw new Unreadable('zip')
  let p = file.readUInt32LE(at + 16)
  for (let n = file.readUInt16LE(at + 10); n > 0; n--) {
    if (file.readUInt32LE(p) !== 0x02014b50) throw new Unreadable('zip directory')
    const [method, size, nameLength, extra, comment, local] = [file.readUInt16LE(p + 10), file.readUInt32LE(p + 20), file.readUInt16LE(p + 28), file.readUInt16LE(p + 30), file.readUInt16LE(p + 32), file.readUInt32LE(p + 42)]
    const name = file.toString('utf8', p + 46, p + 46 + nameLength)
    out.set(name.replace(/^\/+/, ''), () => {
      const data = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
      const raw = file.subarray(data, data + size)
      return (method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: 256 * 1024 * 1024 })).toString('utf8')
    })
    p += 46 + nameLength + extra + comment
  }
  return out
}
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s: string) =>
  s
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => (hex ? String.fromCodePoint(Number.parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (NAMED[name] ?? m)))
    .replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
const attributes = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1], decode(m[2] ?? m[3])]))
const elements = (xml: string, name: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([^]*?)</(?:\\w+:)?${name}>)`, 'g'))].map((m) => ({ attr: attributes(m[1] ?? ''), body: m[2] ?? '' }))
/** نصُّ ‎<si>‎ أو ‎<is>‎: قطعُه متّصلةً بلا النطق الصوتيّ */
const richText = (xml: string) => elements(xml.replace(/<(?:\w+:)?rPh[\s>][^]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => decode(t.body)).join('')

function xlsx(file: Buffer): Cell[][] {
  const zip = unzip(file)
  const read = (path: string) => zip.get(path)?.() ?? null
  const target = (rels: string | null, test: (a: Record<string, string>) => boolean, base: string) => {
    const t = elements(rels ?? '', 'Relationship').find((r) => test(r.attr))?.attr.Target
    return t === undefined ? null : t.startsWith('/') ? t.slice(1) : base + t
  }
  const main = target(read('_rels/.rels'), (a) => a.Type.endsWith('/officeDocument'), '')
  const book = main && read(main)
  if (!main || !book) throw new Unreadable('not a workbook')
  const dir = main.includes('/') ? main.slice(0, main.lastIndexOf('/') + 1) : ''
  const rels = read(`${dir}_rels/${main.slice(dir.length)}.rels`)
  const shared = elements(read(target(rels, (a) => a.Type.endsWith('/sharedStrings'), dir) ?? '') ?? '', 'si').map((s) => richText(s.body))
  const sheet = elements(book, 'sheet')[0] // القارئُ بـreadDataOnly لا ينظر إلى activeTab
  const path = sheet && target(rels, (a) => a.Id === sheet.attr['r:id'], dir)
  const xml = path && read(path)
  if (!xml) throw new Unreadable('no sheet')
  const grid: Cell[][] = []
  let y = -1
  for (const row of elements(xml, 'row')) {
    y = row.attr.r ? Number(row.attr.r) - 1 : y + 1
    let x = -1
    for (const c of elements(row.body, 'c')) {
      x = c.attr.r ? [...c.attr.r.replace(/\d+$/, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : x + 1
      ;(grid[y] ??= [])[x] = cellValue(c.attr.t ?? 'n', c.body, shared)
    }
  }
  // الخليّةُ المكتوبةُ بلا قيمةٍ تمدّ الجدول
  return rectangle(Array.from(grid, (r) => [...(r ?? [])]), true)
}
/** ‎`$v == (int) $v`‎ في PHP عددٌ صحيحٌ من 64 خانة: ما فوق دقّة JS يبقى بأرقامه نصًّا */
function whole(text: string): Cell {
  const n = Number(text)
  if (!Number.isInteger(n) || Number.isSafeInteger(n) || Math.abs(n) >= 2 ** 63) return n
  return String(BigInt(/^[+-]?\d+$/.test(text.trim()) ? text.trim().replace('+', '') : n))
}
function cellValue(type: string, body: string, shared: string[]): Cell {
  if (type === 'inlineStr') return newlines(richText(body))
  const v = elements(body, 'v')[0]
  if (!v) return null
  const text = decode(v.body)
  if (type === 's') return shared[Number(text)] === undefined ? null : newlines(shared[Number(text)])
  if (type === 'b') return text === '1' || text.toLowerCase() === 'true'
  if (type === 'n') return text === '' ? null : Number.isFinite(Number(text)) ? whole(text) : text
  return newlines(text)
}
