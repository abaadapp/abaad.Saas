/** ورقةُ تقرير المبيعات تقول ما تقوله شاشتُه وملفّاها: المؤشّراتُ والمنحنى ووسائلُ الدفع من reports/sales.ts نفسِه، والورقةُ من القالب المولَّد */
import { periodFor } from '../../reports/reports.js'
import type { Query } from '../../reports/period.js'
import * as Sales from '../../reports/sales.js'
import * as R from '../runtime/core.js'
import { clock, ctx } from '../runtime/ctx.js'

export async function salesPaper($report: any, bid: any): Promise<{ stats: any; series: any; payments: any }> {
  const x = ctx(), query = R.toJs(x.request.q) as Query & { channel?: any; boutique?: any }
  const c = { db: x.db as any, bid: Number(bid), locale: x.locale as any, user: x.user ? { ...x.user.attributes } : null, now: Math.floor(clock() / 1000) * 1000, cap: 500 } as any
  const p = periodFor(c, 'sales', query)!, branch = R.at($report, 'branchId') ?? null
  const report = await Sales.salesReport(c, p, query.channel, query.boutique, { branch: branch === null ? null : Number(branch), name: String(R.at($report, 'branchName')) } as any)
  return {
    stats: R.fromJs(Sales.rowsFor(c, report)),
    series: R.fromJs(report.salesSeries),
    payments: report.boutique === null ? R.fromJs(await Sales.paymentBreakdown(c, p, report.channel, report.branchId)) : null,
  }
}
