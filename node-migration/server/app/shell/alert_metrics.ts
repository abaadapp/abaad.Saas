/** C10 — AlertMetrics: أرقامُ التنبيهات المخصّصة وبطاقاتُ لوحة المتجر */
import { fl, round, startOfDay, startOfMonth, endOfMonth, addDays, ymd, stamp } from '../reports/php.js'
import { C as R } from '../reports/constants.js'
import type { Ctx } from '../reports/context.js'
import { C } from '../settings/constants.js'
import * as P from '../settings/permissions.js'
import { all, scalar } from '../settings/rows.js'
import { route } from './auth.js'
import { S } from './constants.js'
import { money as display, reading } from './pages.js'
import type { Web } from './web.js'

type Metric = { label: string; unit: string; section: string }
export const METRICS = C.ALERTS.METRICS as Record<string, Metric>
const SOLD = `is_held = false and status <> '${C.ORDER_CANCELLED}'`
const number = async (sql: string, params: unknown[]) => fl(await scalar(sql, params))

export async function dormantDays(bid: number): Promise<number> {
  const value = await scalar(
    "select value from settings where business_id = $1 and key = 'dormant_customer_days' limit 1",
    [bid]
  )
  return Math.max(1, Number.parseInt(value && value !== '0' ? value : '60', 10) || 0)
}
/** من اشترى يومًا ثمّ انقطع أكثر من المدّة، الأقدمُ أوّلًا */
export async function dormantCustomers(c: Ctx, days: number) {
  return all(
    `select customers.id, customers.name, o.last_at::text as last_at from customers
       join (select customer_id, max(ordered_at) as last_at from orders where business_id = $1 and ${SOLD} and customer_id is not null group by customer_id) o
         on o.customer_id = customers.id
      where customers.business_id = $1 and customers.deleted_at is null and o.last_at < $2 order by o.last_at`,
    [c.bid, stamp(addDays(c.now, -days))]
  )
}
/** StandaloneInvoiceSales::total — ضريبةُ فواتير العملاء المستقلّة وإيرادُها من الدفتر، ليومٍ واحد */
async function invoiceSales(c: Ctx, day: number): Promise<number> {
  const { STR, CLASS } = R
  const sources = [STR.INV_SOURCE, STR.INV_CREDIT, STR.INV_DEBIT]
  const total = await number(
    `select sum(l.credit - l.debit) from journal_lines l
       join journal_entries je on je.id = l.journal_entry_id
       join accounts a on a.id = l.account_id
       left join journal_entries orig on orig.id = je.reverses_id
      where je.business_id = $1 and a.business_id = $1 and je.posted
        and ((je.reverses_id is null and je.source = any($2)) or orig.source = any($2))
        and (a.system_key = 'tax_payable' or a.type = $3)
        and not exists (select 1 from customer_credit_note_orders cn join orders co on co.id = cn.order_id
              where cn.customer_credit_note_id = je.sourceable_id and je.sourceable_type = $4 and co.status = $5)
        and je.entry_date >= $6 and je.entry_date < $7`,
    [c.bid, sources, STR.REVENUE_TYPE, CLASS.CustomerCreditNote, STR.CANCELLED, ymd(day), ymd(addDays(day, 1))]
  )
  return round(total, 3)
}
const today = (column: string) => `${column}::date = $2`
export async function metricValue(c: Ctx, metric: string): Promise<number> {
  const day = startOfDay(c.now)
  const on = [c.bid, ymd(day)]
  const orders = `from orders where business_id = $1 and ${SOLD}`
  const expenses = 'select sum(amount) from expenses where business_id = $1 and payroll_key is null and deleted_at is null'
  const revenue = () => number(`select sum(total) ${orders} and ${today('ordered_at')}`, on)
  switch (metric) {
    case 'daily_sales':
      return (await revenue()) + (await invoiceSales(c, day))
    case 'monthly_expenses':
      return number(`${expenses} and spent_at between $2 and $3`, [
        c.bid,
        stamp(startOfMonth(c.now)),
        stamp(endOfMonth(c.now)),
      ])
    case 'pending_orders':
      return number(`select count(*) ${orders} and status = any($2)`, [c.bid, ['جديد', 'قيد التجهيز']])
    case 'low_stock_products':
      return number(
        'select count(*) from products where business_id = $1 and deleted_at is null and tracks_stock and quantity < alert_qty',
        [c.bid]
      )
    case 'dormant_customers':
      return (await dormantCustomers(c, await dormantDays(c.bid))).length
    case 'open_purchase_orders':
      return number("select count(*) from purchase_orders where business_id = $1 and status <> 'مستلم'", [
        c.bid,
      ])
    case 'today_profit': {
      const cost = await number(
        `select sum(case when coalesce(i.cost, 0) > 0 then i.cost else coalesce(p.cost, 0) end * i.quantity)
           from order_items i join orders o on o.id = i.order_id left join products p on p.id = i.product_id
          where o.business_id = $1 and o.is_held = false and o.status <> '${C.ORDER_CANCELLED}' and ${today('o.ordered_at')}`,
        on
      )
      const spent = await number(`${expenses} and ${today('spent_at')}`, on)
      return round((await revenue()) - cost - spent, 3)
    }
    default:
      return 0
  }
}
/** بطاقاتُ الأرقام في لوحة المتجر؛ والمالُ لمن يقرؤه */
export async function metricCatalog(w: Web, money: boolean) {
  const c = reading(w)
  const format = await display(w)
  const looks = S.METRIC_LOOKS as Record<string, { icon: string; color: string }>
  const routes = C.PERMISSIONS.ROUTES as Record<string, string>
  const out = []
  for (const [key, m] of Object.entries(METRICS)) {
    if (!money && m.unit === 'money') continue
    const value = await metricValue(c, key)
    const to = routes[m.section]
    out.push({
      key,
      label: w.t(m.label),
      value: m.unit === 'money' ? format(value) : String(Math.trunc(value)),
      icon: looks[key]?.icon ?? 'activity',
      color: looks[key]?.color ?? 'primary',
      url: to && P.allows(w.user!, m.section) ? route(to) : null,
    })
  }
  return out
}
