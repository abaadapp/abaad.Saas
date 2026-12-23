/**
 * C7 — الورقةُ المرفوعة كما تقرؤها App\Support\Sheet::spreadsheet(…)->getActiveSheet()->toArray(null, true, true, false) (PhpSpreadsheet 5).
 * CSV كاملًا: الترميز (UTF-8 أو CP1256)، ‎`sep=`‎، استنتاجُ الفاصل، ‎fgetcsv‎، وربطُ القيم (رقمٌ/منطقيّ/نصّ) ثمّ كتابتُها نصًّا.
 * XLSX: قيمُ الخلايا بلا تنسيق (setReadDataOnly). والمعادلةُ تؤخذ بقيمتها المحفوظة في الملفّ؛ ومعادلةٌ بلا قيمةٍ محفوظة، وXLS وHTML وSYLK وODS: 501 بالاسم.
 */
import { inflateRawSync } from 'node:zlib'
import { sniffMime } from '../../core/validation/mime.js'
import { NotPorted } from '../../t3/sale.js'

export type Cells = (string | null)[][]
const MAX_UNZIPPED = 64 * 1024 * 1024

export function readSheet(bytes: Buffer): Cells {
  if (bytes.subarray(0, 2).toString('latin1') === 'PK') {
    const files = unzip(bytes)
    if (files.has('_rels/.rels') && files.has('xl/workbook.xml')) return xlsx(files)
    throw new NotPorted('spreadsheet container other than XLSX')
  }
  if (bytes.subarray(0, 4).toString('hex') === 'd0cf11e0') throw new NotPorted('binary XLS workbook')
  const text = bytes.toString('latin1').replace(/^\xEF\xBB\xBF/, '')
  if (/^\s*</.test(text) && />\s*$/.test(text)) throw new NotPorted('HTML/XML workbook')
  if (text.startsWith('ID;P')) throw new NotPorted('SYLK workbook')
  // mime_content_type: صورةٌ أو PDF أو ما فيه بايتاتُ تحكّم ليس نصًّا، فلا قارئَ له
  // وبايتٌ واحدٌ يُحكم عليه application/octet-stream
  if (sniffMime(bytes) !== null || bytes.length === 1 || bytes.some((c) => c < 7 || (c > 13 && c < 32 && c !== 27) || c === 127)) throw new Error('Unable to identify a reader for this file')
  return csv(bytes)
}

// ── الخلايا
/** ‎(string) $float‎ بدقّة 14 — وصيغتُه الأُسّيّةُ لما فاقها (float14 في T3 للمبالغ وحدها) */
function float14(v: number): string {
  const [mantissa, exp] = v.toExponential(13).split('e')
  const e = Number(exp)
  const trimmed = mantissa.replace(/\.?0+$/, '')
  if (v !== 0 && (e < -5 || e >= 14)) return `${trimmed.includes('.') ? trimmed : trimmed + '.0'}E${e < 0 ? '-' : '+'}${Math.abs(e)}`
  const s = v.toFixed(Math.max(0, 13 - e))
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}
/** StringHelper::convertToString لعددٍ عشريّ */
function floatText(v: number): string {
  const s = float14(v)
  if (/[^-+0-9.]/.test(s)) return s
  const positive = Math.abs(v)
  const floor = Math.floor(positive)
  const frac = /^0\.(\d+)$/.exec(float14(positive - floor))
  return frac ? `${v < 0 ? '-' : ''}${float14(floor)}.${frac[1]}` : s
}
const isFloat = (s: string) => /[.eE]/.test(s) || !Number.isSafeInteger(Number(s))
const numberText = (s: string) => (isFloat(s) ? floatText(Number(s)) : String(Number(s) || 0))
const NUMERIC = /^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][-+]?[0-2]?\d{1,3})?\n?$/
const clean = (s: string) =>
  [...s.replace(/[\uFFFE\uFFFF]/g, '\uFFFD')].slice(0, 32767).join('').replace(/\r\n?/g, '\n')
/** convertBoolean ثمّ DefaultValueBinder ثمّ التنسيقُ العامّ */
function cellText(raw: string): string | null {
  if (raw === '') return null
  if (/^(true|false)$/i.test(raw)) return raw.toUpperCase()
  const s = raw.replace(/[\uFFFE\uFFFF]/g, '\uFFFD')
  if (s.length > 1 && s[0] === '=') throw new NotPorted('formula in a CSV cell')
  if (NUMERIC.test(s)) {
    const bare = s.replace(/^[+-]+/, '')
    const text = (bare.length > 1 && bare[0] === '0' && bare[1] !== '.') || (!/[eE.]/.test(s) && Math.abs(Number(s)) > 999999999999999) || !Number.isFinite(Number(s))
    if (!text) return numberText(s)
  }
  return clean(s)
}

