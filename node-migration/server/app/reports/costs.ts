/** C2 — CostsAndLosses: التكاليفُ والخسائرُ من دفتر الأستاذ وحده، مصنّفةً ومقارنةً، وتفصيلُ السطور. */
import { C } from './constants.js'
import {
  Abort,
  DAY,
  daysIn,
  filled,
  filterInt,
  fl,
  parse,
  r3,
  round,
  startOfMonth,
  strcmp,
  sum,
  t,
  truthy,
  ymd,
} from './php.js'
import { one, q, type Ctx } from './context.js'
import { type Frag, list, NONE, pluck, raw, sql, when } from './sql.js'
import { datesLabel, type Filters, type Report } from './common.js'
import { previousWindow } from './waste.js'

const { STR, CLASS } = C
const CATS = C.COST_CATEGORIES as Record<string, string>
const KEYS = Object.keys(CATS)
export type Scope = {
  from: string | null
  to: string | null
  branch_id: number | null
  category: string | null
  branch_ids: number[] | null
}

/** فروعُ المقيَّد (branch_user) — null: لا قيد */
export async function allowedBranches(c: Ctx): Promise<number[] | null> {
  if (c.user === null) return null
  const rows = await q(
    c,
    sql`select branches.id, branches.business_id
    from branches
    inner join branch_user on branches.id = branch_user.branch_id
    where branch_user.user_id = ${c.user.id}`
  )
  return rows.length ? rows.filter((r) => r.business_id === c.bid).map((r) => r.id) : null
}
const dateOf = (v: unknown): string | null => {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null
  return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= daysIn(+m[1], +m[2]) ? m[0] : null
}
export async function scopeOf(c: Ctx, f: Filters): Promise<Scope> {
  let from: string | null = null
  let to: string | null = null
  if (!(f._period && f._period.start === null)) {
    from = dateOf(f.from) ?? ymd(startOfMonth(c.now))
    to = dateOf(f.to) ?? ymd(c.now)
    if (from > to) [from, to] = [to, from]
  }
  const allowed = await allowedBranches(c)
  const given = f.branch_id ?? null
  let branch: number | null = null
  if (given !== null && given !== '') {
    const id = filterInt(given)
    if (
      id === false ||
      !(await one(
        c,
        sql`select 1 as x from branches where business_id = ${c.bid} and branches.id = ${id} limit 1`
      ))
    )
      throw new Abort(404)
    if (allowed !== null && !allowed.includes(id)) throw new Abort(403)
    branch = id
  }
  return {
    from,
    to,
    branch_id: branch,
    category: typeof f.category === 'string' && Object.hasOwn(CATS, f.category) ? f.category : null,
    branch_ids: branch === null ? allowed : null,
  }
}
const previous = (s: Scope): Scope | null =>
  s.from === null || s.to === null ? null : { ...s, ...previousWindow(s.from, s.to) }
const next = (d: string) => ymd(parse(d) + DAY)
const inBranches = (col: string, ids: number[] | null): Frag =>
  ids === null ? NONE : ids.length ? sql` and ${raw(col)} in (${list(ids)})` : raw(' and 0 = 1')

