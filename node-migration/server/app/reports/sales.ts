/** C2 — ملخّصُ المبيعات (Reports::salesReport): المؤشّرات والمنحنى ووسائل الدفع والأكثر مبيعًا، ومبيعاتُ بوتيكٍ بعينه. */
import { C } from './constants.js'
import * as P from '../t4/permissions.js'
import {
  addDays,
  addMonths,
  at,
  D,
  DAY,
  dayShort,
  daysIn,
  endOfDay,
  endOfMonth,
  fl,
  fY,
  his,
  int,
  intOf,
  ljF,
  M,
  monthName,
  r3,
  round,
  spaceship,
  stamp,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  t,
  truthy,
  Y,
  ym,
  ymd,
  type T,
} from './php.js'
import { categoryName, one, q, type Ctx } from './context.js'
import { type Frag, list, NONE, pluck, raw, type Row, sql, when } from './sql.js'
import {
  channelScope,
  cogsFor,
  netRevenue,
  operatingExpenses,
  outputTax,
  channelTax,
  PAID_BY_INVOICE,
  PAID_OTHERWISE,
  salesSides,
  salesSidesByBucket,
  soldByPayment,
  SOLD,
  type Buckets,
  type Unit,
} from './ledger.js'
import * as Addons from './addons.js'
import { channelOptions } from './report_data.js'
import { periodProp } from './reports.js'
import type { Period } from './period.js'

const { STR } = C
export type Boutique = Row & { id: number }
export type Scope = 'own' | Boutique | null
/** ما يأتي من الجلسة: الفرعُ المختار في الشريط (بعد التحقّق أنّه من المتجر) */
export type Till = { branch: number | null; name: string }
/** Demo::currentBranchId وcurrentBranchName — المختارُ في الجلسة إن كان فرعًا قائمًا من المتجر، وإلّا «كل الفروع» */
export async function tillOf(c: Ctx, chosen: unknown): Promise<Till> {
  const id = intOf(String(chosen ?? ''))
  const b =
    id > 0
      ? await one(
          c,
          sql`select id, name
    from branches
    where branches.id = ${id}
    and business_id = ${c.bid}
    and branches.deleted_at is null
    limit 1`
        )
      : undefined
  return b
    ? { branch: b.id, name: b.name ?? t(c.locale, 'كل الفروع') }
    : { branch: null, name: t(c.locale, 'كل الفروع') }
}

const orders = (c: Ctx, p: Period, channel: string | null, branch: number | null): Frag => sql`
  from orders
  where business_id = ${c.bid}${SOLD}${p.bound('ordered_at')}${when(branch, () => sql` and branch_id = ${branch}`)}${channelScope(channel)}`

export async function reportSummary(
  c: Ctx,
  p: Period,
  channel: string | null,
  branch: number | null
) {
  const w = { start: p.start, end: p.end, branch }
  const base = orders(c, p, channel, branch)
  const byChannel = channel !== null && channel !== ''
  // قناةٌ بعينها تُقرأ من قيود طلباتها، والمتجرُ كلُّه من الدفتر كلِّه: التعريفُ واحد، فمجموعُ القنوات وفواتيرِ العملاء هو المتجر
  const sides = await salesSides(c, w, channel)
  const tax = byChannel ? await channelTax(c, w, channel!) : await outputTax(c, w)
  const net = byChannel ? r3(sides.net - tax) : await netRevenue(c, w)
  // المبيعاتُ صافي ما بِيع من الدفتر في الحالين؛ و«إيرادات أخرى» تبقى في `net` والربح ولا تدخلها
  const sales = sides.net
  const undone = sides.undone
  const whole = !byChannel && branch === null
  const expenses = whole ? await operatingExpenses(c, w) : 0
  const cogs = await cogsFor(c, w, channel)
  const n = async (f: Frag) =>
    (await pluck(one(c, sql`select count(*) as n from ${f}`), 'n')) as number
  return {
    sales,
    gross_sales: r3(sales + undone),
    returns: undone,
    addons: await pluck(Addons.totals(c, base), 'revenue'),
    profit: r3(net - cogs - expenses),
    profit_kind: whole ? 'net' : 'gross',
    net_revenue: r3(net),
    cogs: r3(cogs),
    expenses,
    tax,
    products: await n(sql`products where business_id = ${c.bid} and deleted_at is null`),
    inventory_alerts: await n(sql`products
      where business_id = ${c.bid}
      and tracks_stock = true
      and quantity < alert_qty
      and deleted_at is null`),
    employees: await n(
      sql`users where business_id = ${c.bid} and role != 'super_admin' and deleted_at is null`
    ),
    customers: await n(sql`customers where business_id = ${c.bid} and deleted_at is null`),
    payment_methods: (await pluck(
      one(c, sql`select count(distinct payment_method) as n${base}`),
      'n'
    )) as number,
  }
}

