/** C8 — سياقُ القراءة (server/app/reports) من طلب المتجر، وما يُقرأ من الرابط كما يراه `$request->query()` */
import type { LaravelRequest } from '../../core/validation/index.js'
import { isArr } from '../../core/validation/php.js'
import { appNow, type Ctx as ReportCtx } from '../../reports/context.js'
import { displayMoney } from '../../reports/money.js'
import { Period, type Query } from '../../reports/period.js'
import { Abort as ReportAbort, type Locale } from '../../reports/php.js'
import { run, type Frag, type Row } from '../../reports/sql.js'
import { db } from '../../t4/env.js'
import { currentBranchId } from '../../t5/shared.js'
import { paginateMeta, resolvePage } from '../../t5/php.js'
import { Abort, type Ctx } from '../../settings/http.js'

export type Reading = ReportCtx & { http: Ctx }
export const reading = (c: Ctx): Reading => ({
  db,
  bid: c.bid,
  locale: c.locale as Locale,
  user: c.user as never,
  now: appNow(),
  cap: null,
  http: c,
})
export const rows = (r: Reading, f: Frag): Promise<Row[]> => run(r.db, f)
export const row = async (r: Reading, f: Frag): Promise<Row | null> => {
  const [first] = await run(r.db, f)
  return first ?? null
}
export function queryOf(request: LaravelRequest): Query {
  return Object.fromEntries(
    [...request.all.entries()].map(([k, v]) => [String(k), isArr(v) ? v.values() : v])
  )
}
/** ‎(string) $request->query($key)‎ */
export const text = (q: Query, key: string): string => {
  const v = q[key]
  return typeof v === 'string' ? v : ''
}
/** ‎$request->only(...)‎: ما وصل وحده ولو فارغًا */
export const only = (q: Query, keys: string[]): Query =>
  Object.fromEntries(keys.filter((k) => Object.hasOwn(q, k)).map((k) => [k, q[k]]))
/** فترةٌ غيرُ صالحة في الرابط ⇒ 422 كما في ReportingPeriod */
export function period(r: Reading, q: Query, def: string | Period, legacy: string[] = []): Period {
  try {
    return Period.fromQuery({ now: r.now, locale: r.locale }, q, def, legacy)
  } catch (e) {
    if (e instanceof ReportAbort) throw new Abort(e.status, e.message)
    throw e
  }
}
export const everything = (r: Reading): Period => Period.all({ now: r.now, locale: r.locale })
export const branchNow = (r: Reading): Promise<number | null> =>
  currentBranchId(r.bid, r.http.session)
/** Demo::money — بعملة العرض */
export const moneyOf = (r: Reading): Promise<(v: number) => string> =>
  displayMoney(r, r.http.session.display_currency ?? null)

export const pageNumber = (q: Query): number => {
  const v = q.page
  return resolvePage(typeof v === 'string' ? v : undefined)
}
/** ‎paginate($per)->withQueryString()‎ ثمّ Pagination::meta */
export function pagination(r: Reading, q: Query, total: number, per: number, shown: number) {
  const { request } = r.http.http
  const url = `${request.protocol()}://${request.host()}${request.url().split('?')[0]}`
  const pairs = Object.entries(q).map(
    ([k, v]) => [k, v === null || v === undefined ? null : String(v)] as [string, string | null]
  )
  return paginateMeta(total, per, pageNumber(q), shown, url, pairs)
}
/** Sort::params */
export const sortParams = (q: Query, allowed: Record<string, string>) => ({
  sort: Object.hasOwn(allowed, text(q, 'sort')) ? text(q, 'sort') : null,
  dir: q.dir === 'asc' ? 'asc' : 'desc',
})
/** Sort::apply: «عمود اتّجاه» لما يُسمح به، وإلّا الافتراضيّ */
export const sortSql = (q: Query, allowed: Record<string, string>, fallback: string): string => {
  const { sort, dir } = sortParams(q, allowed)
  return sort === null ? fallback : `${allowed[sort]} ${dir}`
}
