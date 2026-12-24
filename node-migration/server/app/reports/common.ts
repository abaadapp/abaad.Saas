/** C2 — ما تشترك فيه التقارير: المرشِّحات والقصّ والمنتقيات. */
import { Period } from './period.js'
import { t, truthy } from './php.js'
import { capNum, categoryName, q, type Ctx } from './context.js'
import { raw, sql } from './sql.js'

/** مرشِّحاتُ التقرير: قيمُ الرابط، و`_period` الفترةُ مقروءةً مرّةً (null حين لا فترة) */
export type Filters = Record<string, unknown> & { _period?: Period | null }
export type Report = Record<string, any>

export const periodOf = (c: Ctx, f: Filters, def = 'month'): Period =>
  f._period ?? Period.preset(c, typeof f.range === 'string' ? f.range : def)
export const pick = (f: Filters, key: string): string | null =>
  typeof f[key] === 'string' && f[key] !== '' ? (f[key] as string) : null
export const capped = (c: Ctx, rows: any[], total: number) => ({
  rows,
  truncated: total > capNum(c) ? { shown: rows.length, total } : null,
})
export const take = <A>(c: Ctx, rows: A[]): A[] => (c.cap === null ? rows : rows.slice(0, c.cap))

export function datesLabel(c: Ctx, f: Filters, from: string | null, to: string | null): string {
  const p = f._period ?? null
  if (from === null || to === null) return p ? p.label() : t(c.locale, 'كل الفترات')
  const dates = `${from} → ${to}`
  return p && !p.preset && p.kind !== 'custom' ? `${p.label()} (${dates})` : dates
}
export const branchOptions = async (c: Ctx) =>
  await q(
    c,
    sql`select id, name
    from branches
    where business_id = ${c.bid}
    and deleted_at is null
    order by id asc`
  ).then((found) => found.map((b) => ({ value: String(b.id), label: b.name })))
export const categoryOptions = async (c: Ctx) =>
  await q(
    c,
    sql`select id, name, name_en from categories where business_id = ${c.bid} order by name asc`
  ).then((found) =>
    found.map((x) => ({ value: String(x.id), label: categoryName(c.locale, x.name, x.name_en) }))
  )
/** القيمُ المكتوبةُ فعلًا في عمود — DISTINCT بلا ترتيب كما في Laravel (انظر LARAVEL-DIFFERENCES، قسم C2) */
export const distinct = async (
  c: Ctx,
  table: string,
  col: string,
  soft = false
): Promise<string[]> =>
  await q(
    c,
    sql`select distinct ${raw(col)}
    from ${raw(table)}
    where business_id = ${c.bid}${raw(soft ? ' and deleted_at is null' : '')}`
  ).then((found) => found.map((r) => r[col]).filter(truthy))
export const same = (v: string) => ({ value: v, label: v })
