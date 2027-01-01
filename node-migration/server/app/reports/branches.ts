/** C2 — BranchReports: أداءُ الفروع، والتقريرُ الأسبوعيّ، وسجلُّ النقل. */
import { C } from './constants.js'
import {
  addDays,
  DAY,
  fl,
  intOf,
  parse,
  r3,
  sortDesc,
  stamp,
  startOfWeek,
  sum,
  t,
  ymd,
} from './php.js'
import { capNum, one, q, type Ctx } from './context.js'
import { list, NONE, pluck, type Row, sql, when } from './sql.js'
import { Period } from './period.js'
import { SOLD, soldOrders, summary, unallocated } from './ledger.js'
import { branchOptions, type Report } from './common.js'

const X = C.TRANSFER
const day = (v: string | null) => (v === null ? null : String(v).slice(0, 10))
const minute = (v: string | null) => (v === null ? null : String(v).slice(0, 16))
const outstanding = (l: Row) =>
  Math.max(0, l.sent_qty - l.received_qty - l.lost_qty - l.returned_qty - l.late_qty)
const branchList = (c: Ctx) =>
  q(
    c,
    sql`select id, name
  from branches
  where business_id = ${c.bid}
  and branches.deleted_at is null
  order by id asc`
  )

/** BranchStock::books — رصيدُ كلّ صنفٍ في كلّ فرع؛ وما لم يُوزَّع رصيدُه للفرع الأوّل */
export async function books(c: Ctx): Promise<Map<number, Map<number, number>>> {
  const main =
    (await pluck(
      one(
        c,
        sql`select id
    from branches
    where business_id = ${c.bid}
    and branches.deleted_at is null
    order by id asc
    limit 1`
      ),
      'id'
    )) ?? null
  const by = new Map<number, Map<number, number>>()
  for (const s of await q(c, sql`select * from branch_stocks where business_id = ${c.bid}`)) {
    const m = by.get(s.product_id) ?? new Map()
    m.set(s.branch_id, Math.trunc(fl(s.quantity)))
    by.set(s.product_id, m)
  }
  return new Map(
    await q(
      c,
      sql`select id, quantity
    from products
    where business_id = ${c.bid}
    and products.deleted_at is null`
    ).then((found) =>
      found.map((p) => [
        p.id,
        by.get(p.id) ?? new Map(main ? [[main, Math.trunc(fl(p.quantity))]] : []),
      ])
    )
  )
}
type Stock = {
  quantity: number
  value: number
  low: number
  items: { name: string; quantity: number; alert: number }[]
}
export async function stockByBranch(c: Ctx): Promise<Map<number, Stock>> {
  const bk = await books(c)
  const ps = await q(
    c,
    sql`select id, name, cost, alert_qty, boutique_id
    from products
    where business_id = ${c.bid}
    and tracks_stock = true
    and products.deleted_at is null`
  )
  const out = new Map<number, Stock>(
    await q(
      c,
      sql`select id from branches where business_id = ${c.bid} and branches.deleted_at is null`
    ).then((found) => found.map((b) => [b.id, { quantity: 0, value: 0, low: 0, items: [] }]))
  )
  for (const p of ps)
    for (const [id, s] of out) {
      const n = bk.get(p.id)?.get(id) ?? 0
      const alert = Math.trunc(fl(p.alert_qty))
      s.quantity += n
      if (!p.boutique_id) s.value = r3(s.value + fl(p.cost) * n)
      if (n < alert) {
        s.low++
        s.items.push({ name: p.name, quantity: n, alert })
      }
    }
  return out
}
/** BranchTransfers::movingLines — ما خرج ولم يصل */
const movingLines = async (c: Ctx) =>
  await q(
    c,
    sql`select l.*, tr.to_branch_id, (select boutique_id from products p where p.id = l.product_id) as boutique_id
    from branch_transfer_lines l
    inner join branch_transfers tr on tr.id = l.branch_transfer_id
    where l.business_id = ${c.bid}
    and tr.status in (${list(X.MOVING)})
    order by l.id`
  ).then((found) => found.filter((l) => outstanding(l) > 0))

