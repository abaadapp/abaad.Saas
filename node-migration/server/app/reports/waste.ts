/** C2 — Waste وWasteInsights: قراءةُ الهالك من تعديلات المخزون. */
import { C } from './constants.js'
import {
  addMonths,
  DAY,
  endOfDay,
  endOfMonth,
  filled,
  fl,
  int,
  intOf,
  monthsBetween,
  numberFormat,
  parse,
  r3,
  round,
  sortDesc,
  stamp,
  startOfMonth,
  t,
  truthy,
  ym,
  ymd,
} from './php.js'
import { categoryName, ln, one, q, type Ctx } from './context.js'
import { type Frag, list, NONE, pluck, raw, sql, when } from './sql.js'
import { before } from './period.js'
import { moneyOf } from './money.js'

export type Scope = {
  from: string | null
  to: string | null
  branch_id: unknown
  category_id: unknown
  product_id: unknown
  reason: unknown
}
const on = (v: unknown) => truthy(v) && !(Array.isArray(v) && !v.length)
const idOf = (v: unknown) => (typeof v === 'number' ? v : intOf(String(v)))

const base = (c: Ctx, s: Scope): Frag =>
  sql`
    where stock_adjustments.business_id = ${c.bid}
    and stock_adjustments.reason in (${list(C.WASTE_REASONS)})
    and stock_adjustments.quantity_delta < 0${when(on(s.from), () => sql` and stock_adjustments.adjusted_at >= ${stamp(parse(s.from!) - (parse(s.from!) % DAY))}`)}${when(on(s.to), () => sql` and stock_adjustments.adjusted_at <= ${stamp(endOfDay(parse(s.to!)))}`)}${when(on(s.branch_id), () => sql` and stock_adjustments.branch_id = ${idOf(s.branch_id)}`)}${when(on(s.product_id), () => sql` and stock_adjustments.product_id = ${idOf(s.product_id)}`)}${when(on(s.reason), () => sql` and stock_adjustments.reason = ${s.reason}`)}${when(
      on(s.category_id),
      () => sql`
    and exists (select * from products where stock_adjustments.product_id = products.id
    and category_id = ${idOf(s.category_id)} and products.deleted_at is null)`
    )}`

