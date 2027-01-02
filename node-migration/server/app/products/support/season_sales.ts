/** C14 — SeasonSales::report: ما بِيع في موسمٍ من لقطة البند، بقناته ودورته، وكلفتُه من لقطتها ثمّ من بطاقة الصنف */
import { r3, round, ymd } from '../../reports/php.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { SOLD_SQL } from './constants.js'
import { all, first, pool, type Row } from './db.js'
import { current, type Cycle } from './season_cycle.js'

const TOP = 10
const UNDONE_SQL = `is_held = false and status = 'ملغي' and exists (select 1 from journal_entries s join journal_entries r on r.reverses_id = s.id and r.posted = true
  where s.sourceable_type = 'App\\Models\\Order' and s.sourceable_id = orders.id and s.business_id = orders.business_id and s.source = 'مبيعات')`
export const CHANNELS = ['pos', 'website', 'unknown']
type Scope = { season: Row; channel?: string | null; cycle?: Cycle | null }
/** SeasonSales::lines — بنودُ الموسم في طلباتٍ مبيعة */
function lines({ season, channel = null, cycle = null }: Scope): { where: string; params: unknown[] } {
  const params: unknown[] = [season.business_id, season.id]
  const bind = (v: unknown) => `$${params.push(v)}`
  let orders = `select id from orders where business_id = $1 and ${SOLD_SQL}`
  if (channel === 'unknown') orders += ' and channel is null'
  else if (channel) orders += ` and channel = ${bind(channel)}`
  if (cycle) orders += ` and ordered_at::date >= ${bind(ymd(cycle.from))} and ordered_at::date <= ${bind(ymd(cycle.to))}`
  return { where: `i.season_id = $2 and i.order_id in (${orders})`, params }
}
export async function hasSales(q: Queryable, season: Row): Promise<boolean> {
  const { where, params } = lines({ season })
  return (await first(q, `select 1 from order_items i where ${where} limit 1`, params)) !== null
}
type Sum = { product_id: number | null; name: string; channel: string | null; units: number; sales: number; cogs: number }
async function grouped(q: Queryable, cards: Map<number, number>, scope: Scope, by: string[]): Promise<Sum[]> {
  const columns = by.join(', '), key = (r: Row) => by.map((c) => r[c.split('.')[1]] ?? '').join('|')
  const l = lines(scope)
  const rows = await all(
    q,
    `select ${columns}, sum(i.quantity) as units, sum(i.total + coalesce(i.addons_total, 0)) as sales, sum(i.cost * i.quantity) as cost_snapshot,
            sum(case when i.cost > 0 then i.quantity else 0 end) as costed_qty
       from order_items i join orders o on o.id = i.order_id where ${l.where} group by ${columns}`,
    l.params
  )
  // كلفةُ الإضافات بلا الدورة — كما في Laravel
  const a = lines({ ...scope, cycle: null })
  const extras = await all(
    q,
    `select ${columns}, sum(coalesce(x.cost, 0) * x.quantity) as cost from order_item_addons x join order_items i on i.id = x.order_item_id
       join orders o on o.id = i.order_id where ${a.where} group by ${columns}`,
    a.params
  )
  const addon = new Map(extras.map((r) => [key(r), Number(r.cost)]))
  return rows.map((r) => {
    const units = Math.trunc(Number(r.units)), uncosted = units - Math.trunc(Number(r.costed_qty))
    return {
      product_id: r.product_id === null || r.product_id === undefined ? null : Number(r.product_id),
      name: r.name ?? '',
      channel: r.channel ?? null,
      units,
      sales: r3(Number(r.sales)),
      cogs: r3(Number(r.cost_snapshot) + (cards.get(Number(r.product_id ?? 0)) ?? 0) * uncosted + (addon.get(key(r)) ?? 0)),
    }
  })
}
const sum = (rows: Sum[], field: 'sales' | 'cogs' | 'units') => rows.reduce((n, r) => n + r[field], 0)
const byDesc = <A extends { sales: number }>(rows: A[]) => [...rows].sort((a, b) => b.sales - a.sales)
const channelLabel = (c: Ctx, key: string) => c.t(key === 'pos' ? 'نقطة البيع' : key === 'website' ? 'الموقع الإلكتروني' : 'غير محدّدة')