// ── CSV
const DELIMITERS = [',', ';', '\t', '|', ':', ' ', '~']
function csv(bytes: Buffer): Cells {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    text = new TextDecoder('windows-1256').decode(bytes)
  }
  if (text.startsWith('\uFEFF')) text = text.slice(1)
  const lines: string[] = []
  for (let at = 0; at < text.length;) {
    const end = text.indexOf('\n', at)
    lines.push(text.slice(at, end < 0 ? undefined : end + 1))
    at = end < 0 ? text.length : end + 1
  }
  let delimiter: string
  const first = (lines[0] ?? '').replace(/^[\r\n]+|[\r\n]+$/g, '')
  if (Buffer.byteLength(first) === 5 && /^sep=/i.test(lines[0])) {
    delimiter = lines[0][4]
    lines.shift()
  } else delimiter = infer(lines)
  const rows = parse(lines, delimiter)
  // ما فيه قيمةٌ يحدّد آخرَ صفٍّ وعمود
  const cells = rows.map((r) => r.map(cellText))
  const width = Math.max(1, ...cells.map((r) => r.findLastIndex((v) => v !== null) + 1))
  while (cells.length > 1 && cells.at(-1)!.every((v) => v === null)) cells.pop()
  return cells.length ? cells.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null)) : [[null]]
}
/** Csv\Delimiter — الأقلُّ تشتّتًا حول وسيطه في أوّل ألف سطر، بعد حذف ما بين علامتي الاقتباس */
function infer(lines: string[]): string {
  const counts = DELIMITERS.map(() => [] as number[])
  let at = 0
  let n = 0
  const next = (): string | null => {
    let line = ''
    do {
      if (at >= lines.length) return null
      line = (line + lines[at++]).replace(/(?<!\\)"[\s\S]*?(?<!\\)"/g, '')
    } while (/(?<!\\)"/.test(line))
    return line === '' ? null : line
  }
  for (let line = next(); line !== null && ++n < 1000; line = next()) DELIMITERS.forEach((d, i) => counts[i].push(line!.split(d).length - 1))
  if (n === 0) return ','
  const middle = Math.floor((n - 1) / 2)
  let best: string | null = null
  let min = Infinity
  DELIMITERS.forEach((d, i) => {
    const series = [...counts[i]].sort((a, b) => a - b)
    const median = n % 2 ? series[middle] : (series[middle] + (series[middle + 1] ?? 0)) / 2
    if (median === 0) return
    const msd = series.reduce((t, v) => t + (v - median) ** 2, 0) / series.length
    if (msd < min) {
      min = msd
      best = d
    }
  })
  return best ?? ','
}
/** ‎fgetcsv($h, 0, $delimiter, '"', '\\')‎ */
function parse(lines: string[], delimiter: string): string[][] {
  const rows: string[][] = []
  // نهايةُ السطر تُقصّ منه، ثمّ نهايةُ كلّ حقلٍ بلا اقتباس (فـ‎\r\r‎ في آخره تُقصّ مرّتين)
  const bare = (s: string) => s.replace(/\r?\n$|\r$/, '')
  for (let n = 0; n < lines.length; n++) {
    let line = lines[n]
    if (bare(line) === '') {
      rows.push([''])
      continue
    }
    const row: string[] = []
    for (let i = 0; ;) {
      let j = i
      while (j < line.length && /[ \t\v\f\r\n]/.test(line[j]) && line[j] !== delimiter) j++
      let field: string
      if (line[j] === '"') {
        field = ''
        let closed = false
        for (j++; ;) {
          if (j >= line.length) {
            // الاقتباسُ مفتوح: يمتدّ إلى السطر التالي، وإلى آخر الملفّ إن لم يُغلق
            if (n + 1 >= lines.length) break
            line = lines[++n]
            j = 0
            continue
          }
          const c = line[j]
          if (c === '\\' && line[j + 1] !== undefined) {
            // ما بعد الشرطة لا يُغلق — والشرطتان المتتاليتان كذلك
            field += c + line[j + 1]
            j += 2
          } else if (c === '"') {
            if (line[j + 1] === '"') {
              field += '"'
              j += 2
            } else {
              j++
              closed = true
              break
            }
          } else {
            field += c
            j++
          }
        }
        const end = closed ? line.indexOf(delimiter, j) : -1
        if (closed) field += end < 0 ? bare(line.slice(j)) : line.slice(j, end)
        i = end < 0 ? -1 : end + 1
      } else {
        const end = line.indexOf(delimiter, i)
        field = bare(end < 0 ? bare(line.slice(i)) : line.slice(i, end))
        i = end < 0 ? -1 : end + 1
      }
      row.push(field)
      if (i < 0) break
    }
    rows.push(row)
  }
  return rows
}

// ── XLSX
function unzip(b: Buffer): Map<string, () => string> {
  const out = new Map<string, () => string>()
  const eocd = b.lastIndexOf(Buffer.from('504b0506', 'hex'))
  if (eocd < 0) throw new Error('Unable to identify a reader for this file')
  let at = b.readUInt32LE(eocd + 16)
  for (let n = b.readUInt16LE(eocd + 10); n > 0; n--) {
    const method = b.readUInt16LE(at + 10)
    const size = b.readUInt32LE(at + 20)
    const nameLen = b.readUInt16LE(at + 28)
    const local = b.readUInt32LE(at + 42)
    const name = b.subarray(at + 46, at + 46 + nameLen).toString('utf8')
    out.set(name.toLowerCase(), () => {
      const start = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28)
      const data = b.subarray(start, start + size)
      return (method === 0 ? data : inflateRawSync(data, { maxOutputLength: MAX_UNZIPPED })).toString('utf8')
    })
    at += 46 + nameLen + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32)
  }
  return out
}
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const unescape = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|&(#x?[0-9a-fA-F]+|\w+);/g, (_, cdata, e) =>
    cdata !== undefined ? cdata : e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? _)
  )
