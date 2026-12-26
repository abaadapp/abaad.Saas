/**
 * C13 — ‎App\Support\Archive\Book‎: مصنّفُ الأرشيف كما يكتبه PhpSpreadsheet. أجزاءُ XML مطابقةٌ بايتًا بايتًا (c15/archive_book.mjs)، والحاوية (zip) تختلف بالضغط والتاريخ وحدهما.
 * الأجزاءُ الثابتة من book_parts.ts (مولَّدة: php c15/archive_book.php --parts).
 */
import { writeFileSync } from 'node:fs'
import { bindText, errorCode, excelFloat, text as cellText } from '../../../products/support/sheet/cell.js'
import { zip } from '../../../orders/support/workbook.js'
import { strWidth, column } from '../../../reports/xlsx.js'
import { str } from '../../../core/validation/php.js'
import { Carbon } from '../runtime/carbon.js'
import { RuntimeException } from '../runtime/facades.js'
import { __, number_format, round } from '../runtime/lib.js'
import { m, s } from '../runtime/core.js'
import { PARTS } from './book_parts.js'

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ooxml = (x: string) => x.replace(/_(x[0-9A-F]{4}_)/g, '_x005F_$1').replace(/[\0-\x08\x0B\x0C\x0E-\x1F]/g, (c) => `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`)
const trimmed = (x: string) => x.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
/** Font::calculateColumnWidth التقريبيّ لـCalibri بمقاسه، وحشوةٌ بعرض «n» */
const width = (x: string, size = 11) => {
  const px = (n: number) => Math.trunc((Math.trunc(8.26 * n) * size) / 11)
  return Math.round((((Math.max(...x.split('\n').map((l) => px(strWidth(l)))) + px(1)) * 9.140625) / 64) * 1000) / 1000
}
const kind = (v: any): string => (v && typeof v === 'object' ? String(v.constructor.fqcn ?? '') : '')

export class Book {
  static fqcn = 'App\\Support\\Archive\\Book'
  static MAX_ROWS = 100_000
  private strings = new Map<string, number>()
  private widths: number[] = []
  private body: string[] = []
  private at = 1
  private rows = 0
  private first = 0
  private columns = 0
  private money = new Set<number>()
  /** ترتيبُ الأنماط كما تُنشأ: المقتبسُ يُنشأ عند أوّل نصٍّ يبدأ بـ«=» */
  private quoteAt: 'caption' | 'rows' | null = null
  private constructor(private title: string, private rtl: boolean) {}

  static start(title: any, rtl: any = true) { return new Book(Book.tabName(title), Boolean(rtl)) }
  static columnLetter(i: any) { return column(Number(i)) || 'A' }
  static tabName(title: any) { return [...(trimmed(s(title).replace(/[\\/?*[\]:]/g, '-')) || 'Sheet')].slice(0, 31).join('') }

  private grow(x: number, shown: string, size = 11) { this.widths[x] = Math.max(this.widths[x] ?? -1, width(shown, size)) }
  private text(x: number, v: string, style: string, size = 11): string {
    const quote = v.length > 1 && v[0] === '='
    if (quote && style === '') this.quoteAt ??= this.first ? 'rows' : 'caption'
    this.grow(x, v, size)
    if (!this.strings.has(v)) this.strings.set(v, this.strings.size)
    const st = quote && style === '' ? '«quote»' : style
    return `<c r="${column(x + 1)}${this.at}"${st ? ` s="${st}"` : ''} t="s"><v>${this.strings.get(v)}</v></c>`
  }
  /** خليّةٌ يربطها DefaultValueBinder */
  private bound(x: number, v: any, style: string, size = 11): string {
    if (v === null || v === undefined || v === '') return ''
    if (typeof v === 'number') { this.grow(x, String(v), size); return `<c r="${column(x + 1)}${this.at}"${style ? ` s="${style}"` : ''}><v>${v}</v></c>` }
    const raw = s(v)
    if (raw.length > 1 && raw[0] === '=') return this.text(x, cellText(raw), style, size)
    const b = bindText(raw)
    if (typeof b === 'string' && b[0] === '#' && errorCode(b) === b) { this.grow(x, b, size); return `<c r="${column(x + 1)}${this.at}"${style ? ` s="${style}"` : ''} t="e"><v>${b}</v></c>` }
    if (typeof b === 'string') return this.text(x, b, style, size)
    const shown = str(b as never)
    this.grow(x, shown, size)
    return `<c r="${column(x + 1)}${this.at}"${style ? ` s="${style}"` : ''}><v>${/[.eE]/.test(raw) ? excelFloat(Number(raw)) : shown}</v></c>`
  }
  private push(cells: string) { if (cells) this.body.push(`<row r="${this.at}" spans="1:«n»">${cells}</row>`); this.at++ }

