/** C2 — SeasonSales::summaries وحالةُ الموسم (Seasons::status + SeasonCycle + Hijri أمّ القرى). */
import {
  addDays,
  at,
  D,
  DAY,
  daysIn,
  fl,
  int,
  M,
  parse,
  r3,
  round,
  startOfDay,
  Y,
  type T,
} from './php.js'
import { q, type Ctx } from './context.js'
import { sql, type Row } from './sql.js'
import { SOLD } from './ledger.js'
import { C } from './constants.js'

export type SeasonSum = {
  sales: number
  /** ما بِيع قبل ما أُلغي بعد قيده، وما أُلغي — و`sales` صافيهما (بنودُ الطلبات القائمة) */
  gross_sales: number
  returns: number
  cogs: number
  gross_profit: number
  margin: number
  orders: number
  units: number
}
export async function summaries(c: Ctx): Promise<Map<number, SeasonSum>> {
  const orders = sql`select id from orders where business_id = ${c.bid}${SOLD}`
  const cond = sql`order_items.season_id is not null and order_items.order_id in (${orders})`
  const rows = await q(
    c,
    sql`select order_items.season_id as season_id, order_items.product_id as product_id, SUM(order_items.quantity) as units,
    SUM(order_items.total + COALESCE(order_items.addons_total, 0)) as sales, SUM(order_items.cost * order_items.quantity) as cost_snapshot,
    SUM(CASE WHEN order_items.cost > 0 THEN order_items.quantity ELSE 0 END) as costed_qty
    from order_items
    where ${cond}
    group by order_items.season_id, order_items.product_id`
  )
  const addon = new Map(
    await q(
      c,
      sql`select order_items.season_id as season_id, order_items.product_id as product_id, SUM(COALESCE(order_item_addons.cost,
    0) * order_item_addons.quantity) as cost
    from order_item_addons
    inner join order_items on order_items.id = order_item_addons.order_item_id
    where order_items.id in (select order_items.id from order_items where ${cond})
    group by order_items.season_id, order_items.product_id`
    ).then((found) => found.map((r) => [`${r.season_id}|${r.product_id ?? ''}`, fl(r.cost)]))
  )
  const counts = new Map(
    await q(
      c,
      sql`select order_items.season_id as season_id, COUNT(DISTINCT order_items.order_id) as n
    from order_items
    where ${cond}
    group by order_items.season_id`
    ).then((found) => found.map((r) => [r.season_id, r.n]))
  )
  // بنودُ موسمٍ في طلبٍ أُلغي بعد أن قُيّد بيعُه: بيعٌ رُدَّ، بتعريف الدفتر نفسِه (reports/ledger.ts). وما لم يُقيَّد بيعُه لا يُعدّ
  const undone = new Map(
    await q(
      c,
      sql`select order_items.season_id as season_id, SUM(order_items.total + COALESCE(order_items.addons_total, 0)) as v
    from order_items
    inner join orders as o on o.id = order_items.order_id
    where order_items.season_id is not null and o.business_id = ${c.bid} and o.is_held = false and o.status = ${C.STR.CANCELLED}
    and exists (select 1 from journal_entries as s inner join journal_entries as r on r.reverses_id = s.id and r.posted = true
      where s.sourceable_type = ${C.CLASS.Order} and s.sourceable_id = o.id and s.business_id = o.business_id and s.source = 'مبيعات')
    group by order_items.season_id`
    ).then((found) => found.map((r) => [r.season_id, r3(fl(r.v))]))
  )
  const cards = new Map(
    await q(c, sql`select cost, id from products where business_id = ${c.bid}`).then((found) =>
      found.map((r) => [r.id, fl(r.cost)])
    )
  )
  const out = new Map<number, { sales: number; cogs: number; units: number }>()
  for (const r of rows) {
    const v = out.get(r.season_id) ?? { sales: 0, cogs: 0, units: 0 }
    v.sales += r3(fl(r.sales))
    v.cogs += r3(
      fl(r.cost_snapshot) +
        (cards.get(r.product_id ?? 0) ?? 0) * (int(r.units) - int(r.costed_qty)) +
        (addon.get(`${r.season_id}|${r.product_id ?? ''}`) ?? 0)
    )
    v.units += int(r.units)
    out.set(r.season_id, v)
  }
  return new Map(
    [...out].map(([id, v]) => {
      const sales = r3(v.sales)
      const cogs = r3(v.cogs)
      const profit = r3(sales - cogs)
      return [
        id,
        {
          sales,
          gross_sales: r3(sales + (undone.get(id) ?? 0)),
          returns: undone.get(id) ?? 0,
          cogs,
          gross_profit: profit,
          margin: sales > 0 ? round((profit / sales) * 100, 1) : 0,
          orders: counts.get(id) ?? 0,
          units: v.units,
        },
      ]
    })
  )
}