export async function branches(c: Ctx, p: Period): Promise<Report> {
  const { start, end } = p
  const stock = await stockByBranch(c)
  const moving = await movingLines(c)
  const rows = []
  const orders = async (branch: number | null) =>
    (await pluck(
      one(c, sql`select count(*) as n${soldOrders(c, { start, end, branch })}`),
      'n'
    )) as number
  for (const b of await branchList(c)) {
    const m = await summary(c, start, end, b.id)
    const s = stock.get(b.id)!
    const supply = await one(
      c,
      sql`select (select count(*) from branch_supply_requests where business_id = ${c.bid}
      and branch_id = ${b.id} and status = ${C.SUPPLY.PENDING}) + (select count(*)
      from branch_supply_requests r where business_id = ${c.bid} and branch_id = ${b.id}
      and status = ${C.SUPPLY.APPROVED} and exists (select * from branch_transfers where branch_transfers.branch_supply_request_id = r.id
      and status not in (${list(X.FINAL)}))) as n`
    )
    rows.push({
      branch_id: b.id,
      branch: b.name,
      sales: m.sales,
      orders: await orders(b.id),
      net_revenue: m.net_revenue,
      cogs: m.cogs,
      gross_profit: m.gross_profit,
      expenses: m.expenses,
      net_profit: m.net_profit,
      margin: m.margin,
      stock_quantity: s.quantity,
      stock_value: s.value,
      low_stock: s.low,
      open_supply: supply.n,
      transfers_open: await pluck(
        one(
          c,
          sql`select count(*) as n
      from branch_transfers
      where business_id = ${c.bid}
      and status in (${list(X.OPEN)})
      and (from_branch_id = ${b.id} or to_branch_id = ${b.id})`
        ),
        'n'
      ),
      incoming: sum(
        moving.filter((l) => l.to_branch_id === b.id),
        outstanding
      ),
    })
  }
  const whole = await summary(c, start, end)
  const count = await orders(null)
  const gap = {
    sales: r3(whole.sales - sum(rows, (r) => r.sales)),
    net_revenue: r3(whole.net_revenue - sum(rows, (r) => r.net_revenue)),
    cogs: r3(whole.cogs - sum(rows, (r) => r.cogs)),
    orders: count - sum(rows, (r) => r.orders),
  }
  const unassigned =
    Math.abs(gap.sales) >= 0.001 || Math.abs(gap.cogs) >= 0.001 || gap.orders !== 0
      ? { ...gap, gross_profit: r3(gap.net_revenue - gap.cogs) }
      : null
  const mine = r3(sum(rows, (r) => r.expenses))
  const general = r3(await pluck(unallocated(c, start, end), 'amount'))
  const ranked = sortDesc(
    rows.filter((r) => r.sales > 0 || r.net_profit !== 0),
    (r) => r.net_profit
  )
  return {
    rows,
    truncated: null,
    unassigned,
    summary: {
      sales: whole.sales,
      gross_sales: whole.gross_sales,
      returns: whole.returns,
      orders: count,
      net_revenue: whole.net_revenue,
      cogs: whole.cogs,
      gross_profit: whole.gross_profit,
      expenses: whole.expenses,
      net_profit: whole.net_profit,
      margin: whole.margin,
      branch_expenses: mine,
      unallocated: r3(whole.expenses - mine),
      unallocated_general: general,
      unallocated_ledger: r3(whole.expenses - mine - general),
      stock_quantity: sum(rows, (r) => r.stock_quantity),
      stock_value: r3(sum(rows, (r) => r.stock_value)),
      in_transit_quantity: sum(moving, outstanding),
      in_transit_value: r3(
        sum(moving, (l) => (l.boutique_id ? 0 : fl(l.unit_cost) * outstanding(l)))
      ),
      branches: rows.length,
      best: ranked.length > 1 ? ranked[0].branch : null,
      worst: ranked.length > 1 ? ranked.at(-1)!.branch : null,
    },
  }
}

