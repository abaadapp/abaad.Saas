/**
 * C11 — ملفُّ Excel البسيط الذي تكتبه أبعاد بـPhpSpreadsheet: رأسٌ أسود وصفوفٌ تحته بأعمدةٍ على قدر نصّها. أجزاءُ XML كما يكتبها حرفًا بحرف.
 * ونصٌّ يبدأ بـ«=» يبقى نصًّا كما كُتب (TextOnlyBinder)، بنمطٍ ثالثٍ يحمل علامةَ الاقتباس التي يضعها PhpSpreadsheet.
 */
import { crc32, deflateRawSync } from 'node:zlib'
import { column } from '../../reports/xlsx.js'
import { round3 } from '../../t3/money.js'
import { now } from '../ctx.js'
import { excelFloat } from '../../products/support/sheet/cell.js'
import { PARTS } from './plain_sheet_parts.js'
import { bind, type Cell } from './sheet.js'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')
const control = (s: string) => s.replace(/[\0-\x08\x0B\x0C\x0E-\x1F]/g, (c) => `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`)
const ERRORS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CALC!']
/** عرضُ النصّ بالخانات كما يقدّره PhpSpreadsheet لخطّ Calibri 11 */
function width(text: string, centred: boolean): number {
  const pixels = (n: number) => Math.trunc(8.26 * n)
  const chars = (s: string) => [...s].reduce((n, c) => n + (/[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6]/.test(c) ? 2 : 1), 0)
  return round3(Math.max(...text.split('\n').map((l) => ((pixels(chars(l)) + pixels(centred ? 3 : 1)) * 9.140625) / 64)))
}

export function plainSheet(title: string, heads: string[], rows: (string | number)[][]): Buffer {
  const strings = new Map<string, number>()
  const widths: number[] = heads.map(() => -1)
  let quoted = false
  const cell = (raw: string | number, x: number, y: number): string => {
    // ‎fromArray(…, null)‎: ما يساوي null مقارنةً رخوةً لا يُكتب، ومنه الصفر
    if (raw === '' || raw === 0) return ''
    const v: Cell = typeof raw === 'number' || raw[0] === '=' ? raw : bind(raw)
    widths[x] = Math.max(widths[x], width(String(v), y === 1))
    const quote = typeof v === 'string' && v.length > 1 && v[0] === '='
    quoted ||= quote
    const ref = `<c r="${column(x + 1)}${y}"${quote ? ' s="2"' : y === 1 ? ' s="1"' : ''}`
    if (typeof v === 'number') return `${ref}><v>${Number.isInteger(v) ? v : excelFloat(v)}</v></c>`
    if (ERRORS.includes(v as string)) return `${ref} t="e"><v>${v}</v></c>`
    if (!strings.has(v as string)) strings.set(v as string, strings.size)
    return `${ref} t="s"><v>${strings.get(v as string)}</v></c>`
  }
  const end = column(heads.length)
  const data = [heads, ...rows].map((r, i) => `<row r="${i + 1}" spans="1:${heads.length}">${r.map((v, x) => cell(v, x, i + 1)).join('')}</row>`).join('')
  const at = now().toFormat("yyyy-MM-dd'T'HH:mm:ssZZ")
  const text = (s: string) => {
    const t = control(s)
    return `<si><t${t !== t.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '') ? ' xml:space="preserve"' : ''}>${esc(t)}</t></si>`
  }
  const fill: Record<string, () => string> = {
    TITLE: () => esc(title),
    NOW: () => at,
    DIMENSION: () => `<dimension ref="A1:${end}${rows.length + 1}"/>`,
    SELECTION: () => `<selection activeCell="A1" sqref="A1:${end}1"/>`,
    COLS: () =>
      `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" bestFit="true" customWidth="true" style="0"/>`).join('')}</cols>`,
    DATA: () => `<sheetData>${data}</sheetData>`,
    STRINGS: () =>
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${strings.size}">${[...strings.keys()].map(text).join('')}</sst>`,
  }
  const styled = (body: string) =>
    quoted
      ? body.replace('<cellXfs count="2">', '<cellXfs count="3">').replace('</cellXfs>', '<xf xfId="0" fontId="0" quotePrefix="1" numFmtId="0" fillId="0" borderId="0" applyFont="0" applyNumberFormat="0" applyFill="0" applyBorder="0" applyAlignment="0"/></cellXfs>')
      : body
  return zip(PARTS.map(([name, body]) => [name, (name === 'xl/styles.xml' ? styled(body) : body).replace(/TITLE|NOW|DIMENSION|SELECTION|COLS|DATA|STRINGS/g, (k) => fill[k]())]))
}

function zip(parts: [string, string][]): Buffer {
  const files: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const [name, body] of parts) {
    const raw = Buffer.from(body)
    const packed = deflateRawSync(raw)
    const path = Buffer.from(name)
    const shared = Buffer.alloc(26)
    shared.writeUInt16LE(20, 0)
    shared.writeUInt16LE(8, 4)
    shared.writeUInt16LE(0x21, 8)
    shared.writeUInt32LE(crc32(raw), 10)
    shared.writeUInt32LE(packed.length, 14)
    shared.writeUInt32LE(raw.length, 18)
    shared.writeUInt16LE(path.length, 22)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    files.push(Buffer.from('PK\x03\x04', 'latin1'), shared, path, packed)
    directory.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), shared, tail, path)
    offset += 30 + path.length + packed.length
  }
  const index = Buffer.concat(directory)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 0, 'latin1')
  end.writeUInt16LE(parts.length, 8)
  end.writeUInt16LE(parts.length, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, index, end])
}
