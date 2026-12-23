/** C10 — صفحةُ لوحة المتجر (DashboardController::admin). الإحصاءاتُ والمبيعات من خدمات التقارير (C2)، ومراجعةُ الأرقام من C8 */
import { reviewIds } from '../orders/support/customer_phone.js'
import { snapshot, seesMoney } from '../reports/dashboard.js'
import { customerLabel, q, type Ctx } from '../reports/context.js'
import { queryOf } from '../reports/http.js'
import { Period } from '../reports/period.js'
import { fl, round, sortDesc, type Locale } from '../reports/php.js'
import { tillOf, topSelling } from '../reports/sales.js'
import { sql, when } from '../reports/sql.js'
import { SOLD } from '../reports/ledger.js'
import { avatarUrl, userOf } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { metricCatalog } from './alert_metrics.js'
import { S } from './constants.js'
import { phoneReviewKey, reading } from './pages.js'
import type { Handler, Web } from './web.js'

const LATEST = 6
async function recentOrders(w: Web, c: Ctx, branch: number | null, money: boolean) {
  const rows = await q(
    c,
    sql`select orders.*, to_char(ordered_at, 'YYYY-MM-DD HH24:MI') as at, to_char(scheduled_for, 'YYYY-MM-DD HH24:MI') as due,
          (select count(*) from order_items where orders.id = order_items.order_id) as items_count
        from orders where business_id = ${c.bid}${SOLD}${when(branch, () => sql` and branch_id = ${branch}`)}
        order by ordered_at desc limit ${LATEST}`
  )
  const labels = S.FULFILLMENT as Record<string, string>
  // بيعةٌ لم يثبت بائعُها: يعرف ذلك صاحبُ النشاط وحدَه
  const seller = (o: Record<string, any>) =>
    o.attribution !== S.UNVERIFIED
      ? o.employee_name
      : P.isOwner(w.user!)
        ? w.t('بائع غير معروف — للمراجعة')
        : null
  return rows.map((o) => ({
    id: o.number,
    customer: customerLabel(w.locale as Locale, o.customer_name),
    employee: seller(o) ?? '—',
    branch: o.branch,
    items_count: Number(o.items_count),
    ...(money && { total: fl(o.total) }),
    payment: o.payment_method,
    status: o.status,
    date: o.at ?? '—',
    scheduled: o.due ?? '—',
    fulfillment: labels[o.fulfillment_type] ? w.t(labels[o.fulfillment_type]) : '—',
  }))
}
/** Demo::employees ثمّ أعلى خمسةٍ بيعًا في الفترة */
async function topEmployees(w: Web, c: Ctx, p: Period, branch: number | null) {
  const scope = sql`from orders where business_id = ${c.bid}${SOLD}${when(branch, () => sql` and branch_id = ${branch}`)} and user_id is not null`
  const sums = async (extra = sql``) => {
    const rows = await q(c, sql`select user_id, sum(total) as s ${scope}${extra} group by user_id`)
    return new Map(rows.map((r) => [Number(r.user_id), fl(r.s)]))
  }
  const period = await sums(p.bound('ordered_at'))
  const lifetime = await sums()
  const users = await q(
    c,
    sql`select *, to_char(created_at, 'YYYY-MM-DD') as joined from users
        where business_id = ${c.bid} and role != 'super_admin' and deleted_at is null order by id`
  )
  const rows = users.map((row) => {
    const u = userOf(row, w.shop)
    const achieved = period.get(u.id) ?? 0
    const target = fl(row.monthly_target)
    return {
      id: u.id,
      name: u.name,
      avatar: avatarUrl(row.avatar),
      role: row.job_title || P.roleLabel(w.locale, row.role),
      branch: row.branch ?? w.t('الفرع الرئيسي'),
      phone: row.phone,
      email: row.email,
      sales: lifetime.get(u.id) ?? 0,
      status: row.status,
      joined: row.joined ?? '—',
      achieved,
      target,
      target_pct: target > 0 ? round((achieved / target) * 100, 1) : null,
      may_touch: P.mayTouch(w.user!, u),
      is_me: u.id === w.user!.id,
    }
  })
  return sortDesc(rows, (r) => r.achieved).slice(0, 5)
}
export const dashboard: Handler = async (w) => {
  const c = reading(w)
  const query = queryOf(w.http)
  const { branch } = await tillOf(c, w.session.get('current_branch'))
  const money = seesMoney(c)
  const stats = await snapshot(c, query, branch, w.session.get('display_currency'))
  const p = Period.fromQuery({ now: c.now, locale: c.locale }, query, 'month')
  const reviews = P.allows(w.user!, 'customers') && !w.session.has(phoneReviewKey(w))
  return {
    page: 'Admin/Dashboard',
    props: {
      ...stats,
      statCatalog: await metricCatalog(w, money),
      customerPhoneReview: reviews ? (await reviewIds(w.bid)).length : 0,
      recentOrders: await recentOrders(w, c, branch, money),
      topProducts: money ? await topSelling(c, 5, p, branch, null, null) : [],
      topEmployees: money ? await topEmployees(w, c, p, branch) : [],
    },
  }
}
