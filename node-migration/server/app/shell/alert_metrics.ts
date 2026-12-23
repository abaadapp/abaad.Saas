/** C10 — AlertMetrics::value لتنبيهات الجرس المخصّصة، والعملاءُ الراكدون بأسمائهم. بطاقاتُ اللوحة نفسِها عند C2 */
import { fl, round, startOfDay, startOfMonth, endOfMonth, addDays, ymd, stamp } from '../reports/php.js'
import type { Ctx } from '../reports/context.js'
import { invoiceSales } from '../reports/dashboard.js'
import { C } from '../settings/constants.js'
import { all, scalar } from '../settings/rows.js'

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
const today = (column: string) => `${column}::date = $2`
export async function metricValue(c: Ctx, metric: string): Promise<number> {
  const day = startOfDay(c.now)
  const on = [c.bid, ymd(day)]
  const orders = `from orders where business_id = $1 and ${SOLD}`
  const expenses = 'select sum(amount) from expenses where business_id = $1 and payroll_key is null and deleted_at is null'
  const revenue = () => number(`select sum(total) ${orders} and ${today('ordered_at')}`, on)
  switch (metric) {
    case 'daily_sales':
      return (await revenue()) + (await invoiceSales(c, { from: day, to: addDays(day, 1) }, null))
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