function lines(c: Ctx, s: Scope): Frag {
  const byCat = [...new Set(Object.values(C.COST_BY_KEY))]
    .map(
      (cat) =>
        ` WHEN a.system_key IN (${Object.entries(C.COST_BY_KEY)
          .filter(([, v]) => v === cat)
          .map(([k]) => `'${k}'`)
          .join(',')}) THEN '${cat}'`
    )
    .join('')
  const category = sql`CASE
    WHEN COALESCE(orig.source, je.source) = ${STR.STOCK_LOSS_SOURCE} THEN 'inventory_losses'
    WHEN COALESCE(orig.sourceable_type, je.sourceable_type) = ${CLASS.FixedAsset} AND (a.system_key IS NULL OR a.system_key <> 'depreciation') THEN 'asset_disposal_losses'${raw(byCat)}
    ELSE 'other'
    END`
  return sql`
    from (select jl.id as line_id, je.id as entry_id, je.number, je.entry_date, je.description,
    je.source, je.sourceable_type, je.sourceable_id, je.reverses_id, b.name as branch,
    jl.account_id, a.code, a.name, a.name_en, jl.memo, (jl.debit - jl.credit) as net,
    ${category} as category from journal_lines as jl
    inner join journal_entries as je on je.id = jl.journal_entry_id
    inner join accounts as a on a.id = jl.account_id
    left join journal_entries as orig on orig.id = je.reverses_id
    left join branches as b on b.id = je.branch_id where je.business_id = ${c.bid}
    and a.business_id = ${c.bid} and je.posted = true and a.type = ${STR.EXPENSE_TYPE}${when(s.from !== null, () => sql` and je.entry_date >= ${s.from}`)}${when(s.to !== null, () => sql` and je.entry_date < ${next(s.to!)}`)}${when(s.branch_id !== null, () => sql` and je.branch_id = ${s.branch_id}`)}${inBranches('je.branch_id', s.branch_ids)}) as x
    where true${when(s.category !== null, () => sql` and x.category = ${s.category}`)}`
}
type Amount = {
  category: string
  account_id: number
  code: string
  name: string
  name_en: string | null
  amount: number
}
const amounts = async (c: Ctx, s: Scope): Promise<Map<string, Amount>> =>
  new Map(
    await q(
      c,
      sql`select x.category, x.account_id, x.code, x.name, x.name_en, SUM(x.net) as amount${lines(c, s)}
    group by x.category, x.account_id, x.code, x.name, x.name_en`
    ).then((found) =>
      found.map((r) => [
        `${r.category}:${r.account_id}`,
        {
          category: r.category,
          account_id: r.account_id,
          code: String(r.code ?? ''),
          name: String(r.name ?? ''),
          name_en: r.name_en,
          amount: r3(fl(r.amount)),
        },
      ])
    )
  )
const accountName = (c: Ctx, name: string, en: string | null) =>
  c.locale === 'en' && filled(en) ? en : t(c.locale, name)