export async function totals(
  c: Ctx,
  s: Scope
): Promise<{ count: number; quantity: number; value: number }> {
  const r = await one(
    c,
    sql`select count(*) as n, coalesce(sum(abs(quantity_delta)), 0) as q, coalesce(sum(abs(quantity_delta) * cost_at_time),
    0) as v
    from stock_adjustments${base(c, s)}`
  )
  return { count: r.n, quantity: r3(fl(r.q)), value: r3(fl(r.v)) }
}
export async function groupedBy(
  c: Ctx,
  dimension: 'product' | 'category' | 'branch' | 'reason',
  s: Scope,
  limit = 20
) {
  const names = new Map<any, string>()
  let rows
  if (dimension === 'category') {
    rows = await q(
      c,
      sql`select products.category_id as k, sum(abs(stock_adjustments.quantity_delta)) as q,
      sum(abs(stock_adjustments.quantity_delta) * stock_adjustments.cost_at_time) as v
      from stock_adjustments
      inner join products on products.id = stock_adjustments.product_id${base(c, s)}
      group by products.category_id`
    )
    const ids = rows.map((r) => r.k).filter(truthy)
    if (ids.length)
      for (const x of await q(
        c,
        sql`select id, name, name_en from categories where id in (${list(ids)})`
      ))
        names.set(x.id, categoryName(c.locale, x.name, x.name_en))
  } else {
    const col = raw(
      dimension === 'product' ? 'product_id' : dimension === 'branch' ? 'branch_id' : 'reason'
    )
    rows = await q(
      c,
      sql`select ${col} as k, sum(abs(quantity_delta)) as q, sum(abs(quantity_delta) * cost_at_time) as v
      from stock_adjustments${base(c, s)}
      group by ${col}`
    )
    const ids = rows.map((r) => r.k).filter(truthy)
    if (ids.length && dimension === 'product')
      for (const x of await q(
        c,
        sql`select id, name, name_en from products where id in (${list(ids)})`
      ))
        names.set(x.id, ln(c.locale, x.name, x.name_en))
    if (ids.length && dimension === 'branch')
      for (const x of await q(
        c,
        sql`select name, id from branches where id in (${list(ids)}) and branches.deleted_at is null`
      ))
        names.set(x.id, x.name)
    if (dimension === 'reason') for (const k of ids) names.set(k, k)
  }
  return sortDesc(
    rows.map((r) => ({
      label: names.get(r.k) ?? t(c.locale, dimension === 'category' ? 'بلا قسم' : '—'),
      quantity: r3(fl(r.q)),
      value: r3(fl(r.v)),
    })),
    (r) => r.value
  ).slice(0, limit)
}
export async function overTime(c: Ctx, s: Scope, months = 6) {
  const end = on(s.to) ? parse(s.to!) : c.now
  if (s.from === null && !on(s.to)) {
    const first = await pluck(
      one(
        c,
        sql`select min(stock_adjustments.adjusted_at) as d from stock_adjustments${base(c, s)}`
      ),
      'd'
    )
    if (first !== null)
      months = Math.max(months, monthsBetween(startOfMonth(parse(first)), startOfMonth(end)) + 1)
  }
  const out = []
  for (let i = months - 1; i >= 0; i--) {
    const m = addMonths(startOfMonth(end), -i)
    const r = await totals(c, { ...s, from: ymd(m), to: ymd(endOfMonth(m)) })
    out.push({ label: ym(m), value: r.value, quantity: r.quantity })
  }
  return out
}
export function previousWindow(from: string, to: string): { from: string; to: string } {
  const [a, b] = before(parse(from), parse(to) + DAY)
  return { from: ymd(a), to: ymd(b - DAY) }
}
/** StockLedger::consumedBetween — ما استهلكته الوصفات، مرتّبًا بأوّل ظهور */
async function consumedBetween(
  c: Ctx,
  branch: number | null,
  from: string | null,
  to: string | null
): Promise<Map<number, number>> {
  const by = new Map<number, number>()
  for (const r of await q(
    c,
    sql`select product_id, quantity
    from inventory_movements
    where business_id = ${c.bid}
    and type = ${C.STR.RECIPE}${when(branch, () => sql` and branch_id = ${branch}`)}${from === null ? NONE : sql` and created_at >= ${from}`}${to === null ? NONE : sql` and created_at <= ${to}`}`
  ))
    by.set(r.product_id, (by.get(r.product_id) ?? 0) + Math.abs(fl(r.quantity)))
  return new Map([...by].map(([k, v]) => [k, r3(v)]))
}
export async function versusConsumption(c: Ctx, s: Scope, min = 10) {
  const used = await consumedBetween(
    c,
    on(s.branch_id) ? idOf(s.branch_id) : null,
    on(s.from) ? stamp(parse(s.from!)) : null,
    on(s.to) ? stamp(endOfDay(parse(s.to!))) : null
  )
  if (!used.size) return []
  const ids = [...used.keys()]
  const lost = new Map(
    await q(
      c,
      sql`select product_id, sum(abs(quantity_delta)) as q, sum(abs(quantity_delta) * cost_at_time) as v
    from stock_adjustments${base(c, s)}
    and product_id in (${list(ids)})
    group by product_id`
    ).then((found) => found.map((r) => [r.product_id, r]))
  )
  const names = new Map(
    await q(c, sql`select id, name, name_en from products where id in (${list(ids)})`).then(
      (found) => found.map((p) => [p.id, ln(c.locale, p.name, p.name_en)])
    )
  )
  const out = []
  for (const [id, n] of used) {
    const w = fl(lost.get(id)?.q)
    if (n < min || w <= 0) continue
    out.push({
      label: names.get(id) ?? '—',
      waste: r3(w),
      consumed: r3(n),
      rate: round((w / n) * 100, 1),
      value: r3(fl(lost.get(id)?.v)),
    })
  }
  return out.sort((a, b) => b.rate - a.rate).slice(0, 10)
}
export async function suspiciousRows(c: Ctx) {
  return await q(
    c,
    sql`select a.id, a.number, a.reason, a.quantity_delta, a.adjusted_at, p.id as pid, p.name,
    p.name_en
    from (select * from stock_adjustments where business_id = ${c.bid}
    and reason in (${list(C.WASTE_REASONS)}) and quantity_delta > 0) a
    left join products p on p.id = a.product_id
    and p.deleted_at is null
    order by a.adjusted_at desc`
  ).then((found) =>
    found.map((r) => ({
      id: r.id,
      number: r.number,
      product: r.pid !== null ? ln(c.locale, r.name, r.name_en) : '—',
      reason: r.reason,
      delta: fl(r.quantity_delta),
      at: r.adjusted_at === null ? null : String(r.adjusted_at).slice(0, 10),
    }))
  )
}

