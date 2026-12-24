/** C2 — AddonSales: ما بيع من الإضافات على البنود وبنودًا مستقلّة، من لقطة البيع. `orders` قطعةُ «from orders where …». */
import { fl, r3, t } from './php.js'
import { capSql, ln, one, q, type Ctx } from './context.js'
import { type Frag, pluck, raw, sql } from './sql.js'

const lines = (
  orders: Frag
): Frag => sql`(select order_items.order_id as order_id, 'attached' as source, order_item_addons.addon_id as addon_id,
  order_item_addons.name as name, order_item_addons.name_en as name_en, order_item_addons.quantity as quantity,
  order_item_addons.total as total, COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity as cost
  from order_item_addons
  inner join order_items on order_items.id = order_item_addons.order_item_id
  where order_items.order_id in (select orders.id${orders}))
  union all (select order_items.order_id as order_id, 'standalone' as source, order_items.standalone_addon_id as addon_id,
  order_items.name as name, NULL as name_en, order_items.quantity as quantity, order_items.total as total,
  COALESCE(order_items.cost, 0) * order_items.quantity as cost from order_items
  where order_items.order_id in (select orders.id${orders}) and order_items.product_id is null
  and order_items.custom_details is null)`

export async function rows(c: Ctx, orders: Frag) {
  const rs = await q(
    c,
    sql`select addon_id, name, MAX(name_en) as name_en, COUNT(DISTINCT order_id) as orders,
    COUNT(*) as uses, SUM(quantity) as quantity, SUM(total) as revenue, SUM(cost) as cost,
    SUM(CASE WHEN source = 'standalone' THEN quantity ELSE 0 END) as standalone_quantity
    from (${lines(orders)}) as x
    group by addon_id, name
    order by revenue desc, name asc
    limit ${raw(capSql(c))}`
  )
  return rs.map((r) => {
    const revenue = r3(fl(r.revenue))
    const cost = r3(fl(r.cost))
    const quantity = Number(r.quantity)
    const linked = r.addon_id !== null
    return {
      id: `${r.addon_id ?? 'x'}:${r.name}`,
      addon_id: r.addon_id,
      name: ln(c.locale, r.name, r.name_en),
      linked,
      link: t(c.locale, linked ? 'مربوطة بإضافة' : 'باسمها يوم البيع'),
      orders: r.orders,
      uses: r.uses,
      quantity,
      standalone_quantity: Number(r.standalone_quantity),
      revenue,
      cost,
      profit: r3(revenue - cost),
      average: quantity > 0 ? r3(revenue / quantity) : 0,
    }
  })
}
export const count = async (c: Ctx, orders: Frag): Promise<number> =>
  await pluck(
    one(
      c,
      sql`select count(*) as n
  from (select addon_id, name from (${lines(orders)}) as x
  group by addon_id, name) as g`
    ),
    'n'
  )
export async function totals(c: Ctx, orders: Frag) {
  const r = await one(
    c,
    sql`select COUNT(*) as uses, COALESCE(SUM(quantity), 0) as quantity, COUNT(DISTINCT order_id) as orders,
    COALESCE(SUM(total), 0) as revenue, COALESCE(SUM(cost), 0) as cost, COALESCE(SUM(CASE
    WHEN addon_id IS NULL THEN total ELSE 0 END), 0) as unlinked
    from (${lines(orders)}) as x`
  )
  const revenue = r3(fl(r.revenue))
  const cost = r3(fl(r.cost))
  return {
    uses: r.uses as number,
    quantity: Number(r.quantity),
    orders: r.orders as number,
    revenue,
    cost,
    profit: r3(revenue - cost),
    unlinked: r3(fl(r.unlinked)),
  }
}
