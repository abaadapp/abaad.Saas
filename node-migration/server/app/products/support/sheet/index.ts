/** C14 — App\Support\Sheet: ملفُّ جدولٍ مرفوع إلى أسماء أوراقه وصفوف ورقته الأولى. القارئُ يُعرف من المحتوى لا من الامتداد (IOFactory) */
import { NotPorted } from '../../../t3/sale.js'
import { Unreadable, type Cell } from './cell.js'
import { readCsv } from './csv.js'
import { readXls, workbookStream } from './xls.js'
import { readXlsx, unzip } from './xlsx.js'

export { Unreadable, type Cell }
export type Sheet = { sheets: string[]; rows: Cell[][] }
const CONTROL = (c: number) => c < 7 || (c > 13 && c < 32 && c !== 27) || c === 127
/** ما يقبله قارئ CSV: نصٌّ بلا بايتات تحكّم (mime_content_type)؛ وما فيه ‎\\"‎ في أوّله أو ثاني محارفه يُعرف text/troff فيُردّ */
const isText = (b: Buffer) => b.length > 1 && !b.subarray(0, 65536).some(CONTROL) && !/^(\xef\xbb\xbf)?[^]?\\"/.test(b.toString('latin1', 0, 6))

export function readSheet(bytes: Buffer): Sheet {
  try {
    if (bytes.toString('latin1', 0, 2) === 'PK') {
      const book = readXlsx(bytes)
      if (book) return book
      if (unzip(bytes).get('mimetype')?.().toString().includes('opendocument.spreadsheet')) throw new NotPorted('OpenDocument spreadsheet')
      throw new Unreadable('unknown archive')
    }
    if (workbookStream(bytes)) return readXls(bytes)!
  } catch (e) {
    // أرشيفٌ أو سجلٌّ مبتور: خطأُ قراءةٍ في القارئ نفسه
    if (e instanceof RangeError || (e as NodeJS.ErrnoException).code?.startsWith('Z_')) throw new Unreadable('truncated file')
    throw e
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) throw new NotPorted('Gnumeric spreadsheet')
  const head = bytes.toString('latin1', 0, 2048)
  if (/^(\xef\xbb\xbf)?\s*<\?xml[\s\S]*(urn:schemas-microsoft-com:office:spreadsheet|<\?mso-application)/.test(head)) throw new NotPorted('Excel 2003 XML spreadsheet')
  if (head.startsWith('ID;P')) throw new NotPorted('SYLK spreadsheet')
  if (/^(\xef\xbb\xbf)?\s*</.test(head) && />\s*$/.test(bytes.toString('latin1', Math.max(0, bytes.length - 2048)))) throw new NotPorted('HTML spreadsheet')
  if (bytes.length > 0 && !isText(bytes)) throw new Unreadable('not a spreadsheet')
  const rows = readCsv(bytes)
  const width = Math.max(1, ...rows.map((r) => r.findLastIndex((v) => v !== null) + 1))
  const last = rows.findLastIndex((r) => r.some((v) => v !== null))
  return { sheets: ['Worksheet'], rows: Array.from({ length: Math.max(1, last + 1) }, (_, i) => Array.from({ length: width }, (_x, c) => rows[i]?.[c] ?? null)) }
}
