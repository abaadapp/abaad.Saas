/** C2 — ReportColumns والملفّ النصّيّ: أعمدةُ كلّ تقرير وبطاقاتُه كما تُكتب في الملفّات، وfputcsv بايتًا بايتًا. */
import { C } from './constants.js'
import { float14 } from '../t3/money.js'
import { fl, numberFormat, stamp, t, ymd } from './php.js'
import type { Ctx } from './context.js'
import { rangeOf, type Period } from './period.js'
import type { Report } from './common.js'
import { Workbook, type Kind } from './xlsx.js'

type Col = readonly [string, string, string]
/**
 * تسميةٌ واحدةٌ للمبيعات في الملفّ كما في اللوحة والشاشة: «إجمالي المبيعات» ما بِيع قبل ما رُدَّ وأُلغي،
 * و«صافي المبيعات» ما بقي بعده. ومفتاحُ `sales` في تقرير الأرباح هو الصافي، فيُسمّى باسمه، وقبله الإجماليُّ وما رُدَّ.
 * الثوابتُ المولَّدة تبقى مطابقةً لأصلها؛ التسميةُ تُصحَّح هنا.
 */
const NET_SALES = 'صافي المبيعات'
/** تقريرا الطلبات والموظّفين يجمعان الطلباتِ القائمةَ وحدَها: اسمُه غيرُ اسم «ما بِيع» قبل ما أُلغي */
const STANDING = 'مبيعات الطلبات السارية'
const named = (r: string, cols: Col[]): Col[] =>
  r === 'profit' || r === 'seasons' ? cols.map((x) => (x[0] === 'sales' ? ([x[0], NET_SALES, x[2]] as Col) : x)) : cols
/** والورقةُ (PDF) تقرأ هذين بعينهما: pdf/generated/classes/ReportColumns.ts */
export const MAP = Object.fromEntries(
  Object.entries(C.COLUMNS as unknown as Record<string, Col[]>).map(([r, cols]) => [
    r,
    named(r, cols),
  ])
) as Record<string, Col[]>
const SECTIONS = C.SECTIONS as unknown as Record<string, Record<string, Col[]>>
type CardRow = [string, string, string, [string, string, string]?]
export const CARDS = Object.fromEntries(
  Object.entries(C.CARDS as unknown as Record<string, CardRow[]>).map(([r, rows]) => [
    r,
    r === 'profit' || r === 'seasons'
      ? rows.flatMap((x): CardRow[] =>
          x[0] === 'sales'
            ? [
                ['gross_sales', 'إجمالي المبيعات', 'money'],
                ['returns', 'مرتجعات وإلغاءات', 'money'],
                ['sales', NET_SALES, 'money'],
              ]
            : [x]
        )
      : r === 'orders' || r === 'staff'
        ? rows.map((x): CardRow => (x[0] === 'total' ? [x[0], STANDING, x[2]] : x))
        : rows,
  ])
) as Record<string, CardRow[]>
export const has = (r: string) => Object.hasOwn(MAP, r)
export const sectioned = (r: string) => Object.hasOwn(SECTIONS, r)
/** (string) على قيمةٍ كما تكتبها PHP */
export const text = (v: unknown): string =>
  v === null || v === undefined || v === false
    ? ''
    : v === true
      ? '1'
      : typeof v === 'number'
        ? float14(v)
        : String(v)
const write = (cols: Col[], row: Record<string, any>, dash: readonly string[] = []) =>
  cols.map(([key, , kind]) => {
    const v = row[key] ?? null
    if (kind === 'money' || kind === 'number')
      return v === null ? (dash.includes(key) ? '—' : 0) : v
    return v === null || v === '' ? '—' : text(v)
  })
const labels = (c: Ctx, cols: Col[]) => cols.map((x) => t(c.locale, x[1]))
export const headings = (c: Ctx, r: string) => labels(c, MAP[r])
export const cells = (r: string, row: Record<string, any>) =>
  write(MAP[r], row, (C.DASH_WHEN_NULL as Record<string, readonly string[]>)[r])

export function cards(
  c: Ctx,
  r: string,
  summary: Record<string, any>,
  money: (v: number) => string
): { label: string; value: string }[] {
  const readable = (v: any, kind: string) =>
    v === null || v === ''
      ? '—'
      : kind === 'money'
        ? money(fl(v))
        : kind === 'number'
          ? numberFormat(fl(v), 0)
          : kind === 'percent'
            ? numberFormat(fl(v), 1) + '%'
            : text(v)
  const out = []
  for (const [key, label, kind, more] of CARDS[r] ?? []) {
    if (
      !(key in summary) ||
      (summary[key] === null &&
        ((C.WHEN_SET as Record<string, readonly string[]>)[r] ?? []).includes(key))
    )
      continue
    let value = readable(summary[key], kind)
    if (value !== '—' && more && more[0] in summary)
      value += more[2] + readable(summary[more[0]], more[1])
    out.push({ label: t(c.locale, label), value })
  }
  return out
}
export const title = (c: Ctx, r: string) =>
  t(c.locale, C.REPORTS.find((x) => x.key === r)?.title ?? 'تقرير')

