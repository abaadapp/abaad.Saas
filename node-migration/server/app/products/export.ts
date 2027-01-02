/**
 * C14 — ProductImportExportController::exportXlsx: قائمةُ المنتجات بأعمدة الاستيراد نفسها، بأجزاء XML التي يكتبها PhpSpreadsheet.
 * اسمُ صنفٍ أو قسمٍ يبدأ بـ«=» يعدّه Laravel صيغةً ويحسبها؛ هنا يُكتب نصًّا كما هو (LARAVEL-DIFFERENCES ج١٤).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { crc32, deflateRawSync } from 'node:zlib'
import { open, type Entered } from '../reports/http.js'
import { iso8601, t, ymd, type Locale } from '../reports/php.js'
import { logActivity, stampLive } from '../settings/activity.js'
import { db } from '../t4/env.js'
import { roundN } from '../t5/round.js'
import { all, phpStr } from './support/db.js'
import { clock } from './support/season_cycle.js'
import { PARTS } from './support/xlsx_parts.js'

const HEADERS = ['الاسم', 'القسم', 'SKU', 'الباركود', 'السعر', 'التكلفة', 'الكمية', 'حد التنبيه', 'الضريبة %', 'الخصم %', 'الحالة', 'مرتبط بالمخزون', 'نقطة البيع', 'المتجر الإلكتروني']
const ERRORS = new Set(['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CALC!'])
type Cell = { text: string } | { float: number } | { int: number } | { error: string } | null
/** DefaultValueBinder: النصُّ الذي يُقرأ عددًا يُكتب عددًا */
function bound(v: string): Cell {
  if (v === '') return null
  if (ERRORS.has(v)) return { error: v }
  if (!/^[+-]?(\d+\.?\d*|\d*\.?\d+)([Ee][-+]?[0-2]?\d{1,3})?\n?$/.test(v)) return { text: v }
  const digits = v.replace(/^[+-]+/, '')
  if (digits.length > 1 && digits[0] === '0' && digits[1] !== '.') return { text: v }
  const n = Number(v)
  if (/[eE.]/.test(v)) return Number.isFinite(n) ? { float: n } : { text: v }
  return Math.abs(n) > 999999999999999 ? { text: v } : { int: n }
}
const explicit = (v: string): Cell => (v === '' ? null : { text: v })
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** DataType::checkString ثمّ StringHelper::controlCharacterPHP2OOXML */
const clean = (s: string) =>
  [...s].slice(0, 32767).join('').replace(/\r\n?/g, '\n').replace(/_(x[0-9A-F]{4}_)/g, '_x005F_$1')
    .replace(/[\0-\x08\x0b-\x1f]/g, (c) => `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`)
const WIDE = /[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uA960-\uA97C\uAC00-\uD7A3\uF900-\uFAFF\uFE10-\uFE19\uFE30-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{20000}-\u{3FFFD}]/u
/** Font::calculateColumnWidth التقريبيّة لـCalibri 11: 8.26 نقطة للحرف، وحشوةُ حرفٍ (وثلاثةٍ في المتوسِّط) */
const width = (s: string, pad: number) =>
  Math.max(...s.split('\n').map((l) => roundN(roundN(((Math.trunc(8.26 * [...l].reduce((n, c) => n + (WIDE.test(c) ? 2 : 1), 0)) + pad) * 9.140625) / 64, 4), 3)))

