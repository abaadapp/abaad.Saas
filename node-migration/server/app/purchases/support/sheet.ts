/**
 * C11 — App\Support\Sheet::rows: صفوفُ الورقة النشطة من ملفٍّ مرفوع كما يعيدها PhpSpreadsheet 5.9 ‏(‎toArray(null, true, false, false)‎ بقراءة البيانات وحدها).
 * القارئُ يُعرف من محتوى الملفّ لا من امتداده، بترتيب IOFactory: Xlsx، Xls، Xml ‏2003، Ods، ثمّ Csv. ولا تُحسب صيغة، وللحجم حدود.
 */
import { isUtf8 } from 'node:buffer'
import { inflateRawSync } from 'node:zlib'
import { csvReadable } from './text_type.js'
import { bind, Bounds, Grid, isNumeric, LIMITS, real, string as newlines, TooLarge, Unreadable, whole, type Cell } from './sheet/cell.js'
import { shift } from './sheet/shift.js'
import { HTML_ENTITIES } from './sheet/tables.js'
import { breaksParser } from './sheet/trailing_comma.js'
import { readXls, workbookStream } from './sheet/xls.js'
import { serial, entities, isOds, isXml2003, readOds, readXml2003, scan } from './sheet/xml.js'

export { bind, TooLarge, Unreadable, type Cell }

/** مجموعُ ما يُفكّ من أرشيف، كما تعلنه فهرستُه */
const MAX_UNZIPPED = 200 * 1024 * 1024
export function rows(file: Buffer): Cell[][] {
  const bounds = new Bounds()
  let out: Cell[][]
  try {
    out = read(file, bounds)
  } catch (e) {
    // أرشيفٌ أو سجلٌّ مبتور: خطأُ قراءةٍ في القارئ نفسه
    if (e instanceof RangeError || (e as NodeJS.ErrnoException).code?.startsWith('Z_')) throw new Unreadable('truncated file')
    throw e
  }
  if (bounds.broken) throw new TooLarge('الملفّ أكبر من الحدّ المسموح: :rows صفٍّ و:cols عمودًا.')
  return out
}
function read(file: Buffer, bounds: Bounds): Cell[][] {
  if (file.toString('latin1', 0, 4) === 'PK\x03\x04') {
    const zip = unzip(file)
    return isOds(zip) ? readOds(zip, bounds) : xlsx(zip, bounds)
  }
  const book = workbookStream(file)
  if (book) return readXls(book, bounds)
  // قارئُ XML 2003 يفحص كلَّ ملفٍّ قبل CSV، فيُرفض ما فيه «<!DOCTYPE»
  const text = scan(file)
  if (isXml2003(text)) return readXml2003(text, unentity, bounds)
  if (file.length && !csvReadable(file)) throw new Unreadable('not a spreadsheet')
  return csv(file, bounds)
}
/** Reader\Xml::unentity — كياناتُ HTML إلى محارفها، عدا الخمسة التي يعرفها XML */
const unentity = (s: string) =>
  s.trim().replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, k: string) => (['amp', 'lt', 'gt', 'quot', 'apos'].includes(k) || k[0] === '#' ? m : (HTML_ENTITIES[k] ?? m)))

