/** C2 — جانبُ القراءة من Ledger وProfitability وتكلفةُ البضاعة (Demo::cogsByBucket): كلُّ رقمٍ من سطور الدفتر المرحَّلة. */
import { C } from './constants.js'
import {
  addDays,
  addMonths,
  DAY,
  endOfMonth,
  fl,
  fY,
  his,
  int,
  ljF,
  parse,
  r3,
  round,
  stamp,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  at,
  Y,
  ym,
  ymd,
  type T,
} from './php.js'
import { q, one, type Ctx } from './context.js'
import { type Frag, list, NONE, pluck, raw, sql, when } from './sql.js'
import type { Period } from './period.js'

const { STR, CLASS } = C
export type Unit = 'hour' | 'day' | 'month'
const FMT: Record<Unit, string> = { hour: 'HH24', day: 'YYYY-MM-DD', month: 'YYYY-MM' }
/** Demo::bucketSql */
export const bucketSql = (col: string, u: Unit): Frag => raw(`to_char(${col}, '${FMT[u]}')`)

// ── سطورُ الدفتر المرحَّلة. الشكلُ: from … where … (يُضاف إليه شرطٌ أو تجميع)
type Win = { start: T | null; end: T | null; branch: number | null }
const JOINS = raw(
  ' from journal_lines inner join journal_entries on journal_entries.id = journal_lines.journal_entry_id inner join accounts on accounts.id = journal_lines.account_id'
)
const between = (col: string, w: Win): Frag =>
  sql`${when(w.start !== null, () => sql` and ${raw(col)} >= ${ymd(w.start!)}`)}${when(w.end !== null, () => sql` and ${raw(col)} < ${ymd(w.end!)}`)}`
const onEntry = (w: Win): Frag => between('journal_entries.entry_date', w)
export const posted = (c: Ctx, w: Win, extra: Frag, join: Frag = NONE): Frag =>
  sql`${JOINS}${join}
    where journal_entries.business_id = ${c.bid}
    and accounts.business_id = ${c.bid}
    and journal_entries.posted = true${onEntry(w)}${when(w.branch !== null, () => sql` and journal_entries.branch_id = ${w.branch}`)}${extra}`
export const REVENUE = sql` and accounts.type = ${STR.REVENUE_TYPE}`
export const OPERATING = sql`
  and accounts.type = ${STR.EXPENSE_TYPE}
  and (accounts.system_key is null or accounts.system_key not in ('cogs', 'consigned_cogs'))`
export const SHARES = sql` and accounts.system_key = 'boutique_shares'`
export const OUTPUT_TAX = sql`
  and accounts.system_key = 'tax_payable'
  and exists (select 1 from journal_lines as rl
  inner join accounts as ra on ra.id = rl.account_id where rl.journal_entry_id = journal_entries.id
  and ra.type = ${STR.REVENUE_TYPE})`
const CREDIT = raw('journal_lines.credit - journal_lines.debit')
const DEBIT = raw('journal_lines.debit - journal_lines.credit')
const total = async (c: Ctx, what: Frag, from: Frag): Promise<number> =>
  fl(await pluck(one(c, sql`select sum(${what}) as aggregate${from}`), 'aggregate'))

export const netRevenue = async (c: Ctx, w: Win) =>
  r3(await total(c, CREDIT, posted(c, w, REVENUE)))
export const outputTax = async (c: Ctx, w: Win) =>
  r3(await total(c, CREDIT, posted(c, w, OUTPUT_TAX)))
export const boutiqueShares = async (c: Ctx, w: Win) =>
  r3(await total(c, DEBIT, posted(c, w, SHARES)))
export const operatingExpenses = async (c: Ctx, w: Omit<Win, 'branch'>) =>
  r3(await total(c, DEBIT, posted(c, { ...w, branch: null }, OPERATING)))

export type Buckets = Map<string, number>
const buckets = async (c: Ctx, f: Frag): Promise<Buckets> =>
  new Map(await q(c, f).then((found) => found.map((r) => [String(r.bucket ?? ''), fl(r.v)])))
/** Ledger::creditByBucket — والساعةُ من لحظة الطلب نفسه (القيدُ تاريخٌ بلا ساعة) */
export function creditByBucket(c: Ctx, w: Win, extra: Frag, u: Unit): Promise<Buckets> {
  if (u !== 'hour')
    return buckets(
      c,
      sql`select ${bucketSql('journal_entries.entry_date', u)} as bucket, SUM(${CREDIT}) as v${posted(c, w, extra)}
    group by bucket`
    )
  const join = sql`
    left join orders on orders.id = journal_entries.sourceable_id
    and journal_entries.sourceable_type = ${CLASS.Order}`
  return buckets(
    c,
    sql`select COALESCE(${bucketSql('COALESCE(orders.ordered_at, orders.created_at)', 'hour')}, '00') as bucket, SUM(${CREDIT}) as v${posted(c, w, extra, join)}
    group by bucket`
  )
}