const transferRow = (r: Row) => ({
  number: r.number,
  from: r.from_branch_name,
  to: r.to_branch_name,
  status: r.status,
  dispatched_at: day(r.dispatched_at),
  received_at: day(r.received_at),
})
export async function weekly(c: Ctx, given: string | null): Promise<Report> {
  // Carbon::parse يقبل «2026-02-31» ويفيض؛ وما ليس بهذا الشكل يُقرأ أسبوعَ اليوم
  const start = startOfWeek(
    given !== null && /^\d{4}-\d{2}-\d{2}$/.test(given) ? parse(given) : c.now
  )
  const end = addDays(start, 7)
  const last = ymd(end - DAY)
  const perf = await branches(c, Period.custom({ now: c.now, locale: c.locale }, ymd(start), last))
  const stock = await stockByBranch(c)
  const names = new Map(await branchList(c).then((found) => found.map((b) => [b.id, b.name])))
  const top = await q(
    c,
    sql`select name, SUM(quantity) as sold, SUM(total) as revenue
    from order_items
    where exists (select * from orders where order_items.order_id = orders.id
    and business_id = ${c.bid}${SOLD} and ordered_at >= ${stamp(start)}
    and ordered_at < ${stamp(end)})
    group by name
    order by revenue desc, name asc
    limit 10`
  ).then((found) =>
    found.map((r) => ({ product: r.name, sold: Number(r.sold), revenue: r3(fl(r.revenue)) }))
  )
  const low = [...stock].flatMap(([id, s]) =>
    s.items.map((i) => ({
      branch: names.get(id) ?? '—',
      product: i.name,
      quantity: i.quantity,
      alert: i.alert,
    }))
  )
  const supply = await q(
    c,
    sql`select r.*, (select sum(requested_qty) from branch_supply_request_lines l
    where l.branch_supply_request_id = r.id) as quantity
    from branch_supply_requests r
    where business_id = ${c.bid}
    and (status = ${C.SUPPLY.PENDING} or (status = ${C.SUPPLY.APPROVED} and exists (select *
    from branch_transfers where branch_transfers.branch_supply_request_id = r.id
    and status not in (${list(X.FINAL)}))))
    order by id asc`
  ).then((found) =>
    found.map((r) => ({
      number: r.number,
      branch: r.branch_name,
      status: r.status,
      quantity: Math.trunc(fl(r.quantity)),
      requested_at: day(r.created_at),
    }))
  )
  const QTY = sql`(select sum(received_qty) from branch_transfer_lines l where l.branch_transfer_id = t.id) as received,
    (select sum(greatest(0, coalesce(sent_qty, 0) - coalesce(received_qty, 0) - lost_qty - returned_qty - late_qty))
    from branch_transfer_lines l where l.branch_transfer_id = t.id) as pending`
  const tr = async (cond: ReturnType<typeof sql>, col: 'received' | 'pending') =>
    await q(
      c,
      sql`select t.*, ${QTY} from branch_transfers t where business_id = ${c.bid}${cond}`
    ).then((found) => found.map((r) => ({ ...transferRow(r), quantity: Math.trunc(fl(r[col])) })))
  const completed = await tr(
    sql`
    and status = ${X.RECEIVED}
    and closed_at >= ${stamp(start)}
    and closed_at < ${stamp(end)}
    order by closed_at asc`,
    'received'
  )
  const late = await tr(
    sql`
    and status = ${X.IN_TRANSIT}
    and dispatched_at < ${stamp(c.now - X.LATE_DAYS * DAY)}
    order by dispatched_at asc`,
    'pending'
  )
  const discrepancies = await tr(
    sql` and status = ${X.DISCREPANCY} order by received_at asc`,
    'pending'
  )
  const ranked = sortDesc(
    perf.rows.filter((r: any) => r.sales > 0),
    (r: any) => r.sales
  ) as any[]
  return {
    week: { start: ymd(start), end: last },
    periodLabel: `${ymd(start)} → ${last}`,
    summary: {
      sales: perf.summary.sales,
      gross_sales: perf.summary.gross_sales,
      returns: perf.summary.returns,
      net_profit: perf.summary.net_profit,
      orders: perf.summary.orders,
      top_branch: ranked[0]?.branch ?? null,
      bottom_branch: ranked.length > 1 ? ranked.at(-1).branch : null,
      low_stock: low.length,
      open_supply: supply.length,
      completed: completed.length,
      late: late.length,
      discrepancies: discrepancies.length,
      unallocated: perf.summary.unallocated,
    },
    unassigned: perf.unassigned,
    sections: {
      'الفروع': perf.rows,
      'الأكثر مبيعًا': top,
      'منخفض المخزون': low,
      'طلبات التزويد المفتوحة': supply,
      'التحويلات المكتملة': completed,
      'التحويلات المتأخرة': late,
      'فروقات الاستلام': discrepancies,
    },
  }
}