const monthLabel = (c: Ctx, x: T) =>
  c.locale === 'ar' ? C.AR_MONTHS[M(x) - 1] : monthName(c.locale, x)
const FMT: Record<Unit, string> = { hour: 'HH24', day: 'YYYY-MM-DD', month: 'YYYY-MM' }
/** الطلباتُ المبيعةُ لبنود بوتيك (Boutiques::soldLines) — والنهايةُ داخلة */
const soldLines = (
  c: Ctx,
  scope: Exclude<Scope, null>,
  start: T | null,
  end: T | null,
  branch: number | null,
  channel: string | null,
  join: Frag = NONE
): Frag =>
  sql`
    from order_items${join}
    where order_items.order_id in (select id from orders where business_id = ${c.bid}${SOLD}${when(start !== null, () => sql` and ordered_at >= ${stamp(start!)}`)}${when(end !== null, () => sql` and ordered_at <= ${stamp(end!)}`)}${when(branch, () => sql` and branch_id = ${branch}`)}${channelScope(channel)})${scope === 'own' ? raw(' and order_items.boutique_id is null') : sql` and order_items.boutique_id = ${scope.id}`}`
/** BoutiqueInvoiceDues::sold — سطورُ البوتيك في فواتير العملاء الصادرة */
const invoicedLines = (
  c: Ctx,
  id: number,
  start: T | null,
  end: T | null,
  branch: number | null
): Frag =>
  sql`
    from boutique_invoice_lines
    inner join customer_invoices on customer_invoices.id = boutique_invoice_lines.customer_invoice_id
    where boutique_invoice_lines.business_id = ${c.bid}
    and boutique_invoice_lines.boutique_id = ${id}
    and boutique_invoice_lines.kind = ${STR.BQ_LINE}
    and customer_invoices.status = ${STR.INVOICE_ISSUED}
    and boutique_invoice_lines.quantity > boutique_invoice_lines.returned_quantity${when(start !== null, () => sql` and customer_invoices.issued_at >= ${ymd(start!)}`)}${when(end !== null, () => sql` and customer_invoices.issued_at <= ${ymd(end!)}`)}${when(branch, () => sql` and boutique_invoice_lines.branch_id = ${branch}`)}`