/** حدّا العمود الزمنيّ بالطابع كاملًا (`ordered_at`) */
const stamped = (col: string, w: Win): Frag =>
  sql`${when(w.start !== null, () => sql` and ${raw(col)} >= ${stamp(w.start!)}`)}${when(w.end !== null, () => sql` and ${raw(col)} < ${stamp(w.end!)}`)}`
export const SOLD = sql` and is_held = false and status != ${STR.CANCELLED}`
/** Profitability::orders */
export const soldOrders = (c: Ctx, w: Win): Frag => sql`
  from orders
  where business_id = ${c.bid}${SOLD}${stamped('ordered_at', w)}${when(w.branch, () => sql` and branch_id = ${w.branch}`)}`

/** SalesChannel::scope */
export const channelScope = (channel: string | null): Frag =>
  channel === null || channel === ''
    ? NONE
    : channel === 'unknown'
      ? raw(' and channel is null')
      : sql` and channel = ${channel}`

/** أوُضع جدولُ مراجعة الضريبة (deploy/vat-returns)؟ */
let tableThere = false
export const hasVatReturns = async (c: Ctx): Promise<boolean> => (tableThere ||= (await q(c, sql`select 1 as y from information_schema.tables where table_schema = current_schema() and table_name = 'vat_returns'`)).length > 0)
/** Demo::cogsByBucket — من لقطة كلفة البند، ومن بطاقة الصنف لما لا لقطةَ له؛ ثمّ الإضافاتُ وقيودُ الأمانة وقطعِ الفواتير وبضاعتِها */
export async function cogsByBucket(
  c: Ctx,
  w: Win,
  channel: string | null = null,
  unit: Unit | null = null
): Promise<Buckets> {
  const costs = new Map<number, number>(
    await q(c, sql`select cost, id from products where business_id = ${c.bid}`).then((found) =>
      found.map((r) => [r.id, fl(r.cost)])
    )
  )
  const cogs: Buckets = new Map()
  const add = (k: string, v: number) => cogs.set(k, (cogs.get(k) ?? 0) + v)
  // إلغاءٌ تُراجع ضريبتُه (finance/support/vat_returns.ts): تكلفتُه تبقى في شهر بيعه وتُطرح في شهر إلغائه، كما في الدفتر. وإلّا نقصت تكلفةُ شهرٍ أُقفل
  const reviewed = (on: Frag): Frag => sql`
    from orders
    inner join vat_returns as v on v.order_id = orders.id and v.kind = 'order'
    where orders.business_id = ${c.bid} and v.business_id = ${c.bid} and orders.status = ${STR.CANCELLED}${on}${when(w.branch, () => sql` and orders.branch_id = ${w.branch}`)}${channelScope(channel)}`
  const sets: { from: Frag; col: string; sign: number }[] = [{ from: soldOrders(c, w), col: 'ordered_at', sign: 1 }]
  if (await hasVatReturns(c)) sets.push({ from: reviewed(stamped('ordered_at', w)), col: 'ordered_at', sign: 1 }, { from: reviewed(between('v.happened_on', w)), col: 'v.happened_on', sign: -1 })
  const bucketOf = (s: (typeof sets)[number]): Frag => (unit === null ? raw("'all'") : s.col === 'ordered_at' ? sql`(select ${bucketSql('ordered_at', unit)} from orders where orders.id = order_items.order_id)` : sql`(select ${bucketSql('v.happened_on', unit)} from vat_returns as v where v.kind = 'order' and v.order_id = order_items.order_id)`)
  for (const s of sets) {
    const items = await q(
      c,
      sql`select ${bucketOf(s)} as bucket, product_id, SUM(quantity) as qty, SUM(cost * quantity) as cost_snapshot,
      SUM(CASE WHEN cost > 0 OR boutique_id IS NOT NULL THEN quantity ELSE 0
      END) as costed_qty
      from order_items
      where exists (select *${s.from}${s.sign === 1 && s === sets[0] ? channelScope(channel) : NONE} and order_items.order_id = orders.id)
      group by bucket, product_id`
    )
    for (const r of items)
      add(
        String(r.bucket ?? ''),
        s.sign * (fl(r.cost_snapshot) + (costs.get(r.product_id) ?? 0) * (int(r.qty) - int(r.costed_qty)))
      )
  }
  if (channel !== null && channel !== '') return cogs

  for (const s of sets)
    for (const r of await q(
      c,
      sql`select ${bucketOf(s)} as bucket, SUM(COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost
    from order_item_addons
    inner join order_items on order_items.id = order_item_addons.order_item_id
    where order_items.order_id in (select orders.id${s.from})
    group by bucket`
    ))
      add(String(r.bucket ?? ''), s.sign * fl(r.cost))
  const entry = unit === null ? raw("'all'") : bucketSql('journal_entries.entry_date', unit)
  const byBranch = when(w.branch, () => sql` and journal_entries.branch_id = ${w.branch}`)
  const sources: Frag[] = [
    posted(c, w, raw(" and accounts.system_key = 'consigned_cogs'")),
    sql`${JOINS}
      where journal_entries.business_id = ${c.bid}
      and journal_entries.posted = true
      and accounts.system_key = 'cogs'
      and journal_entries.source in (${list([STR.BQ_PIECE_ACCRUAL, STR.BQ_RETURN_SOURCE])})${onEntry(w)}${byBranch}`,
    sql`${JOINS}
      left join journal_entries as cost_original on cost_original.id = journal_entries.reverses_id
      where journal_entries.business_id = ${c.bid}
      and journal_entries.posted = true
      and accounts.system_key = 'cogs'
      and ((journal_entries.reverses_id is null and journal_entries.source = ${STR.INVOICE_COST}) or cost_original.source = ${STR.INVOICE_COST})${onEntry(w)}${byBranch}`,
  ]
  for (const from of sources)
    for (const r of await q(
      c,
      sql`select ${entry} as bucket, SUM(${DEBIT}) as cost${from} group by bucket`
    ))
      add(String(r.bucket ?? ''), fl(r.cost))
  return cogs
}
/** Demo::cogsFor */
export const cogsFor = async (c: Ctx, w: Win, channel: string | null = null) =>
  [...(await cogsByBucket(c, w, channel).then((found) => found.values()))].reduce(
    (s, v) => s + v,
    0
  )