// ── fputcsv(escape: '') وBOM
const field = (v: unknown) => {
  const s = text(v)
  return /[,"\n\r\t ]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
export const csv = (lines: unknown[][]): string =>
  '\uFEFF' + lines.map((l) => l.map(field).join(',') + '\n').join('')

/** سطورُ ملفّ CSV لتقرير (ReportDownloadController::csv) */
export function csvLines(
  c: Ctx,
  r: string,
  period: string,
  data: Report,
  money: (v: number) => string
): unknown[][] {
  const lines: unknown[][] = [[title(c, r), period]]
  for (const line of headLines(c, data)) lines.push([line])
  lines.push([])
  for (const x of cards(c, r, data.summary ?? {}, money)) lines.push([x.label, x.value])
  if (sectioned(r)) {
    for (const [name, cols] of Object.entries(SECTIONS[r])) {
      if (!(name in data.sections)) continue
      lines.push([], [`— ${t(c.locale, name)} —`], labels(c, cols))
      for (const row of data.sections[name]) lines.push(write(cols, row))
    }
  } else {
    lines.push([], headings(c, r))
    for (const row of data.rows ?? []) lines.push(cells(r, row))
  }
  return lines
}
/** سطورُ رأس الملفّ: ما اختير من المرشِّحات ثمّ ملاحظةُ التقرير */
function headLines(c: Ctx, data: Report): string[] {
  const chosen = Array.isArray(data.activeFilters ?? []) ? {} : data.activeFilters
  const lines = Object.entries(chosen).map(([k, v]) => `${k}: ${t(c.locale, String(v))}`)
  return data.note ? [...lines, data.note] : lines
}
const excelColumns = (c: Ctx, cols: Col[]) =>
  cols.map(([, label, kind]) => ({
    label: t(c.locale, label),
    kind: (kind === 'money' || kind === 'number' ? kind : 'auto') as Kind,
  }))

/** ملفّ Excel لتقرير (ReportDownloadController::xlsx وsectionedXlsx) */
export async function reportWorkbook(
  c: Ctx,
  r: string,
  period: string,
  data: Report,
  business: string,
  money: (v: number) => string
): Promise<Workbook> {
  const l = c.locale
  if (sectioned(r)) {
    let book: Workbook | null = null
    for (const [name, cols] of Object.entries(SECTIONS[r])) {
      const section = t(l, name)
      book = book ? book.sheet(section) : await Workbook.blank(c, section)
      book
        .line(business, { bold: true, size: 14 })
        .line(`${title(c, r)} — ${section}`)
        .line(`${t(l, 'المدّة')}: ${period}`, { bold: true })
        .gap()
        .table(excelColumns(c, cols))
      for (const row of data.sections[name]) book.row(write(cols, row))
      book.endTable()
    }
    return book!
  }
  const book = await Workbook.blank(c, title(c, r)).then((found) =>
    found
      .line(business, { bold: true, size: 14 })
      .line(`${title(c, r)} — ${stamp(c.now).slice(0, 16)}`)
      .line(`${t(l, 'الفترة')}: ${period}`, { bold: true })
  )
  for (const line of headLines(c, data)) book.line(line)
  book.gap()
  for (const x of cards(c, r, data.summary ?? {}, money)) book.pair(x.label, x.value)
  book.gap().table(excelColumns(c, MAP[r]))
  for (const row of data.rows ?? []) book.row(cells(r, row))
  return book.endTable()
}
/** Workbook::filename — الأجزاءُ هنا لاتينيّةٌ دائمًا (مفاتيح التقارير وتواريخ) */
export function filename(base: string, parts: string[], ext: string): string {
  const clean = (s: string) => s.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '')
  return (
    ([base, ...parts]
      .map(clean)
      .filter((p) => p !== '')
      .join('-') || 'export') +
    '.' +
    ext
  )
}
export const reportFile = (c: Ctx, r: string, p: Period | null, range: unknown, ext: string) =>
  // تقريرٌ بلا فترة: `range` كما في الرابط، وتقريرُ الأقسام لا يُطبَّع له فيبقى «all» حين يغيب
  filename(
    'report-' + r,
    p
      ? [...p.fileParts(), ...(p.preset ? [ymd(c.now)] : [])]
      : [sectioned(r) ? (typeof range === 'string' ? range : 'all') : rangeOf(range), ymd(c.now)],
    ext
  )