/** Demo::salesTrend — المنحنى بوحدته: ساعةٌ أو يومٌ أو شهر، وما لم يأتِ بعدُ فراغٌ لا صفر */
export async function salesTrend(
  c: Ctx,
  p: Period,
  channel: string | null,
  branch: number | null,
  boutique: Scope
) {
  const n = c.now
  const range = p.range() ?? (p.kind === 'all' ? 'all' : null)
  const bounded = range === null
  const l = c.locale
  let unit: Unit
  let start: T
  let end: T
  if (bounded) {
    const span = Math.round((p.end! - p.start!) / DAY)
    const last = p.end! - DAY
    ;[unit, start, end] =
      span <= 1
        ? ['hour', p.start!, endOfDay(p.start!)]
        : span <= 62
          ? ['day', p.start!, endOfDay(last)]
          : ['month', startOfMonth(p.start!), endOfMonth(last)]
  } else {
    switch (range) {
      case 'today':
        ;[unit, start, end] = ['hour', startOfDay(n), endOfDay(n)]
        break
      case 'week':
        ;[unit, start, end] = ['day', startOfWeek(n), addDays(startOfWeek(n), 7) - 1]
        break
      case 'year':
        ;[unit, start, end] = ['month', startOfYear(n), at(Y(n) + 1, 1, 1) - 1]
        break
      case 'all':
        ;[unit, start, end] = ['month', startOfMonth(minus11(n)), endOfMonth(n)]
        break
      default:
        ;[unit, start, end] = ['day', startOfMonth(n), endOfMonth(n)]
    }
  }
  const cutoff = end > n ? n : end
  const fmt = (col: string) => raw(`to_char(${col}, '${FMT[unit]}')`)
  const got =
    boutique === null
      ? await q(
          c,
          sql`select ${fmt('ordered_at')} as bucket, SUM(total) as s, COUNT(*) as c
      from orders
      where business_id = ${c.bid}${SOLD}
      and ordered_at between ${stamp(start)}
      and ${stamp(cutoff)}${when(branch, () => sql` and branch_id = ${branch}`)}${channelScope(channel)}
      group by bucket`
        )
      : await q(
          c,
          sql`select ${fmt('ordered_at')} as bucket, SUM(order_items.total) as s, COUNT(DISTINCT order_items.order_id) as c${soldLines(c, boutique, start, cutoff, branch, channel, raw(' inner join orders on orders.id = order_items.order_id'))}
      group by bucket`
        )
  let sums: Buckets = new Map(got.map((r) => [r.bucket, fl(r.s)]))
  const counts = new Map(got.map((r) => [r.bucket, r.c]))
  const all = channel === null || channel === ''
  if (boutique !== null && boutique !== 'own' && all) {
    const col = fmt(
      unit === 'hour' ? 'boutique_invoice_lines.issued_at' : 'customer_invoices.issued_at'
    )
    for (const r of await q(
      c,
      sql`select ${col} as bucket, SUM(boutique_invoice_lines.gross - boutique_invoice_lines.returned_gross) as s${invoicedLines(c, boutique.id, start, cutoff, branch)}
      group by ${col}`
    ))
      sums.set(r.bucket, (sums.get(r.bucket) ?? 0) + fl(r.s))
  }
  if (boutique === null) {
    const w = { start, end: startOfDay(cutoff) + DAY, branch }
    // ما بِيع في كلّ خانة، بتعريف البطاقات نفسِه: إلغاءُ بيعٍ قديمٍ لا يُنزل خانةَ يومِ الإلغاء تحت الصفر
    sums = new Map(
      [...(await salesSidesByBucket(c, w, unit, channel))].map(([k, v]) => [k, v.gross])
    )
  }
  const out = {
    labels: [] as string[],
    full: [] as string[],
    data: [] as (number | null)[],
    counts: [] as (number | null)[],
    range,
    unit,
  }
  for (
    let cur = start;
    cur <= end;
    cur = unit === 'hour' ? cur + 3600000 : unit === 'month' ? addMonths(cur, 1) : cur + DAY
  ) {
    const h = his(cur).slice(0, 2)
    const [key, label, detail] =
      unit === 'hour'
        ? [h, `${h}:00`, `${h}:00 — ${h}:59`]
        : unit === 'month'
          ? [
              ym(cur),
              monthLabel(c, cur) + (Y(start) === Y(end) ? '' : ' ' + String(Y(cur)).slice(-2)),
              fY(l, cur),
            ]
          : [
              ymd(cur),
              range === 'week'
                ? dayShort(l, cur)
                : bounded && ym(start) !== ym(end)
                  ? `${D(cur)}/${M(cur)}`
                  : String(D(cur)),
              bounded ? `${ljF(l, cur)} ${Y(cur)}` : ljF(l, cur),
            ]
    const future = cur > cutoff
    out.labels.push(label)
    out.full.push(detail)
    out.data.push(future ? null : r3(sums.get(key) ?? 0))
    out.counts.push(future ? null : (counts.get(key) ?? 0))
  }
  return out
}
/** now()->subMonths(11): Carbon يفيض باليوم (٣١ مارس ← ٣١ أبريل = ١ مايو) */
const minus11 = (n: T): T => {
  const k = Y(n) * 12 + M(n) - 1 - 11
  return at(Math.floor(k / 12), (k % 12) + 1, D(n))
}

