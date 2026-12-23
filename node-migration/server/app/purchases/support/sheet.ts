/**
 * C11 — App\Support\Sheet::rows: صفوفُ الورقة النشطة من ملفٍّ مرفوع كما يعيدها PhpSpreadsheet 5.9 ‏(‎toArray(null, true, false, false)‎ بقراءة البيانات وحدها).
 * القارئُ يُعرف من محتوى الملفّ لا من امتداده، بترتيب IOFactory: Xlsx، Xls، Xml ‏2003، Ods، Slk، Gnumeric، Html، ثمّ Csv.
 */
import { isUtf8 } from 'node:buffer'
import { gunzipSync, inflateRawSync } from 'node:zlib'
import { sniffMime } from '../../core/validation/mime.js'
import { bind, Formula, Grid, string as newlines, typed as bound, Uncalculated, Unreadable, whole, type Cell } from './sheet/cell.js'
import { HTML_ENTITIES } from './sheet/tables.js'
import { isHtml, isSylk, readHtml, readSylk } from './sheet/text.js'
import { readXls, workbookStream } from './sheet/xls.js'
import { isGnumeric, isOds, isXml2003, readGnumeric, readOds, readXml2003, scan } from './sheet/xml.js'

export { bind, Uncalculated, Unreadable, type Cell }

const LIMIT = 256 * 1024 * 1024
export function rows(file: Buffer): Cell[][] {
  try {
    return read(file)
  } catch (e) {
    // أرشيفٌ أو سجلٌّ مبتور: خطأُ قراءةٍ في القارئ نفسه
    if (e instanceof RangeError || (e as NodeJS.ErrnoException).code?.startsWith('Z_')) throw new Unreadable('truncated file')
    throw e
  }
}
function read(file: Buffer): Cell[][] {
  if (file.toString('latin1', 0, 4) === 'PK\x03\x04') {
    const zip = unzip(file)
    if (isOds(zip)) return readOds(zip)
    return xlsx(zip)
  }
  const book = workbookStream(file)
  if (book) return readXls(book)
  // قارئا XML 2003 وGnumeric يفحصان كلَّ ملفٍّ قبل غيرهما، فيُرفض ما فيه «<!DOCTYPE» ولو كان صفحةَ HTML
  const text = scan(file)
  if (isXml2003(text)) return readXml2003(text, unentity)
  if (isSylk(file)) return readSylk(file)
  const plain = file[0] === 0x1f && file[1] === 0x8b ? gunzipSync(file, { maxOutputLength: LIMIT }) : file
  if (isGnumeric(plain.toString('latin1'))) return readGnumeric(plain === file ? text : scan(plain))
  if (isHtml(file)) return readHtml(scan(file, '<!ENTITY'))
  // ما بدأ بعلامة UTF-16 نصٌّ عند libmagic، ويُقرأ بعدها بايتًا بايتًا
  const wide = /^(fffe|feff)/.test(file.toString('hex', 0, 2))
  if (file.length === 1 || (!wide && (sniffMime(file) !== null || !isText(file)))) throw new Unreadable('not a spreadsheet')
  return csv(file)
}
/** Reader\Xml::unentity — كياناتُ HTML إلى محارفها، عدا الخمسة التي يعرفها XML */
const unentity = (s: string) =>
  s.trim().replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, k: string) => (['amp', 'lt', 'gt', 'quot', 'apos'].includes(k) || k[0] === '#' ? m : (HTML_ENTITIES[k] ?? m)))

/** ما تسمّيه libmagic نصًّا: بلا محارف تحكّمٍ غير المألوفة؛ وJSON عندها نوعٌ آخر لا يُقرأ جدولًا */
function isText(file: Buffer): boolean {
  if (file.some((b) => (b < 32 && !(b >= 7 && b <= 13) && b !== 27) || b === 127)) return false
  if (/^(\xef\xbb\xbf)?[^]?\\"/.test(file.toString('latin1', 0, 6))) return false // ‎\"‎ في أوّله: text/troff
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
function csv(file: Buffer): Cell[][] {
  const text = (isUtf8(file) ? file.toString('utf8') : new TextDecoder('windows-1256').decode(file)).replace(/^\uFEFF/, '')
  let lines = text.split(/(?<=\n)/).filter((l) => l !== '')
  let delimiter: string | null = null
  if (lines.length && lines[0].replace(/^[\r\n]+|[\r\n]+$/g, '').length === 5 && /^sep=/i.test(lines[0])) {
    delimiter = lines[0][4]
    lines = lines.slice(1)
  }
  delimiter ??= infer(lines)
  const grid = new Grid()
  for (let i = 0, row = 0; i < lines.length; row++) {
    const [fields, next] = record(lines, i, delimiter)
    i = next
    fields.forEach((f, column) => {
      const value = typed(f)
      if (value !== null) grid.set(row, column, value)
    })
  }
  return grid.toArray()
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
/** ‎Csv::convertBoolean‎ ثمّ الرابط: «TRUE» قيمةٌ منطقيّة، والفارغُ لا يُكتب */
function typed(v: string): Cell | Formula {
  if (v === '') return null
  if (/^true$/i.test(v)) return true
  if (/^false$/i.test(v)) return false
  return bound(v)
}

// ───── XLSX ─────
function unzip(file: Buffer): Map<string, () => Buffer> {
  const out = new Map<string, () => Buffer>()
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
      return method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: LIMIT })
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

function xlsx(zip: Map<string, () => Buffer>): Cell[][] {
  const read = (path: string) => zip.get(path)?.().toString('utf8') ?? null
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
  const grid = new Grid()
  for (const [line, row] of elements(xml, 'row').entries()) {
    for (const [n, c] of elements(row.body, 'c').entries()) {
// موضعُ الخليّة من عنوانها؛ وبلا عنوانٍ من ترتيبها وترتيب صفّها، ولو قال الصفُّ غيره
      const at = /^([A-Z]+)(\d+)$/.exec(c.attr.r ?? '')
      const y = at ? Number(at[2]) - 1 : line
      const x = at ? [...at[1]].reduce((k, l) => k * 26 + l.charCodeAt(0) - 64, 0) - 1 : n
      const formula = elements(c.body, 'f')[0]
      const value = cellValue(c.attr.t ?? 'n', c.body, shared)
      // الخليّةُ المكتوبةُ بلا قيمةٍ تمدّ الجدول. والصيغةُ نتيجتُها المحفوظة، وما حُفظ بلا نتيجةٍ يُحسب
      grid.set(y, x, formula && value === null && formula.body !== '' ? new Formula(`=${decode(formula.body)}`) : value)
    }
  }
  return grid.toArray()
}
function cellValue(type: string, body: string, shared: string[]): Cell {
  if (type === 'inlineStr') return newlines(richText(body))
  const v = elements(body, 'v')[0]
  if (!v) return null
  const text = decode(v.body)
  if (type === 's') {
    if (shared[Number(text)] === undefined) throw new Unreadable('shared string')
    return newlines(shared[Number(text)])
  }
  if (type === 'b') return text === '1' || text.toLowerCase() === 'true'
  if (type === 'n') return text === '' ? null : Number.isFinite(Number(text)) ? whole(text) : text
  return newlines(text)
}