// ── WasteInsights
export async function insights(c: Ctx, s: Scope): Promise<{ text: string; tone: string }[]> {
  const now = await totals(c, s)
  const l = c.locale
  const MIN = 5
  if (now.value < MIN) return []
  const money = await moneyOf(c)
  const out: { text: string; tone: string }[] = []
  if (on(s.from) && on(s.to)) {
    const was = await totals(c, { ...s, ...previousWindow(s.from!, s.to!) })
    const change = was.value < MIN ? 0 : ((now.value - was.value) / was.value) * 100
    if (was.value >= MIN && Math.abs(change) >= 25)
      out.push({
        text: t(l, ':dir الهالك :pct% عن المدّة السابقة — :now مقابل :before.', {
          dir: t(l, change > 0 ? 'ارتفع' : 'انخفض'),
          pct: numberFormat(Math.abs(change), 0),
          now: money(now.value),
          before: money(was.value),
        }),
        tone: change > 0 ? 'warning' : 'good',
      })
  }
  const [top] = await groupedBy(c, 'product', s, 1)
  if (top && (top.value / now.value) * 100 >= 40 && top.value >= MIN)
    out.push({
      text: t(l, ':name وحده :pct% من قيمة الهالك — :value.', {
        name: top.label,
        pct: numberFormat((top.value / now.value) * 100, 0),
        value: money(top.value),
      }),
      tone: 'warning',
    })
  if (!on(s.branch_id)) {
    const rows = await groupedBy(c, 'branch', s, 5)
    if (rows.length >= 2 && (rows[0].value / now.value) * 100 >= 40)
      out.push({
        text: t(l, ':name يمثّل :pct% من إجمالي قيمة الهالك.', {
          name: rows[0].label,
          pct: numberFormat((rows[0].value / now.value) * 100, 0),
        }),
        tone: 'warning',
      })
  }
  const [rate] = await versusConsumption(c, s)
  if (rate && rate.rate >= 10)
    out.push({
      text: t(l, 'هالك :name مرتفع مقارنةً باستهلاكه: :waste من :consumed (:pct%).', {
        name: rate.label,
        waste: numberFormat(rate.waste, 0),
        consumed: numberFormat(rate.consumed, 0),
        pct: numberFormat(rate.rate, 1),
      }),
      tone: 'warning',
    })
  const [often] = await q(
    c,
    sql`select product_id, count(*) as n
    from stock_adjustments${base(c, s)}
    group by product_id
    order by n desc
    limit 1`
  )

  if (often && int(often.n) >= 3) {
    const name = await pluck(
      one(c, sql`select name from products where products.id = ${often.product_id} limit 1`),
      'name'
    )
    if (filled(name) && truthy(name))
      out.push({
        text: t(l, ':name سُجّل هالكه :n مرّات في هذه المدّة — تكرارٌ لا حادثة.', { name, n: often.n }),
        tone: 'info',
      })
  }
  return out
}