export async function paymentBreakdown(
  c: Ctx,
  p: Period,
  channel: string | null,
  branch: number | null
) {
  // من سطور «إجمالي المبيعات» نفسِها: مجموعُ الشرائح هو البطاقة
  const rows = await soldByPayment(c, { start: p.start, end: p.end, branch }, channel)
  const grand = rows.reduce((a, r) => a + r.total, 0)
  const name = (method: string) =>
    method === PAID_BY_INVOICE
      ? 'فواتير العملاء'
      : method === PAID_OTHERWISE
        ? 'أخرى'
        : method === 'بطاقة'
          ? 'بطاقة (فيزا)'
          : method
  return rows.map((r) => ({
    key:
      r.method === PAID_BY_INVOICE
        ? 'فواتير العملاء'
        : r.method === PAID_OTHERWISE
          ? 'أخرى'
          : r.method,
    name: t(c.locale, name(r.method)),
    total: r.total,
    count: r.count,
    percent: grand > 0 ? round((r.total / grand) * 100) : 0,
  }))
}
export const paymentDistribution = async (
  c: Ctx,
  p: Period,
  channel: string | null,
  branch: number | null
) => {
  const rows = await paymentBreakdown(c, p, channel, branch)
  return { labels: rows.map((r) => r.name), series: rows.map((r) => r.total) }
}

export async function topSelling(
  c: Ctx,
  limit: number,
  p: Period,
  branch: number | null,
  channel: string | null,
  boutique: Scope
) {
  const until = p.end === null ? null : p.end - 1000
  const one0 = boutique !== null && boutique !== 'own'
  const from =
    boutique === null
      ? sql`
    from order_items
    where exists (select *${orders(c, p, channel, branch)} and order_items.order_id = orders.id)`
      : soldLines(c, boutique, p.start, until, branch, channel)
  let rows: { name: string; sold: number; revenue: number }[] = await q(
    c,
    sql`select name, SUM(quantity) as sold, SUM(total) as revenue${from}
    group by name
    order by revenue desc, name asc${one0 ? NONE : raw(` limit ${limit}`)}`
  ).then((found) => found.map((r) => ({ name: r.name, sold: fl(r.sold), revenue: fl(r.revenue) })))
  if (one0) {
    const more =
      channel !== null && channel !== ''
        ? []
        : await q(
            c,
            sql`select boutique_invoice_lines.name, SUM(boutique_invoice_lines.quantity - returned_quantity) as sold,
      SUM(boutique_invoice_lines.gross - returned_gross) as revenue${invoicedLines(c, (boutique as Boutique).id, p.start, until, branch)}
      group by boutique_invoice_lines.name`
          )
    const by = new Map<string, { name: string; sold: number; revenue: number }>()
    for (const r of [...rows, ...more]) {
      const g = by.get(r.name) ?? { name: r.name, sold: 0, revenue: 0 }
      g.sold += fl(r.sold)
      g.revenue += fl(r.revenue)
      by.set(r.name, g)
    }
    rows = [...by.values()]
      .sort((a, b) => b.revenue - a.revenue || spaceship(a.name, b.name))
      .slice(0, limit)
  }
  const total = rows.reduce((a, r) => a + r.revenue, 0)
  const out = []
  for (const r of rows) {
    // القسمُ باسم الصنف: أوّلُ صفٍّ يطابقه (بلا ترتيبٍ في Laravel — LARAVEL-DIFFERENCES، C2-2)
    const cat = await pluck(
      one(
        c,
        sql`select category_id
      from products
      where business_id = ${c.bid}
      and name = ${r.name}
      and products.deleted_at is null
      limit 1`
      ),
      'category_id'
    )
    const k = cat
      ? await one(c, sql`select name, name_en from categories where id = ${cat} limit 1`)
      : null
    out.push({
      name: r.name,
      cat: k ? categoryName(c.locale, k.name, k.name_en) : '—',
      sold: int(r.sold),
      revenue: r3(r.revenue),
      pct: total > 0 ? `${round((r.revenue / total) * 100)}%` : '0%',
    })
  }
  return out
}

// ── البوتيكات: النطاقُ والمجاميع
export const boutiqueName = (c: Ctx, b: Row) =>
  c.locale === 'en' ? (truthy(b.name_en) ? b.name_en : b.name) : b.name