// ───── CSV ─────
const DELIMITERS = [',', ';', '\t', '|', ':', ' ', '~']
function csv(file: Buffer, bounds: Bounds): Cell[][] {
  const text = (isUtf8(file) ? file.toString('utf8') : new TextDecoder('windows-1256').decode(file)).replace(/^\uFEFF/, '')
  let lines = text.split(/(?<=\n)/).filter((l) => l !== '')
  let delimiter: string | null = null
  if (lines.length && lines[0].replace(/^[\r\n]+|[\r\n]+$/g, '').length === 5 && /^sep=/i.test(lines[0])) {
    delimiter = lines[0][4]
    lines = lines.slice(1)
  }
  delimiter ??= infer(lines)
  const grid = new Grid(bounds)
  for (let i = 0, row = 0; i < lines.length; row++) {
    const [fields, next] = record(lines, i, delimiter)
    i = next
    fields.forEach((f, column) => {
      const value = typed(f)
      if (value !== null && grid.allow(row, column)) grid.set(row, column, value)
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
  let best = ','
  let min = Infinity
  DELIMITERS.forEach((d, k) => {
    const s = [...counts[k]].sort((a, b) => a - b)
    const mid = Math.floor((n - 1) / 2)
    const median = n % 2 ? s[mid] : (s[mid] + s[mid + 1]) / 2
    if (median === 0) return
    const spread = s.reduce((t, v) => t + (v - median) ** 2, 0)
    if (spread < min) [min, best] = [spread, d]
  })
  return best
}
/** fgetcsv: سجلٌّ قد يمتدّ أسطرًا داخل الاقتباس، و‎\‎ تحمي ما بعدها داخله */
function record(lines: string[], start: number, delimiter: string): [string[], number] {
  let i = start
  let s = lines[i++]
  // نهايةُ السطر تُقصّ منه، ثمّ من كلّ حقلٍ بلا اقتباس (فـ‎\r\r‎ في آخره تُقصّ مرّتين)
  const bare = (v: string) => v.replace(/\r?\n$|\r$/, '')
  const end = () => bare(s).length
  const out: string[] = []
  let p = 0
  for (;;) {
    let q = p
    while (s[q] !== delimiter && /[ \t\v\f\r\n]/.test(s[q])) q++
    if (s[q] === '"') {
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
      out.push(bare(s.slice(p, next < 0 ? end() : next)))
      if (next < 0) return [out, i]
      p = next + 1
    }
  }
}
/** ‎Csv::convertBoolean‎ ثمّ الرابط: «TRUE» قيمةٌ منطقيّة، والفارغُ لا يُكتب */
function typed(v: string): Cell {
  if (v === '') return null
  if (/^true$/i.test(v)) return true
  if (/^false$/i.test(v)) return false
  if (v[0] !== '=') return bind(v)
  if (breaksParser(v)) throw new Unreadable('formula')
  return newlines(v) // والصيغةُ نصُّها: لا نتيجةَ محفوظةً في CSV
}

// ───── XLSX ─────
function unzip(file: Buffer): Map<string, () => Buffer> {
  let total = 0
  const out = new Map<string, () => Buffer>()
  const at = file.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  let p = file.readUInt32LE(at + 16)
  for (let n = file.readUInt16LE(at + 10); n > 0; n--) {
    if (file.readUInt32LE(p) !== 0x02014b50) throw new Unreadable('zip directory')
    const [method, size, nameLength, extra, comment, local] = [file.readUInt16LE(p + 10), file.readUInt32LE(p + 20), file.readUInt16LE(p + 28), file.readUInt16LE(p + 30), file.readUInt16LE(p + 32), file.readUInt32LE(p + 42)]
    const name = file.toString('utf8', p + 46, p + 46 + nameLength)
    out.set(name.replace(/^\/+/, ''), () => {
      const data = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
      const raw = file.subarray(data, data + size)
      return method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: MAX_UNZIPPED })
    })
    total += file.readUInt32LE(p + 24)
    p += 46 + nameLength + extra + comment
  }
  if (total > MAX_UNZIPPED) throw new TooLarge('الملفّ أكبر من الحدّ المسموح للاستيراد.')
  return out
}
const decode = (s: string) =>
  entities(s).replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
const attributes = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1], decode(m[2] ?? m[3])]))
const elements = (xml: string, name: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([^]*?)</(?:\\w+:)?${name}>)`, 'g'))].map((m) => ({ attr: attributes(m[1] ?? ''), body: m[2] ?? '' }))
/** نصُّ ‎<si>‎ أو ‎<is>‎: قطعُه متّصلةً بلا النطق الصوتيّ */
const richText = (xml: string) => elements(xml.replace(/<(?:\w+:)?rPh[\s>][^]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => decode(t.body)).join('')

function xlsx(zip: Map<string, () => Buffer>, bounds: Bounds): Cell[][] {
  const read = (path: string) => zip.get(path)?.().toString('utf8') ?? null
  const target = (rels: string | null, test: (a: Record<string, string>) => boolean, base: string) => {
    const t = elements(rels ?? '', 'Relationship').find((r) => test(r.attr))?.attr.Target
    return t === undefined ? null : t.startsWith('/') ? t.slice(1) : base + t
  }
  const main = target(read('_rels/.rels'), (a) => a.Type.endsWith('/officeDocument'), '')
  const book = main && read(main)
  if (!main || !book) throw new Unreadable('not a workbook')
  const dir = main.slice(0, main.lastIndexOf('/') + 1)
  const rels = read(`${dir}_rels/${main.slice(dir.length)}.rels`)
  const shared = elements(read(target(rels, (a) => a.Type.endsWith('/sharedStrings'), dir) ?? '') ?? '', 'si').map((s) => richText(s.body))
  // كلُّ الأوراق تُقرأ وتُعدّ في الحدود، والأولى تُعاد: القارئُ بـreadDataOnly لا ينظر إلى activeTab
  const sheets = elements(book, 'sheet').map((s) => {
    const path = target(rels, (a) => a.Id === s.attr['r:id'], dir)
    return read(path ?? '')
  })
  if (!sheets[0]) throw new Unreadable('no sheet')
  const grids = sheets.map((xml) => table(xml ?? '', shared, bounds))
  return Grid.chosen(grids, grids[0])
}
function table(xml: string, strings: string[], bounds: Bounds): Grid {
  const grid = new Grid(bounds)
  const masters = new Map<string, { y: number; x: number; formula: string }>()
  for (const [line, row] of elements(xml, 'row').entries()) {
    for (const [n, c] of elements(row.body, 'c').entries()) {
      // موضعُ الخليّة من عنوانها؛ وبلا عنوانٍ من ترتيبها وترتيب صفّها، ولو قال الصفُّ غيره. وعنوانٌ لا يُقرأ يردّ الملفّ
      const at = /^([A-Z]{1,3})\$?(\d{1,7})$/i.exec(c.attr.r ?? '')
      if (!at && c.attr.r) throw new Unreadable('Invalid cell coordinate')
      const y = at ? Number(at[2]) - 1 : line
      const x = at ? [...at[1].toUpperCase()].reduce((k, l) => k * 26 + l.charCodeAt(0) - 64, 0) - 1 : n
      const type = c.attr.t ?? ''
      const f = type === 's' ? undefined : elements(c.body, 'f')[0]
      const sharing = f?.attr.t?.toLowerCase() === 'shared'
      let literal = f && (f.body !== '' || sharing) ? `=${decode(f.body).replace(/_xlfn\.|_xlws\./g, '')}` : null
      const allowed = grid.allow(y, x)
      if (sharing && literal !== null) {
        const master = masters.get(f!.attr.si ?? '')
        if (!master) masters.set(f!.attr.si ?? '', { y, x, formula: literal })
        else if (allowed) literal = shift(master.formula, y - master.y, x - master.x)
      }
      if (!allowed) continue
      // الخليّةُ المكتوبةُ بلا قيمةٍ تمدّ الجدول. والصيغةُ نتيجتُها المحفوظة، وما حُفظ بلا نتيجةٍ فنصُّها
      const value = literal === null ? cellValue(type, c.body, strings) : savedValue(type, c)
      if (y === -1 && literal !== null && value === '') throw new Unreadable('Row and Column Ids must be positive integer values')
      if (y >= 0 && at?.[2][0] === '0') grid.shadow(y, x, `${at[2]},${x}`, literal ?? value, literal !== null)
      else if (literal === null) grid.set(y, x, value)
      else grid.formula(y, x, literal, value)
    }
  }
  grid.widen(described(xml, bounds))
  return grid
}
/**
 * ما وُصف من الأعمدة (‎ColumnAndRowAttributes‎): أبعدُ عمودٍ له عرضٌ أو إخفاءٌ أو طيٌّ يمدّ الجدولَ ولو فرغت خاناته، وكلُّ مصنّفٍ عاديٍّ يصف أعمدتَه.
 * ويُسأل المرشّحُ عن كلّ عمودٍ في كلّ صفّ، فما وُصف بعد العمود 100 يُعدّ من الخلايا الزائدة. (والقاعدةُ نفسُها في قارئ الأصناف، C14)
 */
function described(xml: string, bounds: Bounds): number {
  const cols = elements(elements(xml, 'cols')[0]?.body ?? '', 'col'), rows = new Set<number>()
  let row = 0, width = 1
  for (const { attr } of elements(xml, 'row')) rows.add((row = attr.r === undefined ? row + 1 : Number.parseInt(attr.r, 10)))
  if (!cols.length || !rows.size) return width
  const columns = new Set<number>(), on = (v?: string) => v !== undefined && (isNumeric(v) ? v !== '0' : v === 'true' || v === 'TRUE')
  for (const { attr: a } of cols) {
    const from = Number.parseInt(a.min, 10), max = Number.parseInt(a.max, 10), to = max === 16_384 ? from : max // إلى آخر الأعمدة: يقف المقطعُ عند أوّله
    if (to > 16_384) throw new Unreadable('column out of range')
    for (let i = from; i <= to; i++) columns.add(i)
    if (a.width !== undefined || on(a.hidden) || on(a.collapsed) || Number.parseInt(a.outlineLevel ?? '0', 10) > 0) width = Math.max(width, to)
  }
  const far = [...columns].filter((i) => i > LIMITS.columns), [first] = rows
  const ask = (r: number, list: Iterable<number>) => [...list].every((c) => bounds.allow(r - 1, c - 1))
  if (ask(first, first > LIMITS.rows ? columns : far)) for (const r of rows) if (!ask(r, r > LIMITS.rows ? columns : far)) break
  return width
}
/** أنواعٌ نادرة: ما قرأه عددًا فعدد. ثمّ ‎d‎ تاريخٌ بصيغة ISO (المصنّفُ الصارم) يُحفظ برقم إكسل، و‎f‎ نصُّه، و‎null‎ فارغ؛ وما سواها لا يُقرأ الملفّ به */
function rareValue(type: string, text: string | null): Cell {
  if (text !== null && isNumeric(text)) return whole(text)
  if (type === 'd' && text) return real(serial(text))
  if (type === 'f') return text ?? ''
  if (type === 'null') return null
  throw new Unreadable(`cell type ${type}`)
}
/** نتيجةُ الصيغة المحفوظة في ‎<v>‎ */
function savedValue(type: string, c: { attr: Record<string, string>; body: string }): Cell {
  const v = elements(c.body, 'v')[0]
  const text = v ? decode(v.body) : ''
  if (type === 'b') return text !== '' && text !== '0'
  if (type === 'e') return text === '#VALUE!' && c.attr.vm !== undefined ? '#SPILL!' : text
  if (type === 'str' || type === 'inlineStr') return newlines(text)
  return isNumeric(text) ? whole(text) : newlines(text)
}
const KNOWN = ['', 'n', 's', 'b', 'e', 'str']
function cellValue(type: string, body: string, shared: string[]): Cell {
  if (type === 'inlineStr') return newlines(richText(body))
  const v = elements(body, 'v')[0]
  if (!KNOWN.includes(type)) return rareValue(type, v ? decode(v.body) : null)
  if (!v) return type === 'e' ? '#NULL!' : type === 'str' ? '' : null
  const text = decode(v.body)
  if (type === 's') {
    if (shared[Number(text)] === undefined) throw new Unreadable('shared string')
    return newlines(shared[Number(text)])
  }
  // ‎castToBoolean‎: ما ساوى صفرًا لا، وكلُّ ما سواه نعم — والفارغُ كذلك
  if (type === 'b') return !(isNumeric(text) && Number(text) === 0)
  if (type === '' || type === 'n') {
    if (isNumeric(text)) return whole(text)
    if (text === '') return type === 'n' ? null : ''
    if (type === 'n') throw new Unreadable('not a number') // قيل إنّه عددٌ وليس به
    return text
  }
  if (type === 'e' && text === '') return '#NULL!'
  return newlines(text)
}
