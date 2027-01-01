/** أرقامُ يومٍ واحد لبريد الملخّص وسطرِ الجرس: Demo::dailySummaryFor */
import { type Ctx, num } from '../ctx.js'
import { type DateTime, day, stamp } from '../clock.js'
import { round3 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'
import { appNow, type Ctx as Reading } from '../../reports/context.js'
import { cogsFor, netRevenue, operatingExpenses, salesSides } from '../../reports/ledger.js'
import { parse } from '../../reports/php.js'
import { types } from '../../reports/sql.js'

const SOLD = `is_held = false and status <> 'ملغي'`

/** المبيعاتُ والإيرادُ والتكلفةُ من محرّك التقارير نفسِه (reports/ledger.ts): البريدُ والجرسُ يقولان ما تقوله اللوحة */
const reading = (x: Ctx, bid: number): Reading => ({
  db: { query: async (ask: { text: string; values: unknown[] }) => ({ rows: (await x.exec(ask.text, ask.values as any[], types)).rows }) } as any,
  bid, locale: x.locale as any, user: null, now: appNow(), cap: null,
})

/** ما بِيع ورُدَّ وصفا بين يومين (الثاني لا يدخل) — بتعريف البطاقات والتقارير */
const span = (from: DateTime, to: DateTime) => ({ start: parse(day(from)), end: parse(day(to)), branch: null })
export const soldBetween = (x: Ctx, bid: number, from: DateTime, to: DateTime) => salesSides(reading(x, bid), span(from, to))

/** Demo::trend */
function trend(now: number, before: number): { text: string; up: boolean } {
  if (before <= 0) return { text: now > before ? '+100%' : now < before ? '−100%' : '0%', up: now >= before }
  const pct = ((now - before) / before) * 100, up = pct >= 0
  return { text: `${up ? '+' : '−'}${roundN(Math.abs(pct), 0)}%`, up }
}
export type Summary = { sales: number; undone: number; kept: number; orders: number; avg: number; customers: number; expenses: number; net: number; top: string | null; topQty: number; trend: { text: string; up: boolean } }
/** Demo::dailySummaryFor */
export async function dailySummary(x: Ctx, bid: number, date: DateTime): Promise<Summary> {
  const start = date.startOf('day'), next = start.plus({ days: 1 }), prev = start.minus({ days: 1 })
  const window = (d: DateTime) => [bid, stamp(d), stamp(d.endOf('day'))]
  const c = reading(x, bid), on = span(start, next)
  const of = (d: DateTime) => x.one(`select sum(total) as s, count(*) as n from orders where business_id = $1 and ${SOLD} and ordered_at between $2 and $3`, window(d))
  const today = (await of(start))!, orders = Number(today.n), till = num(today.s)
  const { gross: sales, undone, net: kept } = await salesSides(c, on)
  const customers = Number((await x.one('select count(*) as n from customers where business_id = $1 and created_at between $2 and $3 and deleted_at is null', window(start)))!.n)
  const expenses = await operatingExpenses(c, on), revenue = await netRevenue(c, on), cost = await cogsFor(c, on)
  const top = await x.one(`select name, sum(quantity) as q from order_items where exists (select 1 from orders where order_items.order_id = orders.id and business_id = $1 and ${SOLD} and ordered_at between $2 and $3) group by name order by q desc limit 1`, window(start))
  const before = (await salesSides(c, span(prev, start))).gross
  return { sales: round3(sales), undone, kept, orders, avg: round3(orders ? till / orders : 0), customers, expenses, net: round3(revenue - cost - expenses), top: top?.name ?? null, topQty: Math.trunc(num(top?.q)), trend: trend(sales, before) }
}