async function holds(c: Ctx): Promise<boolean> {
  const b = await one(c, sql`select boutiques_enabled from businesses where id = ${c.bid} limit 1`)
  return (
    b !== undefined &&
    (Boolean(b.boutiques_enabled) ||
      (await pluck(
        q(c, sql`select 1 as x from boutiques where business_id = ${c.bid} limit 1`),
        'length'
      )) > 0)
  )
}
export async function boutiqueScope(c: Ctx, given: unknown): Promise<Scope> {
  if (typeof given !== 'string') return null
  const s = given.trim()
  if (s === '' || !(await holds(c))) return null
  if (s === STR.OWN) return 'own'
  if (!/^\d+$/.test(s)) return null
  return (
    ((await one(
      c,
      sql`select *
    from boutiques
    where business_id = ${c.bid}
    and boutiques.id = ${String(BigInt(s) > 9223372036854775807n ? 9223372036854775807n : BigInt(s))}
    limit 1`
    )) as Boutique) ?? null
  )
}
export const scopeLabel = (c: Ctx, s: Scope) =>
  s === null
    ? t(c.locale, 'كل المبيعات')
    : s === 'own'
      ? t(c.locale, 'منتجات المتجر')
      : t(c.locale, 'بوتيك: :name', { name: boutiqueName(c, s) })
export const boutiqueOptions = async (c: Ctx) =>
  (await holds(c))
    ? await q(
        c,
        sql`select id, name, name_en, active
  from boutiques
  where business_id = ${c.bid}
  order by name asc, id asc`
      ).then((found) =>
        found.map((b) => ({ value: b.id, label: boutiqueName(c, b), active: Boolean(b.active) }))
      )
    : []

/** سياسةُ «تقريب حصّة البوتيك على كلّ بند» — الوحيدةُ المتاحةُ في السجلّ على main ممّا يمسّ هذا الملخّص */
async function lineRounding(c: Ctx): Promise<boolean> {
  const get = async (f: Frag) =>
    await q(c, sql`select value from settings where ${f} order by id desc limit 1`).then(
      (found) => found[0]?.value
    )
  const v = await get(
    sql`business_id = ${c.bid} and key = ${'accounting_policy.' + STR.LINE_ROUNDING}`
  )
  const kill = await get(
    sql`business_id is null and key = ${'accounting_policy_kill.' + STR.LINE_ROUNDING}`
  )
  const m =
    typeof v === 'string'
      ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(Z|[+-]\d{2}:\d{2})$/.exec(v)
      : null
  return (
    kill !== '0' &&
    !!m &&
    +m[2] >= 1 &&
    +m[2] <= 12 &&
    +m[3] >= 1 &&
    +m[3] <= daysIn(+m[1], +m[2]) &&
    +m[4] < 24 &&
    +m[5] < 60 &&
    +m[6] < 60
  )
}
const A = 'order_items'
const N = 'order_items_netted'
const G = `(CAST(ROUND(${A}.total * 1000) AS BIGINT) - COALESCE(${N}.netted_gross_b, 0))`
const Q = `(CAST(${A}.quantity AS BIGINT) - COALESCE(${N}.netted_quantity, 0))`
const AGREED = `(CASE WHEN ${A}.boutique_agreed_price IS NULL THEN ${G} ELSE CAST(ROUND(${A}.boutique_agreed_price * 1000) AS BIGINT) * ${Q} END)`
const RATE = `CAST(ROUND(COALESCE(${A}.boutique_rate, 0) * 100) AS BIGINT)`
const VRATE = `CAST(ROUND(COALESCE(${A}.boutique_vat_rate, 0) * 100) AS BIGINT)`
const VAT = `((2 * ${AGREED} * ${VRATE} + (10000 + ${VRATE})) / (2 * (10000 + ${VRATE})))`
const BASE = `(${AGREED} - ${VAT})`
const COMM = `((${BASE} * ${RATE} + 5000) / 10000)`
const RULED = `(${A}.boutique_vat_rate IS NOT NULL OR ${A}.boutique_agreed_price IS NOT NULL)`
const omr = (b: unknown) => fl(b) / 1000

