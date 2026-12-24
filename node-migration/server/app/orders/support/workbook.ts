/**
 * C8 — ورقةٌ واحدة كما يكتبها PhpSpreadsheet (‎fromArray‎ وترويسةٌ ملوّنة وأعمدةٌ بعرض ما فيها). الأجزاءُ الثابتة مولَّدة (workbook_parts.ts)،
 * وأجزاءُ XML مطابقةٌ بايتًا بايتًا؛ والحاوية (zip) تختلف بالضغط والتاريخ وحدهما.
 */
import { crc32, deflateRawSync } from 'node:zlib'
import { mbStrwidth } from './php.js'
import { bindText, text, type Cell } from '../../products/support/sheet/cell.js'
import { str } from '../../core/validation/php.js'
import { formatTime, systemNow } from '../../core/validation/timelib.js'
import { PARTS } from './workbook_parts.js'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** StringHelper::controlCharacterPHP2OOXML */
const ooxml = (s: string) =>
  s
    .replace(/_(x[0-9A-F]{4}_)/g, '_x005F_$1')
    .replace(
      /[\0-\x08\x0B\x0C\x0E-\x1F]/g,
      (ch) => `_x${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`
    )
const letter = (i: number) => String.fromCharCode(65 + i)
/** Font::calculateColumnWidth التقريبيّ لخطّ Calibri 11: وحشوةٌ بعرض «n» (ثلاثٌ لما وُسِّط) */
function width(text: string, centred: boolean): number {
  const widest = Math.max(...text.split('\n').map((line) => Math.trunc(8.26 * mbStrwidth(line))))
  const px = widest + Math.trunc(8.26 * (centred ? 3 : 1))
  return Math.round(((px * 9.140625) / 64) * 1000) / 1000
}

/**
 * نصٌّ يبدأ بـ«=» يعدّه PhpSpreadsheet صيغةً (‎<f>‎) فتعمل على جهاز من يفتح الملفّ. هنا نصٌّ صريح لا صيغة، وبعلامة ‎quotePrefix‎
 * فلا يصير صيغةً حتّى لو حُرّرت الخانة. فرقٌ مقصودٌ عن Laravel أقرّه المالك (LARAVEL-DIFFERENCES ج٨-١).
 */
const formula = (raw: string | number): raw is string => typeof raw === 'string' && raw.length > 1 && raw[0] === '='
/** النمطُ نفسُه الذي يكتبه PhpSpreadsheet لصيغةٍ لا تُقرأ */
const QUOTED = '<xf xfId="0" fontId="0" quotePrefix="1" numFmtId="0" fillId="0" borderId="0" applyFont="0" applyNumberFormat="0" applyFill="0" applyBorder="0" applyAlignment="0"/>'
function quoted(styles: string): string {
  const [all, count, inner] = styles.match(/<cellXfs count="(\d+)">([\s\S]*?)<\/cellXfs>/)!
  return styles.replace(all, `<cellXfs count="${Number(count) + 1}">${inner}${QUOTED}</cellXfs>`)
}

/** الصفُّ الأوّل ترويسة. والفارغُ — ومنه الصفر — لا يُكتب (‎fromArray‎ يقارن بـ`!=`) */
export function workbook(title: string, rows: (string | number)[][]): Buffer {
  const strings = new Map<string, number>()
  const widths = rows[0].map(() => -1)
  let escaped = false
  const cell = (raw: string | number, x: number, y: number): string => {
    if (raw === '' || raw === 0) return ''
    const literal = formula(raw)
    if (literal) escaped = true
    const value: Cell = typeof raw === 'number' ? raw : literal ? text(raw) : bindText(raw)
    const shown = str(value as never)
    widths[x] = Math.max(widths[x], width(shown, y === 0))
    const at = `<c r="${letter(x)}${y + 1}"${y === 0 ? ' s="1"' : literal ? ' s="2"' : ''}`
    if (typeof value !== 'string') {
      // «1.» و«1e3» عشريّان في PHP فيُكتبان بـ‎.0‎
      const real = typeof raw === 'string' && /[.eE]/.test(raw) && /^-?\d+$/.test(shown)
      return `${at}><v>${shown}${real ? '.0' : ''}</v></c>`
    }
    if (!strings.has(value)) strings.set(value, strings.size)
    return `${at} t="s"><v>${strings.get(value)}</v></c>`
  }
  const last = letter(rows[0].length - 1)
  const body = rows.map((row, y) => {
    const cells = row.map((v, x) => cell(v, x, y)).join('')
    return cells && `<row r="${y + 1}" spans="1:${rows[0].length}">${cells}</row>`
  })
  const shared = [...strings.keys()].map((s) => {
    const space = s !== s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
    return `<si><t${space ? ' xml:space="preserve"' : ''}>${esc(ooxml(s))}</t></si>`
  })
  const cols = widths.map(
    (w, i) =>
      `<col min="${i + 1}" max="${i + 1}" width="${w}" bestFit="true" customWidth="true" style="0"/>`
  )
  const fill: Record<string, string> = {
    title: esc(title),
    now: `${formatTime(systemNow(), 'Y-m-d H:i:s').replace(' ', 'T')}+04:00`, // مسقط بلا توقيتٍ صيفيّ
    dimension: `A1:${last}${rows.length}`,
    header: `A1:${last}1`,
    cols: cols.join(''),
    rows: body.join(''),
    strings: `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${strings.size}">${shared.join('')}</sst>`,
  }
  const parts = PARTS.map(([name, xml]): [string, string] => [name, xml.replace(/«(\w+)»/g, (_, k) => fill[k])])
  return zip(escaped ? parts.map(([name, xml]) => [name, name === 'xl/styles.xml' ? quoted(xml) : xml]) : parts)
}

function zip(parts: [string, string][]): Buffer {
  const files: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const [name, text] of parts) {
    const path = Buffer.from(name)
    const raw = Buffer.from(text)
    const packed = deflateRawSync(raw)
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(8, 4)
    common.writeUInt16LE(0x21, 8)
    common.writeUInt32LE(crc32(raw), 10)
    common.writeUInt32LE(packed.length, 14)
    common.writeUInt32LE(raw.length, 18)
    common.writeUInt16LE(path.length, 22)
    files.push(Buffer.from('PK\x03\x04', 'latin1'), common, path, packed)
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    directory.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, tail, path)
    offset += 30 + path.length + packed.length
  }
  const index = Buffer.concat(directory)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(parts.length, 8)
  end.writeUInt16LE(parts.length, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, index, end])
}
