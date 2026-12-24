/**
 * C14 — Reader\Csv في PhpSpreadsheet: كشفُ الترميز والفاصل ونهايات الأسطر، وقراءةُ السطر كما تقرؤه fgetcsv، وربطُ القيمة بنوعها (DefaultValueBinder).
 * يعمل على البايتات (latin1) لأنّ PHP يعدّ بالبايت.
 */
import { fromBytes, toBytes } from '../../../core/validation/php.js'
import { Bounds, TooLarge, Unreadable } from '../../../purchases/support/sheet/cell.js'
import { breaksParser } from '../../../purchases/support/sheet/trailing_comma.js'
import { bindText, type Cell } from './cell.js'

const DELIMITERS = [',', ';', '\t', '|', ':', ' ', '~']
/** Sheet::encoding: ‎UTF-8‎ إن صحّ، وإلّا ‎CP1256‎ — ملفُّ إكسل العربيّ القديم */
function decode(bytes: Buffer): string {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return bytes.toString('latin1')
  } catch {
    return toBytes(new TextDecoder('windows-1256').decode(bytes)).toString('latin1')
  }
}
/** fgets: السطرُ إلى ‎\n‎ ومعه — و‎\r‎ وحدها ليست نهايةَ سطر */
const linesOf = (data: string): string[] => data.match(/[^\n]*\n|[^\n]+$/g) ?? []
/** Delimiter::infer — أثبتُ الفواصل عددًا في السطور، بلا ما بين علامات الاقتباس */
function inferDelimiter(lines: string[]): string {
  const quoted = /(?<!\\)".*?(?<!\\)"/gs, open = /(?<!\\)"/
  const counted: string[] = []
  for (let at = 0; at < lines.length && counted.length < 999;) {
    let line = ''
    do {
      if (at >= lines.length) { line = ''; break }
      line = (line + lines[at++]).replace(quoted, '')
    } while (open.test(line))
    if (line === '') break
    counted.push(line)
  }
  if (!counted.length) return ','
  let best = ',', least = Infinity
  for (const d of DELIMITERS) {
    const series = counted.map((l) => l.split(d).length - 1).sort((a, b) => a - b)
    const mid = Math.floor((series.length - 1) / 2)
    const odd = series.length % 2 === 1
    const median = odd ? series[mid] : (series[mid] + series[mid + 1]) / 2
    // ‎$median === 0‎ صارمة: متوسّطُ صفرين في العدد الزوجيّ int صفر أيضًا
    if (median === 0) continue
    const deviation = series.reduce((n, v) => n + (v - median) ** 2, 0) / series.length
    if (deviation < least) { least = deviation; best = d }
  }
  return best
}
const trail = (s: string) => (s.endsWith('\r\n') ? s.length - 2 : /[\r\n]$/.test(s) ? s.length - 1 : s.length)
const SPACE = /[ \t\n\r\v\f]/

/** php_fgetcsv: سجلٌّ واحد يبدأ عند السطر ‎`at`‎، وقد يمتدّ سطورًا داخل الاقتباس. يعيد الحقول وأوّلَ سطرٍ بعده */
function record(lines: string[], start: number, delimiter: string): [(string | null)[], number] {
  let at = start
  let buf = lines[at++], limit = trail(buf), p = 0
  const out: (string | null)[] = []
  for (let first = true, more = true; more; first = false) {
    let inc = p < limit
    if (inc) {
      let t = p
      while (buf[t] !== delimiter && SPACE.test(buf[t] ?? '')) t++
      if (buf[t] === '"') p = t
    }
    if (first && p === limit) return [[null], at]
    let field = ''
    if (inc && buf[p] === '"') {
      let from = ++p
      for (let state = 0; ;) {
        if (p >= limit) {
          if (state === 2) { field += buf.slice(from, p - 1); from = p; break }
          field += buf.slice(from, p) + buf.slice(limit)
          from = p
          if (at >= lines.length) break
          buf = lines[at++]; limit = trail(buf); from = p = 0; state = 0
          continue
        }
        const ch = buf[p]
        if (state === 1) { p++; state = 0 }
        else if (state === 2) {
          if (ch !== '"') { field += buf.slice(from, p - 1); from = p; break }
          field += buf.slice(from, p); from = ++p; state = 0
        } else { state = ch === '"' ? 2 : ch === '\\' ? 1 : 0; p++ }
      }
      while (p < limit && buf[p] !== delimiter) p++
      inc = p < limit
      field += buf.slice(from, p)
      if (inc) p++
    } else {
      const from = p
      while (p < limit && buf[p] !== delimiter) p++
      inc = p < limit
      field = buf.slice(from, p)
      field = field.slice(0, trail(field))
      if (inc) p++
    }
    out.push(field)
    more = inc
  }
  return [out, at]
}
export function readCsv(bytes: Buffer): Cell[][] {
  let data = decode(bytes)
  if (data.startsWith('\xef\xbb\xbf')) data = data.slice(3)
  let lines = linesOf(data)
  let delimiter = /^sep=[^\r\n][\r\n]*$/i.test(lines[0] ?? '') ? lines[0][4] : null
  if (delimiter !== null) lines = lines.slice(1)
  delimiter ??= inferDelimiter(lines)
  // حدودُ C11 لكلّ خانةٍ مملوءة، والقيمُ هنا: عددٌ من 64 خانةً أو عشريٌّ كبير لا يحمله جدولُه
  const bounds = new Bounds(), rows: Cell[][] = []
  for (let at = 0, row = 0; at < lines.length; row++) {
    const [fields, next] = record(lines, at, delimiter)
    at = next
    fields.forEach((f, column) => {
      if (f === null || f === '' || !bounds.allow(row, column)) return
      const value = typed(fromBytes(Buffer.from(f, 'latin1')))
      bounds.seen(row, column, typeof value === 'object' ? '1' : typeof value === 'bigint' ? 1 : value)
      ;(rows[row] ??= [])[column] = value
    })
  }
  if (bounds.broken) throw new TooLarge('الملفّ أكبر من الحدّ المسموح: :rows صفٍّ و:cols عمودًا.')
  const width = rows.reduce((n, r) => Math.max(n, r.length), 1)
  return Array.from({ length: Math.max(1, rows.length) }, (_, r) => Array.from({ length: width }, (_x, c) => rows[r]?.[c] ?? null))
}
/** ‎Csv::convertBoolean‎ ثمّ الرابط. والصيغةُ نصُّها، ولا تُحسب */
function typed(v: string): Cell {
  if (/^true$/i.test(v)) return true
  if (/^false$/i.test(v)) return false
  if (v.length > 1 && v[0] === '=' && breaksParser(v)) throw new Unreadable('formula')
  return bindText(v)
}
