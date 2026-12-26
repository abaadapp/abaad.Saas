/** C2 — صفحةُ لوحة المتجر (DashboardController::admin): الإحصاءاتُ ومعها المؤشّراتُ وآخرُ الطلبات والأكثرُ مبيعًا والموظّفون. */
import { C } from './constants.js'
import * as P from '../t4/permissions.js'
import type { LaravelUser } from '../t4/session.js'
import { customerLabel, one, q, roleLabel, type Ctx } from './context.js'
import { invoiceSales, seesMoney, snapshot } from './dashboard.js'
import { SOLD } from './ledger.js'
import { displayMoney } from './money.js'
import { DAY, endOfMonth, fl, r3, round, stamp, startOfDay, startOfMonth, t } from './php.js'
import { intOf, sortDesc, truthy, ymd } from './php.js'
import { Period, type Query } from './period.js'
import { reviewIds } from './phone_review.js'
import { seller } from './sale_lists.js'
import { topSelling } from './sales.js'
import { list, pluck, sql, when, type Frag, type Row } from './sql.js'

const { STR } = C

// ── المؤشّرات (AlertMetrics::value)
const scalar = async (c: Ctx, what: Frag, from: Frag): Promise<number> =>
  fl(await pluck(one(c, sql`select ${what} as v${from}`), 'v'))
const COUNT = sql`count(*)`
const soldBy = (c: Ctx, extra: Frag) =>
  sql` from orders where business_id = ${c.bid}${SOLD}${extra}`
const spent = (c: Ctx, extra: Frag) => sql` from expenses
  where business_id = ${c.bid} and expenses.payroll_key is null${extra} and expenses.deleted_at is null`

async function dormantCustomers(c: Ctx): Promise<number> {
  const set = await one(
    c,
    sql`select value from settings where business_id = ${c.bid} and key = 'dormant_customer_days' limit 1`
  )
  const days = Math.max(1, intOf(truthy(set?.value) ? String(set.value) : '60'))
  return scalar(
    c,
    COUNT,
    sql` from customers
    inner join (select customer_id, max(ordered_at) as last_at${soldBy(c, sql` and customer_id is not null`)}
      group by customer_id) o on o.customer_id = customers.id
    where customers.business_id = ${c.bid} and o.last_at < ${stamp(c.now - days * DAY)}
    and customers.deleted_at is null`
  )
}
async function todayProfit(c: Ctx): Promise<number> {
  const today = ymd(c.now)
  const revenue = await scalar(c, sql`sum(total)`, soldBy(c, sql` and ordered_at::date = ${today}`))
  const cost = await scalar(
    c,
    sql`sum(case when coalesce(order_items.cost, 0) > 0 then order_items.cost
      else coalesce(products.cost, 0) end * order_items.quantity)`,
    sql` from order_items
    inner join orders on orders.id = order_items.order_id
    left join products on products.id = order_items.product_id
    where orders.business_id = ${c.bid} and orders.is_held = false
    and orders.status <> ${STR.CANCELLED} and orders.ordered_at::date = ${today}`
  )
  const expenses = await scalar(c, sql`sum(amount)`, spent(c, sql` and spent_at = ${today}`))
  return r3(revenue - cost - expenses)
}
const METRIC: Record<keyof typeof C.METRICS, (c: Ctx) => Promise<number>> = {
  daily_sales: async (c) => {
    const day = startOfDay(c.now)
    const orders = await scalar(
      c,
      sql`sum(total)`,
      soldBy(c, sql` and ordered_at::date = ${ymd(day)}`)
    )
    return orders + (await invoiceSales(c, { from: day, to: day + DAY }, null))
  },
  monthly_expenses: (c) =>
    scalar(
      c,
      sql`sum(amount)`,
      spent(
        c,
        sql` and spent_at between ${stamp(startOfMonth(c.now))} and ${stamp(endOfMonth(c.now))}`
      )
    ),
  pending_orders: (c) =>
    scalar(c, COUNT, soldBy(c, sql` and status in (${list(C.PENDING_STATUSES)})`)),
  low_stock_products: (c) =>
    scalar(
      c,
      COUNT,
      sql` from products where business_id = ${c.bid} and tracks_stock = true
      and quantity < alert_qty and products.deleted_at is null`
    ),
  dormant_customers: dormantCustomers,
  open_purchase_orders: (c) =>
    scalar(
      c,
      COUNT,
      sql` from purchase_orders where business_id = ${c.bid} and status <> ${C.PO_RECEIVED}`
    ),
  today_profit: todayProfit,
}
/** AlertMetrics::catalog */
async function catalog(c: Ctx, link: (route: string) => string, money: (v: number) => string) {
  const out = []
  for (const [key, m] of Object.entries(C.METRICS)) {
    if (m.unit === 'money' && !seesMoney(c)) continue
    const value = await METRIC[key as keyof typeof METRIC](c)
    const route = (C.SECTION_ROUTES as Record<string, string>)[m.section]
    out.push({
      key,
      label: t(c.locale, m.label),
      value: m.unit === 'money' ? money(value) : String(Math.trunc(value)),
      icon: m.icon,
      color: m.color,
      url: route && c.user && P.allows(c.user, m.section) ? link(route) : null,
    })
  }
  return out
}