// ── الهجريّ (أمّ القرى) من ICU نفسِها. PHP يقرؤها بـIntlCalendar وNode بـIntl
const HIJRI = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})
export function fromGregorian(x: T): { year: number; month: number; day: number } {
  const p = Object.fromEntries(
    HIJRI.formatToParts(new Date(startOfDay(x))).map((q0) => [q0.type, q0.value])
  )
  return { year: Number.parseInt(p.year), month: Number(p.month), day: Number(p.day) }
}
/** أوّلُ الشهر الهجريّ: تقديرٌ فلكيّ ثمّ تصحيحٌ بالقراءة العكسيّة */
function firstOf(year: number, month: number): T {
  let g = addDays(at(622, 7, 16), Math.round(((year - 1) * 12 + month - 1) * 29.530588))
  for (let i = 0; i < 40; i++) {
    const h = fromGregorian(g)
    const off = (h.year - year) * 12 + h.month - month
    if (off === 0) return g - (h.day - 1) * DAY
    g -= off * 29 * DAY
  }
  throw new Error('hijri: no convergence')
}
export function toGregorian(year: number, month: number, day: number): T {
  const first = firstOf(year, month)
  const next = month === 12 ? firstOf(year + 1, 1) : firstOf(year, month + 1)
  return first + (Math.min(day, Math.round((next - first) / DAY)) - 1) * DAY
}

type Win = { from: T; to: T }
function cycleOf(s: Row, year: number, hijri: boolean): Win | null {
  const fix = (typeof s.cycle_overrides === 'string' ? JSON.parse(s.cycle_overrides) : null)?.[
    String(year)
  ]
  if ((fix?.starts_at ?? null) !== null && (fix?.ends_at ?? null) !== null) {
    const from = startOfDay(parse(fix.starts_at))
    const to = startOfDay(parse(fix.ends_at))
    if (to >= from) return { from, to }
  }
  const a0 = parse(s.starts_at)
  const b0 = parse(s.ends_at)
  const a = hijri ? fromGregorian(a0) : { month: M(a0), day: D(a0) }
  const b = hijri ? fromGregorian(b0) : { month: M(b0), day: D(b0) }
  const on = (y: number, m: number, d: number) =>
    hijri ? toGregorian(y, m, d) : at(y, m, Math.min(d, daysIn(y, m)))
  const crosses = b.month < a.month || (b.month === a.month && b.day < a.day)
  return { from: on(year, a.month, a.day), to: on(year + (crosses ? 1 : 0), b.month, b.day) }
}
/** SeasonCycle::current — الدورةُ الجارية، أو أقربُ قادمة، أو الأصل */
export function current(s: Row, day: T): Win {
  const anchor = { from: parse(s.starts_at), to: parse(s.ends_at) }
  if (!s.repeats) return anchor
  const hijri = s.calendar === 'hijri'
  const y = hijri ? fromGregorian(day).year : Y(day)
  const ws = [y - 1, y, y + 1]
    .map((k) => cycleOf(s, k, hijri))
    .filter((w): w is Win => w !== null)
    .sort((a, b) => a.from - b.from)
  return ws.find((w) => day >= w.from && day <= w.to) ?? ws.find((w) => w.from > day) ?? anchor
}
export function statusOf(c: Ctx, s: Row): 'inactive' | 'upcoming' | 'ended' | 'active' {
  if (!s.active) return 'inactive'
  const day = startOfDay(c.now)
  const w = current(s, day)
  return day < w.from ? 'upcoming' : day > w.to ? 'ended' : 'active'
}