const ooxml = (s: string) => s.replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)))
const attrs = (s: string): Record<string, string> => Object.fromEntries([...s.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1].replace(/^\w+:(?!id$)/, ''), unescape(m[2] ?? m[3])]))
const elements = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${tag}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${tag}>)`, 'g'))].map((m) => ({ a: attrs(m[1] ?? ''), body: m[2] ?? '' }))
/** نصُّ عنصرٍ غنيّ: مقاطعُه متّصلة، وقراءةُ النطق (rPh) لا تُقرأ */
const rich = (body: string) => elements(body.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => ooxml(unescape(t.body))).join('')

function xlsx(files: Map<string, () => string>): Cells {
  const read = (name: string) => files.get(name.toLowerCase())?.() ?? ''
  const book = read('xl/workbook.xml')
  const sheets = elements(book, 'sheet')
  const active = Number(elements(book, 'workbookView')[0]?.a.activeTab ?? 0)
  const sheet = sheets[active] ?? sheets[0]
  const rel = elements(read('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => r.a.Id === sheet?.a['r:id'])
  if (!rel) throw new Error('Unable to identify a reader for this file')
  const target = rel.a.Target.startsWith('/') ? rel.a.Target.slice(1) : 'xl/' + rel.a.Target.replace(/^\.\//, '')
  const shared = elements(read('xl/sharedStrings.xml'), 'si').map((s) => rich(s.body))
  const cells: Cells = []
  let width = 1
  elements(read(target), 'row').forEach((row, r) => {
    elements(row.body, 'c').forEach((c, i) => {
      const ref = /^([A-Z]+)(\d+)$/.exec(c.a.r ?? '')
      const col = ref ? [...ref[1]].reduce((t, ch) => t * 26 + ch.charCodeAt(0) - 64, 0) - 1 : i
      const at = ref ? Number(ref[2]) - 1 : r
      const v = elements(c.body, 'v')[0]?.body
      const formula = elements(c.body, 'f').length > 0
      if (formula && v === undefined) throw new NotPorted('formula without a cached value')
      let text: string | null
      if (c.a.t === 's') text = v === undefined || v === '' ? null : clean(shared[Number(v)] ?? '')
      else if (c.a.t === 'inlineStr') text = clean(rich(c.body))
      else if (c.a.t === 'b') text = v === undefined ? null : v === '0' ? 'FALSE' : 'TRUE'
      else if (v === undefined) text = null
      else {
        const raw = unescape(v)
        text = c.a.t !== 'str' && c.a.t !== 'e' && /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(raw) ? numberText(raw.trim()) : clean(raw)
      }
      if (text === '') text = c.a.t === 's' ? null : text
      width = Math.max(width, col + 1)
      while (cells.length <= at) cells.push([])
      cells[at][col] = text
    })
  })
  const full = cells.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null))
  return full.length ? full : [[null]]
}
