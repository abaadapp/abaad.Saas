/**
 * C2 — وصلُ صفوف روابط الدفع بالمولَّد من Laravel (C15: server/app/pdf/generated، وهو ما يستعمله C6). يضعه c2/hooks.py في server/start/links_c2.ts:
 * لا يُودَع هناك من هذا الفرع لأنّ ما يستورده في فرع C15.
 */
import { usePaidLinks, type LinkRow, type SaleRow } from '../app/reports/payment_links.js'
import type { Ctx } from '../app/reports/context.js'
import type { Query } from '../app/reports/period.js'
import '../app/pdf/generated/models.js'
import { AllSalesList } from '../app/pdf/generated/classes/AllSalesList.js'
import { PaidLinksList } from '../app/pdf/generated/classes/PaidLinksList.js'
import { User } from '../app/pdf/generated/classes/User.js'
import { each, fromJs, toJs } from '../app/pdf/runtime/core.js'
import { ctx, withCtx } from '../app/pdf/runtime/ctx.js'
import { Req } from '../app/pdf/runtime/request.js'

/** يشغّل المولَّد بقارئ C2: المستخدمُ واللغةُ والآن، وفرعُ الشريط في الجلسة */
function inside<A>(c: Ctx, query: Query, branch: number | null, run: (r: Req) => Promise<A>) {
  const request = new Req(fromJs(query))
  const session = new Map<string, any>(branch === null ? [] : [['current_branch', branch]])
  const scope = { db: c.db as any, locale: c.locale, now: c.now, baseUrl: '', request, session }
  return withCtx(scope, async () => {
    ctx().user = c.user === null ? null : await User.query().find(c.user.id)
    return run(request)
  })
}
const linkRow = (row: any): LinkRow => ({
  ...toJs(row),
  kind: 'link',
  branchCell: AllSalesList.branchCell(row),
  handoverCell: AllSalesList.handoverCell(row),
})
const rowsOf = (found: any) => [...each(found)].map(([, row]) => row)

usePaidLinks({
  totals: (c, query, branch) =>
    inside(c, query, branch, async (r) => {
      const all = toJs(await PaidLinksList.totals(r))
      return {
        count: all.count,
        amount: all.amount,
        onInvoices: all.on_invoices.amount,
        standalone: all.standalone.amount,
      }
    }),
  links: (c, query, branch) =>
    inside(c, query, branch, async (r) => rowsOf(await PaidLinksList.rows(r)).map(linkRow)),
  sales: (c, query, branch) =>
    inside(c, query, branch, async (r) =>
      rowsOf(await AllSalesList.rows(r)).map(
        (row): SaleRow =>
          row.get('kind') === 'link' ? linkRow(row) : { kind: 'order', id: row.get('id') }
      )
    ),
})
