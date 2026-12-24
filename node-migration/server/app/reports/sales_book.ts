/** C2 — تقريرُ المبيعات ورقةَ Excel (ReportExportController::xlsx): أرقامُ الشاشة نفسِها في أربعة أقسام. */
import type { Ctx } from './context.js'
import { baseCurrency } from './money.js'
import type { Period } from './period.js'
import { r3, stamp, t } from './php.js'
import { PlainBook, type Value } from './plain_book.js'
import { channelLabel } from './report_data.js'
import * as Sales from './sales.js'

const [BLACK, GREY, WHITE] = ['111111', 'F0F0EE', 'FFFFFF']

export async function salesBook(
  c: Ctx,
  p: Period,
  report: Awaited<ReturnType<typeof Sales.salesReport>>,
  business: string
): Promise<Buffer> {
  const say = (text: string) => t(c.locale, text)
  const currency = await baseCurrency(c)
  const heading = say('تقرير المبيعات')
  const book = new PlainBook(heading)
  const money: [number, number][] = []
  let row = 5

  const section = (text: string) => {
    book
      .set(1, row, text)
      .merge(row, 1, 3)
      .style(row, 1, 1, { bold: true })
      .style(row, 1, 1, { size: 12 })
      .style(row, 1, 1, { color: WHITE })
      .style(row, 1, 3, { fill: BLACK })
      .style(row, 1, 3, { align: 'right' })
    row++
  }
  const heads = (labels: string[]) => {
    labels.forEach((label, i) => book.set(i + 1, row, label))
    book.style(row, 1, labels.length, { bold: true }).style(row, 1, labels.length, { fill: GREY })
    row++
  }
  const line = (cells: Value[], moneyAt: number | null) => {
    cells.forEach((value, i) => book.set(i + 1, row, value))
    if (moneyAt !== null) money.push([moneyAt, row])
    row++
  }
  const moneyHead = (label: string) => `${say(label)} (${currency.code})`
  const real = (value: number): Value => ({ float: r3(value) })
  const whole = (value: number): Value => ({ int: value })

  book
    .set(1, 1, business)
    .style(1, 1, 1, { bold: true })
    .style(1, 1, 1, { size: 14 })
    .set(1, 2, `${heading} — ${stamp(c.now).slice(0, 16)}`)
    .set(1, 3, `${say('الفرع')}: ${report.branchName}`)
    .set(1, 4, `${say('الفترة')}: ${p.label()}`)
    .style(4, 1, 1, { bold: true })
  const channel = report.channel === null ? say('كل القنوات') : channelLabel(c, report.channel)
  line([`${say('القناة')}: ${channel}`], null)
  if (report.boutiques.length) line([`${say('نطاق التقرير')}: ${report.boutiqueLabel}`], null)
  row++

  section(say('المؤشرات الرئيسية'))
  heads([say('المؤشر'), say('القيمة')])
  for (const x of Sales.rowsFor(c, report))
    line([x.label, x.money ? real(x.value) : whole(x.value)], x.money ? 2 : null)
  row++

  const series = report.salesSeries
  section(`${say('المبيعات')} — ${p.label()}`)
  heads([say('الفترة'), moneyHead('المبيعات'), say('عدد الطلبات')])
  series.full.forEach((label, i) => {
    const value = series.data[i]
    if (value !== null) line([label, real(value), whole(series.counts[i] ?? 0)], 2)
  })
  row++

  section(say('توزيع وسائل الدفع'))
  if (report.boutique !== null) line([say('لا يُنسب إلى بوتيك: الدفع يُسجَّل على الطلب كاملًا.')], null)
  heads([say('الوسيلة'), moneyHead('الإجمالي'), say('عدد العمليات')])
  if (report.boutique === null)
    for (const x of await Sales.paymentBreakdown(c, p, report.channel, report.branchId))
      line([x.name, real(x.total), whole(x.count)], 2)
  row++

  section(say('الأكثر مبيعًا'))
  heads([say('المنتج'), say('القسم'), say('المُباع'), moneyHead('الإيراد')])
  for (const x of report.topSellingProducts)
    line([x.name, x.cat, whole(x.sold), real(x.revenue)], 4)

  const { decimals } = currency
  const format = decimals > 0 ? '#,##0.' + '0'.repeat(decimals) : '#,##0'
  for (const [col, at] of money) book.style(at, col, col, { format })
  return book.bytes(c.now)
}