  caption(lines: any): this {
    let i = 0
    for (const [, v] of lines) { this.push(this.bound(0, v, i === 0 ? '«bold»' : '', i === 0 ? 14 : 11)); i++ }
    this.at++
    return this
  }
  head(columns: any): this {
    const names = [...columns].map(([, v]) => v)
    this.columns = names.length
    this.push(names.map((v, x) => this.bound(x, v, '«head»')).join(''))
    this.first = this.at
    return this
  }
  row(cells: any): this {
    if (this.rows >= Book.MAX_ROWS) throw new RuntimeException(s(__('تجاوزت ورقةٌ في الأرشيف :max صفًّا — الفترةُ أكبر من أن تُكتب في ملفٍّ واحد.', m(['max', Book.MAX_ROWS]))))
    this.push([...cells].map(([, v]: any, x: number) => {
      const k = kind(v)
      if (k.endsWith('\\Text')) return s(v.value) === '' ? '' : this.text(x, cellText(s(v.value)), '')
      if (k.endsWith('\\Amount')) {
        const n = Number(round(v.value, 3))
        this.money.add(x)
        this.grow(x, s(number_format(n, 3)))
        return `<c r="${column(x + 1)}${this.at}" s="«money»"><v>${excelFloat(n)}</v></c>`
      }
      return this.bound(x, v, '')
    }).join(''))
    this.rows++
    return this
  }
  rowCount() { return this.rows }
  close() { this.strings.clear(); this.body = [] }

  saveTo(path: any): void { writeFileSync(s(path), this.bytes()) }
  bytes(): Buffer {
    const last = this.at - 1, end = column(this.columns)
    const order = ['', ...(this.quoteAt === 'caption' ? ['quote'] : []), 'bold', 'head', ...(this.quoteAt === 'rows' ? ['quote'] : []), ...(this.money.size ? ['money'] : [])]
    const index = (k: string) => String(order.indexOf(k)), xf = (font: number, fmt: number, fill: number, extra = '', body = '') => `<xf xfId="0" fontId="${font}"${extra} numFmtId="${fmt}" fillId="${fill}" borderId="0" applyFont="${font ? 1 : 0}" applyNumberFormat="${fmt ? 1 : 0}" applyFill="${fill ? 1 : 0}" applyBorder="0" applyAlignment="${body ? 1 : 0}"${body ? `>${body}</xf>` : '/>'}`
    const XF: Record<string, string> = {
      '': xf(0, 0, 0), quote: xf(0, 0, 0, ' quotePrefix="1"'), bold: xf(1, 0, 0), money: xf(0, 164, 0),
      head: xf(2, 0, 2, '', `<alignment horizontal="${this.rtl ? 'right' : 'left'}" vertical="bottom" textRotation="0" wrapText="false" shrinkToFit="false"/>`),
    }
    // ما اختير آخرًا: مدى آخر عمودٍ ماليّ، أو صفُّ الترويسة
    const lastMoney = [...this.money].at(-1), selected = lastMoney === undefined ? `A${this.first - 1}:${end}${this.first - 1}` : `${column(lastMoney + 1)}${this.first}:${column(lastMoney + 1)}${last}`
    const fill: Record<string, string> = {
      title: esc(this.title), now: `${Carbon.now().format('Y-m-d\\TH:i:sP')}`, dimension: `A1:${end}${last}`, rtl: this.rtl ? ' rightToLeft="true"' : '',
      split: String(this.first - 1), first: String(this.first), active: selected.split(':')[0], selected,
      cols: Array.from({ length: this.columns }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${this.widths[i] ?? -1}" bestFit="true" customWidth="true" style="0"/>`).join(''),
      rows: this.body.join('').replace(/«(quote|bold|head|money)»/g, (_, k) => index(k)).replaceAll('«n»', String(this.columns)),
      strings: `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${this.strings.size}">${[...this.strings.keys()].map((x) => `<si><t${x !== trimmed(x) ? ' xml:space="preserve"' : ''}>${esc(ooxml(x))}</t></si>`).join('')}</sst>`,
      numfmts: this.money.size ? '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.000"/></numFmts>' : '<numFmts count="0"/>',
      xfs: `<cellXfs count="${order.length}">${order.map((k) => XF[k]).join('')}</cellXfs>`,
    }
    return zip(PARTS.map(([name, xml]): [string, string] => [name, xml.replace(/«(\w+)»/g, (_, k) => fill[k])]))
  }
}