function change(current: number, was: number | null, total: number | null) {
  return {
    delta: was === null ? null : r3(current - was),
    change_pct: was !== null && was > 0 ? round(((current - was) / was) * 100, 1) : null,
    ...(total !== null ? { share: total > 0 ? round((current / total) * 100, 1) : null } : {}),
  }
}
export async function report(c: Ctx, s: Scope) {
  const now = await amounts(c, s)
  const w = previous(s)
  const was = w ? await amounts(c, w) : new Map<string, Amount>()
  const ids = [...new Set([...now.keys(), ...was.keys()])]
  const cats = KEYS.map((key) => {
    const rows = ids
      .map((id) => ({ id, r: now.get(id) ?? was.get(id)! }))
      .filter(({ r }) => r.category === key)
      .map(({ id, r }) => ({
        category: key,
        account_id: r.account_id,
        code: r.code,
        account: accountName(c, r.name, r.name_en),
        current: now.get(id)?.amount ?? 0,
        previous: w ? (was.get(id)?.amount ?? 0) : null,
      }))
      .sort((a, b) => strcmp(a.code, b.code))
    return {
      key,
      label: t(c.locale, CATS[key]),
      current: r3(sum(rows, (r) => r.current)),
      previous: w ? r3(sum(rows, (r) => r.previous!)) : null,
      rows,
    }
  })
  const summarise = (f: 'current' | 'previous') => {
    const of = (keys: readonly string[]) =>
      r3(keys.reduce((a, k) => a + (cats.find((x) => x.key === k)![f] ?? 0), 0))
    return {
      total: of(KEYS),
      cost_of_sales: of(['cost_of_sales']),
      operating: of(C.COST_OPERATING),
      losses: of(C.COST_LOSSES),
      other: of(['other']),
    }
  }
  const summary = summarise('current')
  const before = w ? summarise('previous') : null
  return {
    summary,
    previousSummary: before,
    comparison: (Object.keys(summary) as (keyof typeof summary)[]).map((key) => ({
      key,
      current: summary[key],
      previous: before?.[key] ?? null,
      ...change(summary[key], before?.[key] ?? null, null),
    })),
    categories: cats.map((x) => ({
      ...x,
      rows: x.rows.map((r) => ({ ...r, ...change(r.current, r.previous, summary.total) })),
      ...change(x.current, x.previous, summary.total),
    })),
  }
}
async function reconciliation(c: Ctx, s: Scope) {
  const base = sql`
    from expenses
    where expenses.business_id = ${c.bid}
    and expenses.payroll_key is null${when(s.from !== null, () => sql` and spent_at >= ${s.from}`)}${when(s.to !== null, () => sql` and spent_at < ${next(s.to!)}`)}${when(s.branch_id !== null, () => sql` and expenses.branch_id = ${s.branch_id}`)}${inBranches('expenses.branch_id', s.branch_ids)}`
  const get = (cond: Frag) =>
    one(
      c,
      sql`select count(*) as n, sum(amount) as s${base}${cond} and expenses.deleted_at is null`
    )
  const a = await get(sql`
    and (status is null or status = ${STR.PAID})
    and expenses.id not in (select sourceable_id from journal_entries where business_id = ${c.bid}
    and sourceable_type = ${CLASS.Expense} and reversed_at is null and reverses_id is null)`)
  const b = await get(sql` and status != ${STR.PAID}`)
  return {
    unposted_count: a.n,
    unposted_amount: r3(fl(a.s)),
    unpaid_count: b.n,
    unpaid_amount: r3(fl(b.s)),
  }
}
export async function costs(c: Ctx, f: Filters): Promise<Report> {
  const s = await scopeOf(c, f)
  const rep = await report(c, s)
  const l = c.locale
  const name =
    s.branch_id !== null
      ? ((await pluck(
          one(c, sql`select name from branches where branches.id = ${s.branch_id} limit 1`),
          'name'
        )) ?? null)
      : null
  const allowed = await allowedBranches(c)
  const scopeName =
    name !== null
      ? t(l, 'فرع :name', { name })
      : t(l, allowed !== null ? 'فروعي' : 'النشاط بالكامل')
  return {
    ...rep,
    rows: rep.categories.flatMap((x) => x.rows.map((r) => ({ category_label: x.label, ...r }))),
    truncated: null,
    scope: {
      from: s.from,
      to: s.to,
      branch_id: s.branch_id,
      category: s.category,
      name: scopeName,
      restricted: allowed !== null,
      previous: previous(s),
    },
    reconciliation: await reconciliation(c, s),
    periodLabel: `${datesLabel(c, f, s.from, s.to)} — ${scopeName}`,
    options: {
      branches: await q(
        c,
        sql`select id, name
      from branches
      where business_id = ${c.bid}${inBranches('id', allowed)}
      and branches.deleted_at is null
      order by id asc`
      ).then((found) => found.map((b) => ({ value: String(b.id), label: b.name }))),
      categories: KEYS.map((k) => ({ value: k, label: t(l, CATS[k]) })),
    },
  }
}
const PER_PAGE = 50
/** CostsAndLosses::drill — سطورُ الفئة أو الحساب، صفحةً صفحة */
export async function drill(c: Ctx, s: Scope, account: number | null, given = 1) {
  const from = sql`${lines(c, s)}${when(account !== null, () => sql` and x.account_id = ${account}`)}`
  const agg = await one(c, sql`select sum(x.net) as s, count(*) as n${from}`)
  const last = Math.max(1, Math.ceil(agg.n / PER_PAGE))
  const page = Math.min(Math.max(1, given), last)
  const rows = await q(
    c,
    sql`select *${from}
    order by x.entry_date asc, x.entry_id asc, x.line_id asc
    limit ${raw(String(PER_PAGE))} offset ${raw(String((page - 1) * PER_PAGE))}`
  )
  return {
    total: r3(fl(agg.s)),
    count: agg.n,
    page,
    last_page: last,
    lines: rows.map((r) => ({
      id: r.line_id,
      date: String(r.entry_date ?? '').slice(0, 10),
      number: r.number,
      description: r.description,
      memo: r.memo,
      branch: r.branch,
      account: accountName(c, String(r.name ?? ''), r.name_en),
      code: r.code,
      category: t(c.locale, CATS[r.category] ?? CATS.other),
      net: r3(fl(r.net)),
      source: t(c.locale, String(r.source ?? '')),
      reference: truthy(r.sourceable_type)
        ? `${String(r.sourceable_type).split('\\').pop()} #${r.sourceable_id ?? ''}`
        : null,
      reversal: r.reverses_id !== null,
    })),
  }
}