// ── مصروفاتُ الفرع (Profitability): ما خرج من المال أو استُحقّ على ورقة بوتيك
const ACCRUED = (c: Ctx) => sql`select boutique_settlements.expense_id
  from boutique_settlements
  inner join journal_entries as je on je.sourceable_id = boutique_settlements.id
  and je.sourceable_type = ${CLASS.BoutiqueSettlement}
  where boutique_settlements.business_id = ${c.bid}
  and je.business_id = ${c.bid}
  and boutique_settlements.expense_id is not null
  and je.source = ${STR.BQ_ACCRUAL}
  and je.posted = true
  and je.reverses_id is null
  and je.reversed_at is null`
const spentCond = (c: Ctx, w: Win) => sql`
  where expenses.business_id = ${c.bid}
  and expenses.payroll_key is null
  and ((expenses.status is null or expenses.status = ${STR.PAID}) or expenses.id in (${ACCRUED(c)}))${between('spent_at', w)}
  and expenses.deleted_at is null`
const SCOPED = raw(
  '(expenses.branch_id is not null or exists (select 1 from expense_branch_allocations as eba where eba.expense_id = expenses.id))'
)

const onBranch = (col: string, b: number | null) =>
  b !== null ? sql` and ${raw(col)} = ${b}` : sql` and ${raw(col)} is null`
const direct = (c: Ctx, w: Win) =>
  sql` from expenses${spentCond(c, w)} and expenses.branch_id = ${w.branch}`
const shares = (c: Ctx, w: Win) => sql`
  from expenses
  inner join expense_branch_allocations as a on a.expense_id = expenses.id${spentCond(c, w)}
  and a.branch_id = ${w.branch}`
const returned = (c: Ctx, w: Win) => sql`
  from boutique_returns
  where boutique_returns.business_id = ${c.bid}
  and boutique_returns.status in (${list(C.BORNE)})
  and booked_at is not null${between('booked_at', w)}${onBranch('branch_id', w.branch)}`
const atSale = (c: Ctx, w: Win) => sql`${JOINS}
  where journal_entries.business_id = ${c.bid}
  and journal_entries.posted = true
  and journal_entries.source = ${STR.BQ_INVOICE_ACCRUAL}
  and accounts.system_key = 'boutique_payable'
  and not exists (select 1 from journal_lines as pl
  inner join accounts as pa on pa.id = pl.account_id where pl.journal_entry_id = journal_entries.id
  and pa.system_key in ('boutique_shares', 'consigned_cogs'))${onEntry(w)}${onBranch('journal_entries.branch_id', w.branch)}`