/** StringHelper::convertToString للعشريّ: الصحيحُ ثمّ كسرُه بأربعة عشر رقمًا معنويًّا (1.005 ← 1.0049999999999999) */
function digits(x: number): string {
  const s = phpStr(x), whole = Math.floor(Math.abs(x)), part = /^0\.(\d+)$/.exec(phpStr(Math.abs(x) - whole))
  return /[^-+0-9.]/.test(s) || !part ? s : `${x < 0 ? '-' : ''}${phpStr(whole)}.${part[1]}`
}
function sheet(rows: Cell[][]): { xml: string; strings: string; quoted: boolean } {
  const table = new Map<string, number>(), widths = Array<number>(14).fill(-1)
  let quoted = false
  const cell = (v: Cell, r: number, i: number) => {
    const ref = `${String.fromCharCode(65 + i)}${r}`, head = r === 1
    if (v === null) return ''
    const shown = 'text' in v ? clean(v.text).replace(/_x005F_(x[0-9A-F]{4}_)/g, '_$1') : 'error' in v ? v.error : 'int' in v ? String(v.int) : digits(v.float)
    widths[i] = Math.max(widths[i], width(shown, head ? 24 : 8))
    if ('error' in v) return `<c r="${ref}" t="e"><v>${esc(v.error)}</v></c>`
    if ('int' in v) return `<c r="${ref}"><v>${v.int}</v></c>`
    if ('float' in v) return `<c r="${ref}"><v>${shown.includes('.') ? shown : `${shown}.0`}</v></c>`
    const text = clean(v.text)
    if (!table.has(text)) table.set(text, table.size)
    const formula = !head && text.length > 1 && text[0] === '='
    quoted ||= formula
    return `<c r="${ref}"${head ? ' s="1"' : formula ? ' s="2"' : ''} t="s"><v>${table.get(text)}</v></c>`
  }
  const body = rows.map((row, k) => `<row r="${k + 1}" spans="1:14">${row.map((v, i) => cell(v, k + 1, i)).join('')}</row>`).join('')
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${phpStr(w)}" bestFit="true" customWidth="true" style="0"/>`).join('')
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main" xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="x14ac" xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac"><sheetPr><outlinePr summaryBelow="1" summaryRight="1"/></sheetPr><dimension ref="A1:N${rows.length}"/><sheetViews><sheetView tabSelected="1" workbookViewId="0" showGridLines="true" showRowColHeaders="1" rightToLeft="true"><pane ySplit="1" activePane="bottomLeft" state="frozen" topLeftCell="A2"/><selection pane="bottomLeft" activeCell="A1" sqref="A1:N1"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="14.4" outlineLevelRow="0" outlineLevelCol="0"/><cols>${cols}</cols><sheetData>${body}</sheetData><printOptions gridLines="false" gridLinesSet="true"/><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="1" orientation="default" scale="100" fitToHeight="1" fitToWidth="1" pageOrder="downThenOver"/></worksheet>`
  const strings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${table.size}">${[...table.keys()].map((s) => `<si><t${/^[ \t\n\r\0\x0B]|[ \t\n\r\0\x0B]$/.test(s) ? ' xml:space="preserve"' : ''}>${esc(s)}</t></si>`).join('')}</sst>`
  return { xml, strings, quoted }
}
/** حاويةُ ZIP: الأجزاءُ وترتيبُها كما في Laravel، والضغطُ والتاريخُ وحدهما يختلفان (zip في reports/xlsx.ts غيرُ مصدَّرة) */
function zip(parts: [string, string][]): Buffer {
  const files: Buffer[] = [], index: Buffer[] = []
  let offset = 0
  for (const [name, body] of parts) {
    const raw = Buffer.from(body, 'utf8'), packed = deflateRawSync(raw), path = Buffer.from(name, 'latin1'), head = Buffer.alloc(26), tail = Buffer.alloc(14)
    head.writeUInt16LE(20, 0); head.writeUInt16LE(8, 4); head.writeUInt16LE(0x21, 8); head.writeUInt32LE(crc32(raw), 10)
    head.writeUInt32LE(packed.length, 14); head.writeUInt32LE(raw.length, 18); head.writeUInt16LE(path.length, 22)
    tail.writeUInt32LE(offset, 10)
    files.push(Buffer.from('PK\x03\x04', 'latin1'), head, path, packed)
    index.push(Buffer.from('PK\x01\x02\x14\0', 'latin1'), head, tail, path)
    offset += 30 + path.length + packed.length
  }
  const directory = Buffer.concat(index), end = Buffer.alloc(22)
  end.write('PK\x05\x06', 0, 'latin1')
  end.writeUInt16LE(parts.length, 8); end.writeUInt16LE(parts.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, directory, end])
}
async function workbook(bid: number, locale: Locale): Promise<Buffer> {
  const say = (s: string) => t(locale, s), yes = (v: unknown) => bound(say(v ? 'نعم' : 'لا'))
  const products = await all(db, 'select p.*, c.name as category from products p left join categories c on c.id = p.category_id where p.business_id = $1 and p.deleted_at is null order by p.id', [bid])
  const float = (v: unknown, places: number): Cell => ({ float: roundN(Number(v ?? 0), places) })
  const { xml, strings, quoted } = sheet([
    HEADERS.map((h) => ({ text: say(h) })),
    ...products.map((p): Cell[] => [
      bound(p.name), bound(p.category ?? ''), explicit(p.sku ?? ''), explicit(p.barcode ?? ''), float(p.price, 3), float(p.cost, 3), { int: Number(p.quantity) }, { int: Number(p.alert_qty) },
      p.tax === null ? null : float(p.tax, 2), float(p.discount, 2), bound(say(p.active ? 'مفعّل' : 'معطّل')), yes(p.tracks_stock ?? true), yes(p.pos_enabled ?? true), yes(p.published ?? true),
    ]),
  ])
  const xf = '<xf xfId="0" fontId="0" quotePrefix="1" numFmtId="0" fillId="0" borderId="0" applyFont="0" applyNumberFormat="0" applyFill="0" applyBorder="0" applyAlignment="0"/>'
  const fill = (name: string, part: string) =>
    name === 'xl/worksheets/sheet1.xml' ? xml
    : name === 'xl/sharedStrings.xml' ? strings
    : part.replaceAll('«title»', esc(say('المنتجات'))).replaceAll('«now»', iso8601(clock())).replace('«xfs»', quoted ? '3' : '2').replace('«quoted»', quoted ? xf : '')
  return zip(PARTS.map(([name, part]) => [name, fill(name, part)]))
}
export const exportXlsx = (ctx: HttpContext) =>
  open(ctx, 'admin.products.export.xlsx', { export: true }, async (e: Entered) => {
    await logActivity(db, { user: e.user as any, http: ctx, impersonator: e.impersonator, wrote: false }, 'report', 'صدّر قائمة المنتجات (Excel)')
    const book = await workbook(e.c.bid, e.c.locale)
    await stampLive(db, e.c.bid)
    ctx.response
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('content-disposition', `attachment; filename=products-${ymd(clock())}.xlsx`)
    return ctx.response.status(200).send(book)
  })
