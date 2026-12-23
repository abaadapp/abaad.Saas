/** C8 — قائمةُ الطلبات وصفحةُ التحصيل: Admin\OrderController::index وcollection */
import { C as R } from '../reports/constants.js'
import { fl, t } from '../reports/php.js'
import { sql } from '../reports/sql.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { Abort, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { C } from './constants.js'
import { only, pagination, queryOf, reading, row, sortParams, type Reading } from './support/ctx.js'
import * as L from './support/orders_list.js'
import { idParam } from '../settings/rows.js'
import { channelLabel } from './support/register.js'
import { isFilled } from './support/php.js'

const PER = 10
const LINKS = R.SALE.LINK_SOURCE
const statusOptions = (C.STATUS.ALL as string[]).map((s) => ({ value: s, label: s }))
const channelOptions = (r: Reading) => [
  ...['website', 'pos', 'unknown'].map((c) => ({ value: c, label: channelLabel(r, c) })),
  { value: LINKS, label: t(r.locale, 'رابط دفع') },
]

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const r = reading(c)
  const q = queryOf(request)
  const period = L.orderPeriod(r, q)
  const sorts = L.isLinks(q) ? L.LINK_SORTS : L.ORDER_SORTS
  const finance = P.allows(c.user, 'finance')
  const shared = {
    filters: {
      ...period.params,
      ...sortParams(q, sorts),
      ...only(q, ['q', 'payment', 'status', 'when', 'channel']),
    },
    period: await period.screen(r, C.EVERYTHING),
    sorts: Object.keys(sorts),
    statusOptions,
    channelOptions: channelOptions(r),
    mayOpenReceipts: finance,
  }
  if (L.isLinks(q)) {
    const totals = await L.linkTotals(r, q)
    const collections = await L.linkPage(r, q, PER)
    return {
      page: 'Admin/Orders/Index',
      props: {
        ...shared,
        orders: [],
        collections,
        collectionTotals: totals,
        pagination: pagination(r, q, totals.count, PER, collections.length),
        totalAmount: 0,
        totalCount: 0,
        cancelledCount: 0,
        websiteCount: 0,
        websiteAmount: 0,
        linkCollections: null,
        mayDelete: false,
      },
    }
  }
  const filter = await L.orderFilter(r, q)
  const sums = (await row(
    r,
    sql`select count(*) as n, coalesce(sum(total) filter (where status <> ${R.STR.CANCELLED}), 0) as amount,
      count(*) filter (where status = ${R.STR.CANCELLED}) as cancelled, count(*) filter (where channel = 'website') as web,
      coalesce(sum(total) filter (where channel = 'website' and status <> ${R.STR.CANCELLED}), 0) as web_amount ${filter}`
  ))!
  const merged = await L.merges(r, q)
  const all = merged ? await L.allPage(r, q, filter, PER) : null
  const orders = all ? all.rows : await L.orderPage(r, q, filter, PER)
  const links = isFilled(q.channel) ? null : await L.linkTotals(r, q)
  return {
    page: 'Admin/Orders/Index',
    props: {
      ...shared,
      orders,
      pagination: pagination(r, q, all?.total ?? sums.n, PER, orders.length),
      totalAmount: fl(sums.amount),
      totalCount: sums.n,
      cancelledCount: sums.cancelled,
      websiteCount: sums.web,
      websiteAmount: fl(sums.web_amount),
      linkCollections: links?.count ? { count: links.count, amount: links.amount } : null,
      withLinks: merged,
      mayDelete: P.isOwner(c.user),
    },
  }
}

export async function collection(c: Ctx): Promise<Reply> {
  const r = reading(c)
  const id = idParam(c.http.params.id)
  const found = await L.linkDetail(r, id)
  if (!found) throw new Abort(404)
  if (found.invoice)
    return {
      to: `${routeUrl('admin.customerInvoices.show', { id: found.invoice.id })}?link=${Number(id)}`,
    }
  return {
    page: 'Admin/Orders/Collection',
    props: { collection: found, mayOpenReceipts: P.allows(c.user, 'finance') },
  }
}