const onSheets = (c: Ctx, w: Win) => sql`
  from expenses
  inner join boutique_settlements as bs on bs.expense_id = expenses.id
  inner join boutique_invoice_lines as l on l.boutique_settlement_id = bs.id${spentCond(c, w)}
  and l.accrued_on is not null${w.branch !== null ? sql` and l.branch_id = ${w.branch} and ${SCOPED}` : sql` and not ${SCOPED}`}`
const itemsOnSheets = (c: Ctx, w: Win) => sql`
  from expenses
  inner join boutique_settlements as bs on bs.expense_id = expenses.id
  inner join order_items as oi on oi.boutique_settlement_id = bs.id${spentCond(c, w)}
  and oi.boutique_accrued is not null${
    w.branch !== null
      ? sql`
  and oi.order_id in (select id from orders where business_id = ${c.bid}
  and branch_id = ${w.branch})
  and ${SCOPED}`
      : sql` and not ${SCOPED}`
  }`

/** Profitability::attributed */
export async function attributed(c: Ctx, w: Win): Promise<number> {
  const d = await total(c, raw('amount'), direct(c, w))
  const back = await total(c, raw('amount'), returned(c, w))
  return r3(
    d +
      (await total(c, raw('a.amount'), shares(c, w))) -
      back +
      (await total(c, CREDIT, atSale(c, w))) -
      (await total(c, raw('l.settled_net'), onSheets(c, w))) -
      (await total(c, raw('oi.boutique_accrued'), itemsOnSheets(c, w)))
  )
}
/** Profitability::unallocated — المصروفُ العامُّ الذي لا فرعَ له ولم يُوزَّع */
export async function unallocated(
  c: Ctx,
  start: T | null,
  end: T | null
): Promise<{ amount: number; count: number }> {
  const w: Win = { start, end, branch: null }
  const base = sql`
    from expenses${spentCond(c, w)}
    and expenses.branch_id is null
    and not exists (select * from expense_branch_allocations where expenses.id = expense_branch_allocations.expense_id)`
  const back = await total(c, raw('amount'), returned(c, w))
  const sale =
    (await total(c, CREDIT, atSale(c, w))) -
    (await total(c, raw('l.settled_net'), onSheets(c, w))) -
    (await total(c, raw('oi.boutique_accrued'), itemsOnSheets(c, w)))
  const r = await one(c, sql`select sum(amount) as s, count(*) as n${base}`)
  return { amount: r3(fl(r.s) - back + sale), count: r.n }
}

// ── الملخّص والجدول
export type Derived = {
  sales: number
  tax: number
  net_revenue: number
  cogs: number
  gross_profit: number
  expenses: number
  net_profit: number
  margin: number | null
  boutique_shares?: number
}
export function derive(
  sales: number,
  tax: number,
  cogs: number,
  expenses: number,
  sh = 0
): Derived {
  const net = r3(sales - tax - sh)
  const gross = r3(net - cogs)
  const profit = r3(gross - expenses)
  return {
    sales: r3(sales),
    tax: r3(tax),
    net_revenue: net,
    cogs: r3(cogs),
    gross_profit: gross,
    expenses: r3(expenses),
    net_profit: profit,
    margin: net > 0 ? round((profit / net) * 100, 1) : null,
    ...(Math.abs(sh) >= 0.0005 ? { boutique_shares: r3(sh) } : {}),
  }
}
export type Summary = Derived & { unallocated: number; unallocated_count: number }
export async function summary(
  c: Ctx,
  start: T | null,
  end: T | null,
  branch: number | null = null
): Promise<Summary> {
  const w: Win = { start, end, branch }
  const revenue = await netRevenue(c, w)
  const tax = await outputTax(c, w)
  const sh = await boutiqueShares(c, w)
  const cogs = await cogsFor(c, w)
  const spent = branch === null ? await operatingExpenses(c, w) : await attributed(c, w)
  const un = branch === null ? null : await unallocated(c, start, end)
  return {
    ...derive(revenue + tax + sh, tax, cogs, spent, sh),
    unallocated: r3(un?.amount ?? 0),
    unallocated_count: un?.count ?? 0,
  }
}