/** Demo::orders(null, 6) */
async function recentOrders(c: Ctx, branch: number | null) {
  const rows = await q(
    c,
    sql`select *, (select count(*) from order_items where order_items.order_id = orders.id) as items_count
    ${soldBy(
      c,
      when(branch !== null, () => sql` and branch_id = ${branch}`)
    )}
    order by ordered_at desc
    limit 6`
  )
  const kind: Record<string, string> = {
    [C.FULFILLMENT.PICKUP]: 'استلام من المحل',
    [C.FULFILLMENT.DELIVERY]: 'توصيل',
  }
  const minute = (v: string | null) => (v === null ? '—' : v.slice(0, 16))
  const money = seesMoney(c)
  return rows.map((o) => ({
    id: o.number,
    customer: customerLabel(c.locale, o.customer_name),
    employee: seller(c, o),
    branch: o.branch,
    items_count: o.items_count,
    ...(money ? { total: fl(o.total) } : {}),
    payment: o.payment_method,
    status: o.status,
    date: minute(o.ordered_at),
    scheduled: minute(o.scheduled_for),
    fulfillment: kind[o.fulfillment_type] ? t(c.locale, kind[o.fulfillment_type]) : '—',
  }))
}

/** Permissions::mayTouch — لا يُمسّ من يملك ما لا يملكه القارئ */
function mayTouch(actor: LaravelUser | null, employee: LaravelUser): boolean {
  if (!actor) return false
  if (P.isOwner(actor) || Number(actor.id) === Number(employee.id)) return true
  return (
    C.ALL_SECTIONS.every((s) => !P.allows(employee, s) || P.allows(actor, s)) &&
    C.ALL_ACTIONS.every((a) => !P.may(employee, a) || P.may(actor, a))
  )
}
/** User::getAvatarAttribute */
const avatarOf = (u: Row): string => {
  if (!truthy(u.avatar)) return ''
  return u.avatar.startsWith('http') ? u.avatar : `/storage/${u.avatar}`
}
const asUser = (row: Row, actor: LaravelUser | null): LaravelUser =>
  ({
    ...row,
    business: actor?.business,
    permissions:
      typeof row.permissions === 'string' ? JSON.parse(row.permissions) : row.permissions,
  }) as any
/** Demo::employees ثمّ أعلى خمسةٍ بما حقّقوه في الفترة */
async function topEmployees(c: Ctx, p: Period, branch: number | null) {
  const sales = async (bound: Frag) => {
    const inBranch = when(branch !== null, () => sql` and branch_id = ${branch}`)
    const rows = await q(
      c,
      sql`select user_id, sum(total) as s${soldBy(c, sql`${inBranch}${bound} and user_id is not null`)} group by user_id`
    )
    return new Map(rows.map((r) => [r.user_id, fl(r.s)]))
  }
  const achieved = await sales(p.bound('ordered_at'))
  const lifetime = await sales(sql``)
  const people = await q(
    c,
    sql`select * from users where business_id = ${c.bid} and role <> 'super_admin' and users.deleted_at is null order by id`
  )
  const me = c.user === null ? null : Number(c.user.id) // حسابُ الجلسة يأتي بمعرّفٍ نصّيّ
  const rows = people.map((u) => {
    const got = achieved.get(u.id) ?? 0
    const target = fl(u.monthly_target)
    return {
      id: u.id,
      name: u.name,
      avatar: avatarOf(u),
      role: truthy(u.job_title) ? u.job_title : roleLabel(c.locale, u.role),
      branch: u.branch ?? t(c.locale, 'الفرع الرئيسي'),
      phone: u.phone,
      email: u.email,
      sales: lifetime.get(u.id) ?? 0,
      status: u.status,
      joined: u.created_at === null ? '—' : String(u.created_at).slice(0, 10),
      achieved: got,
      target,
      target_pct: target > 0 ? round((got / target) * 100, 1) : null,
      may_touch: mayTouch(c.user, asUser(u, c.user)),
      is_me: u.id === me,
    }
  })
  return sortDesc(rows, (r) => r.achieved).slice(0, 5)
}

type Seen = {
  branch: number | null
  display: string | null
  /** أغلق تنبيهَ الهواتف في هذه الجلسة */
  phoneReviewDismissed: boolean
  link: (route: string) => string
}
export async function dashboardPage(c: Ctx, query: Query, seen: Seen) {
  const p = Period.fromQuery({ now: c.now, locale: c.locale }, query, 'month')
  const money = seesMoney(c)
  const asksPhones = c.user !== null && P.allows(c.user, 'customers') && !seen.phoneReviewDismissed
  return {
    ...(await snapshot(c, query, seen.branch, seen.display)),
    statCatalog: await catalog(c, seen.link, await displayMoney(c, seen.display)),
    customerPhoneReview: asksPhones ? await pluck(reviewIds(c), 'length') : 0,
    recentOrders: await recentOrders(c, seen.branch),
    topProducts: money ? await topSelling(c, 5, p, seen.branch, null, null) : [],
    topEmployees: money ? await topEmployees(c, p, seen.branch) : [],
  }
}
