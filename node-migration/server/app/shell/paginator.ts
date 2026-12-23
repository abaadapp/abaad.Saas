/** C10 — ‎LengthAwarePaginator::toArray()‎ كما تصل إلى Inertia: الصفوفُ وروابطُ الصفحات بنافذتها (onEachSide = 3) ونصوصها */
import { PhpArray } from '../core/validation/php.js'
import { httpBuildQuery } from '../settings/php.js'
import { laravelBase } from '../t4/env.js'
import { S } from './constants.js'
import type { Web } from './web.js'

const SIDE = 3
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
/** UrlWindow: أرقامُ الصفحات، وnull موضعُ «...» */
export function pageWindow(page: number, last: number): (number | null)[] {
  if (last < SIDE * 2 + 8) return range(1, last)
  const near = SIDE + 4
  const end = [last - 1, last]
  if (page <= near) return [...range(1, near + SIDE), null, ...end]
  if (page > last - near) return [1, 2, null, ...range(last - (near + SIDE - 1), last)]
  return [1, 2, null, ...range(page - SIDE, page + SIDE), null, ...end]
}
export function paginator<T>(w: Web, data: T[], total: number, perPage: number, page: number) {
  const path = laravelBase + w.http.request.url(false).replace(/\/+$/, '')
  const last = Math.max(Math.ceil(total / perPage), 1)
  const url = (n: number) => {
    const query = PhpArray.of([...w.query.entries()].filter(([k]) => k !== 'page'))
    query.set('page', n)
    return `${path}?${httpBuildQuery(query)}`
  }
  const from = data.length ? (page - 1) * perPage + 1 : null
  const before = page > 1 ? page - 1 : null
  const after = page < last ? page + 1 : null
  const { previous, next } = (S.PAGINATION as Record<string, Record<string, string>>)[w.locale]
  const edge = (to: number | null, label: string) => ({
    url: to && url(to),
    label,
    page: to,
    active: false,
  })
  return {
    current_page: page,
    data,
    first_page_url: url(1),
    from,
    last_page: last,
    last_page_url: url(last),
    links: [
      edge(before, previous),
      ...pageWindow(page, last).map((n) =>
        n === null
          ? { url: null, label: '...', active: false }
          : { url: url(n), label: String(n), page: n, active: n === page }
      ),
      edge(after, next),
    ],
    next_page_url: after && url(after),
    path,
    per_page: perPage,
    prev_page_url: before && url(before),
    to: from === null ? null : from + data.length - 1,
    total,
  }
}
