/** C2 — Reports: قائمةُ التقارير وصلاحيّاتُها وفتراتُها، وبناءُ التقرير من الرابط كما يفعل المتحكّمان (الشاشة والتنزيل). */
import { C } from './constants.js'
import { startOfMonth, ymd } from './php.js'
import { type Ctx } from './context.js'
import { Period, rangeOf, type Query } from './period.js'
import type { Filters, Report } from './common.js'
import * as RD from './report_data.js'

export type Key = keyof typeof C.PERIODS | 'inventory' | 'seasons' | 'branchesWeekly'
const PERIODS = C.PERIODS as Record<string, string>
/** المرشِّحاتُ التي تقرؤها كلُّ شاشة من الرابط (ReportPageController) */
export const FILTERS: Record<string, string[]> = {
  profit: ['branch_id'],
  branches: [],
  branchesWeekly: ['week'],
  transfers: ['branch_id', 'status'],
  costs: ['branch_id', 'category'],
  finance: ['method', 'type', 'q'],
  expenses: ['type', 'status'],
  bank: ['match_status'],
  orders: ['status', 'branch_id', 'payment_method', 'fulfillment'],
  addons: ['branch_id', 'channel'],
  products: ['category_id'],
  inventory: ['category_id', 'below'],
  purchases: ['status', 'supplier_id'],
  suppliers: [],
  activity: ['user_id', 'action'],
  marketing: [],
  seasons: ['status'],
  stocktake: ['branch_id', 'reason'],
  payments: [],
  vat: [],
  staff: [],
  customers: [],
  waste: ['branch_id', 'category_id', 'product_id', 'reason'],
}
export const DATA: Record<string, (c: Ctx, f: Filters) => Promise<Report>> = {
  vat: RD.vat,
  payments: RD.payments,
  staff: RD.staff,
  customers: RD.customers,
  waste: RD.waste,
  finance: RD.finance,
  expenses: RD.expenses,
  costs: RD.costs,
  profit: RD.profit,
  branches: RD.branches,
  branchesWeekly: RD.branchesWeekly,
  transfers: RD.transfers,
  bank: RD.bank,
  orders: RD.orders,
  addons: RD.addons,
  products: RD.products,
  inventory: RD.inventory,
  purchases: RD.purchases,
  suppliers: RD.suppliers,
  activity: RD.activity,
  stocktake: RD.stocktake,
  seasons: RD.seasons,
  marketing: RD.marketing,
}
/** Reports::period — null لتقريرٍ بلا فترة */
export function periodFor(c: Ctx, key: string, query: Query): Period | null {
  const def = PERIODS[key]
  const e = { now: c.now, locale: c.locale }
  if (def === undefined) return null
  if (def !== 'dates') return Period.fromQuery(e, query, def)
  const fallback = Period.custom(e, ymd(startOfMonth(c.now)), ymd(c.now))
  const p = Period.fromQuery(e, query, fallback, ['dates'])
  return p.preset && p.start === null ? fallback : p
}
export function filtersFor(c: Ctx, key: string, query: Query): Filters {
  const p = periodFor(c, key, query)
  const f: Filters =
    PERIODS[key] === 'dates'
      ? { from: p!.fromDate(), to: p!.toDate() }
      : p
        ? { ...p.params }
        : { range: rangeOf(query.range) }
  for (const k of FILTERS[key])
    f[k] = typeof query[k] === 'string' && query[k] !== '' ? query[k] : null
  f._period = p
  return f
}
export const build = (c: Ctx, key: string, query: Query): Promise<Report> =>
  DATA[key](c, filtersFor(c, key, query))

export const capabilities = (key: string) => ({
  presets: PERIODS[key] === 'dates' ? ['today', 'week', 'month', 'year'] : C.RANGES,
  yesterday: true,
  previous_week: true,
  previous_month: true,
  previous_year: true,
  month: true,
  month_range: true,
  year: true,
  custom: true,
  all: true,
})
export const periodProp = (c: Ctx, key: string, p: Period) => p.screen(c, capabilities(key))
