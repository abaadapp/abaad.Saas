/**
 * C3 — أرقامُ يومٍ واحد لبريد الملخّص: Demo::dailySummaryFor وما يقرؤه من الدفتر (operatingExpenses، netRevenue، cogsFor، StandaloneInvoiceSales).
 * مسارُ C2 ينقل هذه الخدماتِ نفسَها للتقارير (server/app/reports/ledger.ts). حين يُدمج تُستبدل الثلاثُ الأولى بدوالّه، وتبقى سيناريوهاتُ report:daily-summary حارسًا.
 */
import { type Ctx, num } from '../ctx.js'
import { type DateTime, day, stamp } from '../clock.js'
import { round3 } from '../../t3/money.js'
import { roundN } from '../../t5/round.js'

const SOLD = `is_held = false and status <> 'ملغي'`
const posted = `from journal_lines l join journal_entries j on j.id = l.journal_entry_id join accounts a on a.id = l.account_id where j.business_id = $1 and j.posted = true and j.entry_date >= $2 and j.entry_date < $3`
const sum = async (x: Ctx, sql: string, v: any[]) => num((await x.one(sql, v))!.s)

/** Demo::cogsFor ليومٍ وكلِّ الفروع والقنوات */
async function cogs(x: Ctx, bid: number, from: DateTime, to: DateTime): Promise<number> {
  const span = [bid, stamp(from), stamp(to)], days = [bid, day(from), day(to)]
  let total = 0
  // لقطةُ التكلفة على البند، وما لا لقطةَ له من بطاقة الصنف (ولو حُذف) — إلّا بندَ البوتيك
  for (const r of await x.q(`select i.product_id, sum(i.cost * i.quantity) as snap, sum(case when i.cost > 0 or i.boutique_id is not null then 0 else i.quantity end) as bare from order_items i
    where exists (select 1 from orders o where o.id = i.order_id and o.business_id = $1 and o.${SOLD.replace('and status', 'and o.status')} and o.ordered_at >= $2 and o.ordered_at < $3) group by i.product_id`, span)) {
    const card = Number(r.bare) && r.product_id !== null ? num((await x.one('select cost from products where business_id = $1 and id = $2', [bid, r.product_id]))?.cost) : 0
    total += num(r.snap) + card * Math.trunc(num(r.bare))
  }
  total += await sum(x, `select sum(coalesce(ad.cost, 0) * ad.quantity) as s from order_item_addons ad join order_items i on i.id = ad.order_item_id where i.order_id in (select id from orders where business_id = $1 and ${SOLD} and ordered_at >= $2 and ordered_at < $3)`, span)
  total += await sum(x, `select sum(l.debit - l.credit) as s ${posted} and a.business_id = $1 and a.system_key = 'consigned_cogs'`, days)
  total += await sum(x, `select sum(l.debit - l.credit) as s ${posted} and a.system_key = 'cogs' and j.source in ('تكلفة قطع فاتورة بوتيك', 'مرتجع بوتيك')`, days)
  total += await sum(x, `select sum(l.debit - l.credit) as s from journal_lines l join journal_entries j on j.id = l.journal_entry_id join accounts a on a.id = l.account_id left join journal_entries orig on orig.id = j.reverses_id
    where j.business_id = $1 and j.posted = true and a.system_key = 'cogs' and ((j.reverses_id is null and j.source = 'customer_invoice_cost') or orig.source = 'customer_invoice_cost') and j.entry_date >= $2 and j.entry_date < $3`, days)
  return total
}
/** StandaloneInvoiceSales::total — فواتيرُ عملاءَ لا طلبَ خلفها، بضريبتها، وإشعاراتُها */
const standalone = async (x: Ctx, bid: number, from: DateTime, to: DateTime) => round3(await sum(x, `select sum(l.credit - l.debit) as s from journal_lines l join journal_entries j on j.id = l.journal_entry_id join accounts a on a.id = l.account_id left join journal_entries orig on orig.id = j.reverses_id
  where j.business_id = $1 and a.business_id = $1 and j.posted = true and ((j.reverses_id is null and j.source = any($4)) or orig.source = any($4)) and (a.system_key = 'tax_payable' or a.type = 'إيراد')
  and not exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id where cn.customer_credit_note_id = j.sourceable_id and j.sourceable_type = $5 and co.status = 'ملغي')
  and j.entry_date >= $2 and j.entry_date < $3`, [bid, day(from), day(to), ['فاتورة عميل', 'إشعار دائن', 'إشعار مدين'], 'App\\Models\\CustomerCreditNote']))

/** Demo::trend */
function trend(now: number, before: number): { text: string; up: boolean } {
  if (before <= 0) return { text: now > before ? '+100%' : now < before ? '−100%' : '0%', up: now >= before }
  const pct = ((now - before) / before) * 100, up = pct >= 0
  return { text: `${up ? '+' : '−'}${roundN(Math.abs(pct), 0)}%`, up }
}
export type Summary = { sales: number; orders: number; avg: number; customers: number; expenses: number; net: number; top: string | null; topQty: number; trend: { text: string; up: boolean } }
/** Demo::dailySummaryFor */
export async function dailySummary(x: Ctx, bid: number, date: DateTime): Promise<Summary> {
  const start = date.startOf('day'), next = start.plus({ days: 1 }), prev = start.minus({ days: 1 })
  const window = (d: DateTime) => [bid, stamp(d), stamp(d.endOf('day'))], days = [bid, day(start), day(next)]
  const of = (d: DateTime) => x.one(`select sum(total) as s, count(*) as n from orders where business_id = $1 and ${SOLD} and ordered_at between $2 and $3`, window(d))
  const today = (await of(start))!, orders = Number(today.n), till = num(today.s)
  const sales = till + (await standalone(x, bid, start, next))
  const customers = Number((await x.one('select count(*) as n from customers where business_id = $1 and created_at between $2 and $3 and deleted_at is null', window(start)))!.n)
  const expenses = round3(await sum(x, `select sum(l.debit - l.credit) as s ${posted} and a.business_id = $1 and a.type = 'مصروف' and (a.system_key is null or a.system_key not in ('cogs', 'consigned_cogs'))`, days))
  const revenue = round3(await sum(x, `select sum(l.credit - l.debit) as s ${posted} and a.business_id = $1 and a.type = 'إيراد'`, days))
  const cost = await cogs(x, bid, start, next)
  const top = await x.one(`select name, sum(quantity) as q from order_items where exists (select 1 from orders where order_items.order_id = orders.id and business_id = $1 and ${SOLD} and ordered_at between $2 and $3) group by name order by q desc limit 1`, window(start))
  const before = num((await of(prev))!.s) + (await standalone(x, bid, prev, start))
  return { sales: round3(sales), orders, avg: round3(orders ? till / orders : 0), customers, expenses, net: round3(revenue - cost - expenses), top: top?.name ?? null, topQty: Math.trunc(num(top?.q)), trend: trend(sales, before) }
}
