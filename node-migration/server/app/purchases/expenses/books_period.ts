/** C11 — BooksPeriod لتصحيح المصروف: أيعبر حدَّ شهر، وأين يُسجَّل */
import { type DateTime, day, now, parse } from '../../console/clock.js'
import { booksClosedThrough, filedThrough } from '../../console/support/ledger.js'
import * as P from '../../settings/permissions.js'
import type { Tx } from '../ctx.js'

export type Context = { closed: DateTime | null; declared: boolean; owner: boolean }
export async function context(x: Tx): Promise<Context> {
  const [books, filed] = [await booksClosedThrough(x, x.bid), await filedThrough(x, x.bid)]
  return { closed: books && filed ? (books > filed ? books : filed) : (books ?? filed), declared: books !== null, owner: P.isOwner(x.user) }
}
export const status = (c: Context, date: DateTime): 'open' | 'closed' | 'unknown' =>
  c.closed && date <= c.closed ? 'closed' : date >= now().startOf('month') || c.declared ? 'open' : 'unknown'
export const crosses = (entryDate: DateTime): boolean => entryDate.toFormat('yyyy-MM') !== now().toFormat('yyyy-MM')

/** ما تعرضه الشاشةُ قبل أن يُسأل التاجر */
export function describe(c: Context, entryDate: string | null) {
  const at = entryDate === null ? null : parse(entryDate)
  const closed_through = c.closed ? day(c.closed) : null
  if (at === null || !crosses(at)) return { crosses: false, entry_date: at ? day(at) : null, status: null, original_allowed: false, closed_through }
  const s = status(c, at)
  return { crosses: true, entry_date: day(at), status: s, original_allowed: s === 'open' && c.owner, closed_through }
}