export async function transfers(
  c: Ctx,
  p: Period,
  branch: string | null,
  status: string | null
): Promise<Report> {
  const id = branch !== null ? intOf(branch) : null
  const l = c.locale
  const label = (s: string) => t(l, (X.LABELS as Record<string, string>)[s] ?? s)
  const side = when(id, () => sql` and (from_branch_id = ${id} or to_branch_id = ${id})`)
  const rows =
    status === 'legacy'
      ? []
      : await q(
          c,
          sql`select x.*, tr.number, tr.created_at as t_created, tr.from_branch_name, tr.to_branch_name,
    tr.status as t_status, tr.requested_by_name, tr.approved_by_name, tr.dispatched_by_name,
    tr.received_by_name, tr.dispatched_at, tr.received_at
    from branch_transfer_lines x
    inner join branch_transfers tr on tr.id = x.branch_transfer_id
    where x.business_id = ${c.bid}
    and exists (select * from branch_transfers where x.branch_transfer_id = branch_transfers.id${p.bound('created_at')}${side}${status !== null ? sql` and status = ${status}` : NONE})
    order by x.branch_transfer_id desc, x.id asc`
        ).then((found) =>
          found.map((r) => ({
            number: r.number,
            at: day(r.t_created),
            from: r.from_branch_name,
            to: r.to_branch_name,
            product: r.product_name,
            requested: r.requested_qty,
            sent: r.sent_qty ?? 0,
            received: r.received_qty ?? 0,
            outstanding: outstanding(r),
            lost: r.lost_qty,
            returned: r.returned_qty,
            late: r.late_qty,
            status: r.t_status,
            status_label: label(r.t_status),
            requested_by: r.requested_by_name,
            approved_by: r.approved_by_name,
            dispatched_by: r.dispatched_by_name,
            received_by: r.received_by_name,
            dispatched_at: minute(r.dispatched_at),
            received_at: minute(r.received_at),
          }))
        )
  const legacy =
    status !== null && status !== 'legacy'
      ? []
      : await q(
          c,
          sql`select *, (select name from products where products.id = stock_transfers.product_id
    and products.deleted_at is null) as product
    from stock_transfers
    where business_id = ${c.bid}${p.bound('transferred_at')}${side}
    order by transferred_at desc`
        ).then((found) =>
          found.map((r) => ({
            number: r.number,
            at: day(r.transferred_at),
            from: r.from_branch_name,
            to: r.to_branch_name,
            product: r.product ?? '—',
            requested: Math.trunc(fl(r.quantity)),
            sent: Math.trunc(fl(r.quantity)),
            received: Math.trunc(fl(r.quantity)),
            outstanding: 0,
            lost: 0,
            returned: 0,
            late: 0,
            status: 'legacy',
            status_label: label('legacy'),
            requested_by: null,
            approved_by: null,
            dispatched_by: null,
            received_by: null,
            dispatched_at: minute(r.transferred_at),
            received_at: minute(r.transferred_at),
          }))
        )
  const all = [...rows, ...legacy]
  const cap = capNum(c)
  return {
    rows: all.slice(0, cap),
    truncated: all.length > cap ? { shown: Math.min(cap, all.length), total: all.length } : null,
    summary: {
      transfers: new Set(all.map((r) => r.number)).size,
      lines: all.length,
      sent: sum(all, (r) => r.sent),
      received: sum(all, (r) => r.received),
      outstanding: sum(all, (r) => r.outstanding),
      lost: sum(all, (r) => r.lost),
    },
    options: { branches: await branchOptions(c) },
  }
}
