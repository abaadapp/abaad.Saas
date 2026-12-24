/**
 * C14 — App\Support\Sheet: بابُ الاستيرادات الواحد. الصفوفُ من قارئ C11 (‎purchases/support/sheet‎): كلُّ الصيغ، ولا تُحسب صيغةٌ أبدًا، وبحدوده
 * (200 ميغابايت بعد الفكّ، و50,000 صفّ، و100 عمود). وهنا سقفُ حجم الملفّ، وأسماءُ الأوراق التي تُعرض في المعاينة.
 */
import { rows, TooLarge, Unreadable } from '../../../purchases/support/sheet.js'
import { workbookStream } from '../../../purchases/support/sheet/xls.js'
import { HTML_ENTITIES } from '../../../purchases/support/sheet/tables.js'
import { isXml2003, parse, scan, type Node } from '../../../purchases/support/sheet/xml.js'
import { csvReadable } from '../../../purchases/support/text_type.js'
import type { Cell } from './cell.js'
import { readCsv } from './csv.js'
import { readXlsx, unzip } from './xlsx.js'

export { TooLarge, Unreadable, type Cell }
export type Sheet = { sheets: string[]; rows: Cell[][] }
/** Sheet::MAX_BYTES */
const MAX_BYTES = 10 * 1024 * 1024

export function readSheet(bytes: Buffer): Sheet {
  if (bytes.length > MAX_BYTES) throw new TooLarge('الملفّ أكبر من الحدّ المسموح للاستيراد.')
  try {
    return read(bytes)
  } catch (e) {
    // أرشيفٌ أو سجلٌّ مبتور: خطأُ قراءةٍ في القارئ نفسه
    if (e instanceof RangeError || (e as NodeJS.ErrnoException).code?.startsWith('Z_')) throw new Unreadable('truncated file')
    throw e
  }
}
function read(bytes: Buffer): Sheet {
  if (bytes.toString('latin1', 0, 4) === 'PK\x03\x04')
    return readXlsx(bytes) ?? { rows: rows(bytes), sheets: every(parse(unzip(bytes).get('content.xml')?.().toString('utf8') ?? ''), 'table').map((n) => attribute(n, 'name')) }
  const book = workbookStream(bytes)
  if (book) return { rows: rows(bytes), sheets: xlsNames(book) }
  const text = scan(bytes)
  if (isXml2003(text)) {
    const table = rows(bytes)
    return { rows: table, sheets: every(parse(text.replace(/&(\w+);/g, (m, k: string) => (/^(amp|lt|gt|quot|apos)$/.test(k) ? m : (HTML_ENTITIES[k] ?? m)))), 'Worksheet').map((n) => attribute(n, 'Name')) }
  }
  // ‎\"‎ في أوّل الملفّ أو ثاني محارفه وحدَهما يجعلانه text/troff؛ وبعد أكثر من ذلك نصٌّ عاديّ
  const late = /^(?:\xef\xbb\xbf)?\s+[^]?\\"/.test(bytes.toString('latin1', 0, 4096)) && !/^(?:\xef\xbb\xbf)?[^]?\\"/.test(bytes.toString('latin1', 0, 8))
  if (bytes.length && !csvReadable(late ? Buffer.from(bytes.toString('latin1').replace('\\"', 'x"'), 'latin1') : bytes)) throw new Unreadable('not a spreadsheet')
  return { rows: readCsv(bytes), sheets: ['Worksheet'] }
}
/** حدّا الرسالة كما تُعرض (SheetRefused) */
export const LIMITS = { rows: '50,000', cols: 100 }

const attribute = (n: Node, name: string) => n.attrs.find((a) => a.local === name)?.value ?? ''
const every = (n: Node, name: string): Node[] => n.children.flatMap((c) => (typeof c === 'string' ? [] : c.local === name ? [c] : every(c, name)))
/** سجلّاتُ BOUNDSHEET في رأس المصنّف: ورقةُ بياناتٍ (0) باسمها، بترميز BIFF8 أو بصفحة رموز BIFF5 */
function xlsNames(book: Buffer): string[] {
  const out: string[] = []
  let modern = true, page = 1252
  for (let at = 0; at + 4 <= book.length; ) {
    const id = book.readUInt16LE(at), size = book.readUInt16LE(at + 2), d = book.subarray(at + 4, at + 4 + size)
    if (id === 0x809) modern = d.readUInt16LE(0) === 0x600
    if (id === 0x42) page = d.readUInt16LE(0)
    if (id === 0x85 && d[5] === 0)
      out.push(!modern ? new TextDecoder(page === 1200 ? 'utf-16le' : page === 65001 ? 'utf-8' : page >= 1250 && page <= 1258 ? `windows-${page}` : 'windows-1252').decode(d.subarray(7, 7 + d[6])) : d[7] & 1 ? d.toString('utf16le', 8, 8 + d[6] * 2) : d.toString('latin1', 8, 8 + d[6]))
    if (id === 0x0a) break
    at += 4 + size
  }
  return out
}