export async function axis(c: Ctx, p: Period, branch: number | null): Promise<[Unit, T, T]> {
  const n = c.now
  if (!p.preset && p.kind !== 'all' && p.start !== null && p.end !== null) {
    const days = Math.round((p.end - p.start) / DAY)
    const last = p.end - DAY
    if (days <= 1) return ['hour', p.start, p.start + 23 * 3600000]
    if (days <= 62) return ['day', p.start, last]
    return ['month', startOfMonth(p.start), startOfMonth(last)]
  }
  switch (p.kind) {
    case 'today':
      return ['hour', startOfDay(n), startOfDay(n) + 23 * 3600000]
    case 'week':
      return ['day', startOfWeek(n), addDays(startOfWeek(n), 6)]
    case 'year':
      return ['month', startOfYear(n), at(Y(n), 12, 1)]
    case 'all':
      return ['month', await firstMonth(c, branch), startOfMonth(n)]
    default:
      return ['day', startOfMonth(n), startOfDay(endOfMonth(n))]
  }
}
async function firstMonth(c: Ctx, branch: number | null): Promise<T> {
  const w: Win = { start: null, end: null, branch }
  const ds = [
    await pluck(one(c, sql`select min(ordered_at) as d${soldOrders(c, w)}`), 'd'),
    await pluck(
      one(c, sql`select min(journal_entries.entry_date) as d${posted(c, w, REVENUE)}`),
      'd'
    ),
    branch === null
      ? await pluck(
          one(c, sql`select min(journal_entries.entry_date) as d${posted(c, w, OPERATING)}`),
          'd'
        )
      : await pluck(one(c, sql`select min(spent_at) as d from expenses${spentCond(c, w)}`), 'd'),
  ].filter((d) => d) as string[]
  const first = ds.length ? Math.min(...ds.map(parse)) : c.now
  return Math.min(startOfMonth(first), startOfMonth(c.now))
}
/** Profitability::rows — سطرٌ لكلّ ساعةٍ أو يومٍ أو شهر، والفراغُ صفرٌ لا ثقب */
export async function rows(c: Ctx, p: Period, branch: number | null) {
  const [unit, from, to] = await axis(c, p, branch)
  const w: Win = { start: p.start, end: p.end, branch }
  const revenue = await creditByBucket(c, w, REVENUE, unit)
  const taxes = await creditByBucket(c, w, OUTPUT_TAX, unit)
  const sh = await creditByBucket(c, w, SHARES, unit)
  const cogs = await cogsByBucket(c, w, null, unit)
  const at0 = raw("'00'")
  const by = (col: string) => (unit === 'hour' ? at0 : bucketSql(col, unit))
  const grouped = (what: Frag, col: string, base: Frag) =>
    buckets(c, sql`select ${by(col)} as bucket, SUM(${what}) as v${base} group by bucket`)
  let spent: Buckets
  if (branch === null)
    spent = await grouped(
      DEBIT,
      'journal_entries.entry_date',
      posted(c, { ...w, branch: null }, OPERATING)
    )
  else {
    spent = await grouped(raw('amount'), 'spent_at', direct(c, w))
    const mix = async (sign: 1 | -1, more: Promise<Buckets>) => {
      for (const [k, v] of await more) spent.set(k, (spent.get(k) ?? 0) + sign * v)
    }
    await mix(1, grouped(raw('a.amount'), 'spent_at', shares(c, w)))
    await mix(-1, grouped(raw('amount'), 'booked_at', returned(c, w)))
    await mix(1, grouped(CREDIT, 'journal_entries.entry_date', atSale(c, w)))
    await mix(-1, grouped(raw('l.settled_net'), 'expenses.spent_at', onSheets(c, w)))
    await mix(-1, grouped(raw('oi.boutique_accrued'), 'expenses.spent_at', itemsOnSheets(c, w)))
  }
  const out: ({ key: string; period: string } & Derived)[] = []
  for (let cur = from, first = true; cur <= to; first = false) {
    const h = his(cur).slice(0, 2)
    const [key, label] =
      unit === 'hour'
        ? [h, h + ':00']
        : unit === 'month'
          ? [ym(cur), fY(c.locale, cur)]
          : [ymd(cur), ljF(c.locale, cur)]
    const tax = taxes.get(key) ?? 0
    const s = -(sh.get(key) ?? 0)
    // سجلٌّ بلا تاريخ يدخل أوّلَ سطرٍ في «كل الفترات» — كما يدخل الملخّص
    const e = (spent.get(key) ?? 0) + (first && p.kind === 'all' ? (spent.get('') ?? 0) : 0)
    out.push({
      key,
      period: label,
      ...derive((revenue.get(key) ?? 0) + tax + s, tax, cogs.get(key) ?? 0, e, s),
    })
    cur = unit === 'hour' ? cur + 3600000 : unit === 'month' ? addMonths(cur, 1) : cur + DAY
  }
  return out
}