async function invoicedTotals(c: Ctx, from: Frag) {
  const r = await one(
    c,
    sql`select COUNT(*) as lines, COUNT(DISTINCT boutique_invoice_lines.customer_invoice_id) as invoices,
    COALESCE(SUM(boutique_invoice_lines.quantity - returned_quantity), 0) as quantity,
    COALESCE(SUM(boutique_invoice_lines.gross - returned_gross), 0) as gross, COALESCE(SUM(boutique_invoice_lines.commission - returned_commission),
    0) as commission, COALESCE(SUM(boutique_invoice_lines.net - returned_net), 0) as net${from}`
  )
  return {
    lines: r.lines as number,
    invoices: r.invoices as number,
    quantity: r3(fl(r.quantity)),
    gross: r3(fl(r.gross)),
    commission: r3(fl(r.commission)),
    net: r3(fl(r.net)),
  }
}
export async function soldTotals(
  c: Ctx,
  scope: Exclude<Scope, null>,
  start: T | null,
  end: T | null,
  branch: number | null,
  channel: string | null
): Promise<Record<string, number>> {
  const own = scope === 'own'
  const byLine = !own && (await lineRounding(c))
  const netted = sql`
    left join (SELECT n.order_item_id AS netted_item, CAST(SUM(CAST(ROUND(n.gross * 1000) AS BIGINT)) AS BIGINT) AS netted_gross_b,
    CAST(SUM(n.quantity) AS BIGINT) AS netted_quantity FROM boutique_return_nettings n WHERE n.business_id = ${c.bid} AND n.status IN (${list(C.NETTED)}) GROUP BY n.order_item_id) order_items_netted on order_items_netted.netted_item = order_items.id`
  const from = soldLines(c, scope, start, end, branch, channel, netted)
  const r = await one(
    c,
    sql`select COALESCE(SUM(order_items.total), 0) as gross, COALESCE(SUM(COALESCE(${raw(N)}.netted_gross_b,
    0)), 0) as netted_gross_b, COALESCE(SUM(CASE WHEN ${raw(RULED)} THEN 0 ELSE (order_items.total - COALESCE(${raw(N)}.netted_gross_b,
    0) / 1000.0) * COALESCE(order_items.boutique_rate, 0) / 100.0 END), 0) as commission,
    COALESCE(SUM(CASE WHEN ${raw(RULED)} THEN ${raw(COMM)} ELSE 0 END), 0) as ruled_commission_b,
    COALESCE(SUM(CASE WHEN ${raw(RULED)} THEN ${raw(VAT)} ELSE 0 END), 0) as ruled_vat_b,
    COALESCE(SUM(CASE WHEN ${raw(RULED)} THEN ${raw(G)} - ${raw(AGREED)} ELSE 0
    END), 0) as ruled_adjustment_b, COALESCE(SUM(${raw(Q)}), 0) as quantity, COUNT(DISTINCT order_items.order_id) as order_count,
    COUNT(*) as line_count, COALESCE(SUM(${raw(G)}), 0) as gross_b, COALESCE(SUM(${raw(COMM)}),
    0) as commission_b, COALESCE(SUM((${raw(BASE)} - ${raw(COMM)})), 0) as net_b${from}`
  )
  let gross = byLine ? omr(r.gross_b) : r3(fl(r.gross) - omr(r.netted_gross_b))
  let commission = own
    ? 0
    : byLine
      ? omr(r.commission_b)
      : r3(r3(fl(r.commission)) + omr(r.ruled_commission_b))
  const ruled = own ? 0 : r3(omr(r.ruled_vat_b) + omr(r.ruled_adjustment_b))
  // «مستحقّ الفواتير» يُقرأ متى وُجد له سطر (السياسةُ نفسُها موقوفةٌ في السجلّ)
  const reads =
    !own &&
    (await pluck(
      q(c, sql`select 1 as x from boutique_invoice_lines where business_id = ${c.bid} limit 1`),
      'length'
    )) > 0
  const inv =
    reads && (channel === null || channel === '')
      ? invoicedLines(c, (scope as Boutique).id, start, end, branch)
      : null
  const got = inv ? await invoicedTotals(c, inv) : null
  const awaiting = inv
    ? await pluck(
        invoicedTotals(
          c,
          sql`${inv}
    and boutique_invoice_lines.boutique_settlement_id is null
    and boutique_invoice_lines.collected_at is null`
        ),
        'net'
      )
    : 0
  gross = r3(gross + (got?.gross ?? 0))
  commission = r3(commission + (got?.commission ?? 0))
  return {
    gross,
    commission,
    net: own ? 0 : byLine ? r3(omr(r.net_b) + (got?.net ?? 0)) : r3(gross - commission - ruled),
    quantity: r3(fl(r.quantity) + (got?.quantity ?? 0)),
    orders: r.order_count,
    lines: r.line_count + (got?.lines ?? 0),
    ...(reads ? { invoices: got?.invoices ?? 0, awaiting_net: awaiting } : {}),
  }
}