async function channels(c: Ctx, cards: Map<number, number>, season: Row, cycle: Cycle | null) {
  const q = pool(c)
  const groups = new Map<string, Sum[]>()
  for (const r of await grouped(q, cards, { season, cycle }, ['o.channel', 'i.product_id'])) {
    const key = r.channel ?? 'unknown'
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const l = lines({ season, cycle })
  const counts = await all(q, `select o.channel, count(distinct i.order_id) as n from order_items i join orders o on o.id = i.order_id where ${l.where} group by o.channel`, l.params)
  const orders = new Map(counts.map((r) => [r.channel ?? 'unknown', Number(r.n)]))
  return byDesc(
    [...groups].map(([key, rows]) => {
      const sales = r3(sum(rows, 'sales'))
      return { key, label: channelLabel(c, key), sales, orders: orders.get(key) ?? 0, gross_profit: r3(sales - r3(sum(rows, 'cogs'))) }
    })
  )
}
/** ما بِيع من أصناف الموسم في نافذته ولم يُنسب إليه */
async function unattributed(c: Ctx, season: Row, cycle: Cycle | null) {
  const w = cycle ?? current(season)
  const row = await first(
    pool(c),
    `select count(distinct i.order_id) as orders, coalesce(sum(i.quantity), 0) as units from order_items i
      where i.season_id is null and i.product_id in (select sp.product_id from season_product sp join products p on p.id = sp.product_id and p.deleted_at is null where sp.season_id = $2)
        and i.order_id in (select id from orders where business_id = $1 and ${SOLD_SQL} and ordered_at::date >= $3 and ordered_at::date <= $4)`,
    [season.business_id, season.id, ymd(w.from), ymd(w.to)]
  )
  return { orders: Number(row!.orders), units: Math.trunc(Number(row!.units)) }
}
export async function report(c: Ctx, season: Row, channel: string | null, cycle: Cycle | null) {
  const q = pool(c)
  const costs = await all(q, 'select id, cost from products where business_id = $1', [season.business_id])
  const cards = new Map(costs.map((r) => [Number(r.id), Number(r.cost)]))
  const rows = await grouped(q, cards, { season, channel, cycle }, ['i.product_id', 'i.name'])
  const sales = r3(sum(rows, 'sales')), cogs = r3(sum(rows, 'cogs')), profit = r3(sales - cogs)
  const l = lines({ season, channel, cycle })
  const count = await first(q, `select count(distinct i.order_id) as n from order_items i where ${l.where}`, l.params)
  // بنودُ الموسم في طلبٍ أُلغي بعد أن قُيّد بيعُه: بيعٌ رُدَّ، بتعريف الدفتر (reports/ledger.ts). الشروطُ شروطُ `lines` والحالُ معكوسة
  const back = await first(q, `select coalesce(sum(i.total + coalesce(i.addons_total, 0)), 0) as v from order_items i where ${l.where.replace(SOLD_SQL, UNDONE_SQL)}`, l.params)
  const returns = r3(Number(back!.v))
  return {
    summary: { gross_sales: r3(sales + returns), returns, sales, cogs, gross_profit: profit, margin: sales > 0 ? round((profit / sales) * 100, 1) : 0, orders: Number(count!.n), units: sum(rows, 'units') },
    channels: await channels(c, cards, season, cycle),
    top: byDesc(rows).slice(0, TOP).map((r) => ({ product_id: r.product_id, name: r.name, units: r.units, sales: r.sales, gross_profit: r3(r.sales - r.cogs) })),
    unattributed: await unattributed(c, season, cycle),
    channel,
  }
}
