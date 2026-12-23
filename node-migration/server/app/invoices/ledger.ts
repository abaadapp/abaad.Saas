/** C6 — ‎Ledger::reverse‎: عكسُ قيدٍ حيٍّ بقيدٍ جديد، فوق ترحيل C3 */
import { now, stamp } from '../console/clock.js'
import { assertOpen, bankLeaf, ClosedPeriod, LedgerRefused, post as postOnce, type Line } from '../console/support/ledger.js'
import type { DateTime } from '../console/clock.js'
import { num, Refused, type Books, type Row } from './kit.js'

export { assertOpen, bankLeaf, ClosedPeriod, LedgerRefused, type Line }
/** ‎Ledger::post‎ — والقيدُ غيرُ المتوازن RuntimeException في Laravel يلتقطها المتحكّم، وفي نقل C3 خطأٌ عامّ */
export const post: typeof postOnce = (x, a) =>
  postOnce(x, a).catch((e) => {
    throw Object.getPrototypeOf(e) === Error.prototype ? new Refused(e.message) : e
  })
const cut = (s: string, n: number) => [...s].slice(0, n).join('')

/** القيدُ الحيُّ لمستند — ‎whereNull('reversed_at')‎ */
export const liveOf = (x: Books, bid: number, type: string, id: number): Promise<Row | null> =>
  x.one('select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and reversed_at is null order by id limit 1', [bid, type, id])

export const reverse = (x: Books, entryId: number, o: { date?: DateTime; userId: number | null; reason?: string | null }): Promise<Row | null> =>
  x.tx(async () => {
    const original = await x.one('select * from journal_entries where id = $1 for update', [entryId])
    if (!original || original.reversed_at !== null) return null
    const lines: Line[] = []
    for (const l of await x.q('select * from journal_lines where journal_entry_id = $1 order by id', [entryId]))
      lines.push({ account: (await x.one('select * from accounts where id = $1', [l.account_id]))!, debit: num(l.credit), credit: num(l.debit), memo: l.memo })
    if (lines.length < 2) return null
    const tail = o.reason ? ' — ' + o.reason : ''
    const description = cut(cut(x.__('عكس: ') + original.description, Math.max(0, 255 - [...tail].length)) + tail, 255)
    const from = original.sourceable_id === null ? null : { type: original.sourceable_type, id: original.sourceable_id, business_id: original.business_id }
    const reversal = await post(x, {
      bid: original.business_id, description, lines, date: o.date ?? now(), source: cut(x.__('عكس ') + original.source, 30), branchId: original.branch_id, userId: o.userId, from, unwinding: true,
    })
    await x.q('update journal_entries set reverses_id = $2, updated_at = $3 where id = $1', [reversal.id, original.id, stamp()])
    await x.q('update journal_entries set reversed_at = $2, updated_at = $2 where id = $1', [original.id, stamp()])
    return reversal
  })