/** Reports::salesReport */
export async function salesReport(
  c: Ctx,
  p: Period,
  givenChannel: unknown,
  givenBoutique: unknown,
  till: Till
) {
  const channel = ['website', 'pos', 'unknown'].includes(givenChannel as string)
    ? (givenChannel as string)
    : null
  const scope = await boutiqueScope(c, givenBoutique)
  const branch = till.branch
  const until = p.end === null ? null : p.end - 1000
  let totals = null
  if (scope !== null) {
    totals = await soldTotals(c, scope, p.start, until, branch, channel)
    if (scope !== 'own' && !(c.user !== null && P.may(c.user, STR.BOUTIQUE_DUES)))
      totals = Object.fromEntries(
        Object.entries(totals).filter(([k]) => (C.OPEN_TOTALS as readonly string[]).includes(k))
      )
  }
  return {
    summary: scope !== null ? null : await reportSummary(c, p, channel, branch),
    salesSeries: await salesTrend(c, p, channel, branch, scope),
    paymentDistribution: scope !== null ? null : await paymentDistribution(c, p, channel, branch),
    topSellingProducts: await topSelling(c, 5, p, branch, channel, scope),
    boutiqueTotals: totals,
    boutique:
      scope === null
        ? null
        : scope === 'own'
          ? { kind: STR.OWN, id: null, name: null }
          : { kind: 'boutique', id: scope.id, name: boutiqueName(c, scope) },
    boutiqueLabel: scopeLabel(c, scope),
    boutiques: await boutiqueOptions(c),
    range: p.range(),
    period: await periodProp(c, 'sales', p),
    channel,
    channels: channelOptions(c),
    branchName: till.name,
    branchId: branch,
  }
}
/** Reports::rowsFor — المؤشّراتُ سطورًا (للملفّات) */
export function rowsFor(
  c: Ctx,
  rep: Awaited<ReturnType<typeof salesReport>>
): { label: string; value: number; money: boolean }[] {
  const T0 = rep.boutiqueTotals as Record<string, number> | null
  const src = (T0 ?? rep.summary) as Record<string, any>
  const spec: [string, string, boolean][] =
    T0 === null
      ? [
          ['إجمالي المبيعات', 'gross_sales', true],
          ...(Math.abs(fl(src?.returns)) > 0.0005
            ? ([
                ['مرتجعات وإلغاءات', 'returns', true],
                ['صافي المبيعات', 'sales', true],
              ] as [string, string, boolean][])
            : []),
          ['منها إضافات', 'addons', true],
          ['تكلفة البضاعة المباعة', 'cogs', true],
          ['صافي الربح', 'profit', true],
          ['المصروفات التشغيلية', 'expenses', true],
          ['الضريبة المحصّلة', 'tax', true],
          ['المنتجات', 'products', false],
          ['تنبيهات المخزون', 'inventory_alerts', false],
          ['الموظفون', 'employees', false],
          ['العملاء', 'customers', false],
          ['وسائل الدفع', 'payment_methods', false],
        ]
      : rep.boutique?.kind === STR.OWN
        ? [
            ['مبيعات منتجات المتجر', 'gross', true],
            ['الكمية المباعة', 'quantity', false],
            ['طلبات فيها منتجات المتجر', 'orders', false],
          ]
        : [
            ['إجمالي مبيعات البوتيك', 'gross', true],
            ['عمولة المتجر', 'commission', true],
            ['المستحق للبوتيك', 'net', true],
            ['الكمية المباعة', 'quantity', false],
            ['طلبات فيها منتجات البوتيك', 'orders', false],
            ...((T0.invoices ?? 0) > 0
              ? ([
                  ['فواتير عملاء فيها منتجات البوتيك', 'invoices', false],
                  ['منه بانتظار التحصيل', 'awaiting_net', true],
                ] as [string, string, boolean][])
              : []),
          ]
  return spec
    .filter(([, k]) => T0 === null || k in T0)
    .map(([label, k, money]) => ({
      label: t(c.locale, label),
      value: money ? r3(fl(src[k])) : int(src[k]),
      money,
    }))
}
