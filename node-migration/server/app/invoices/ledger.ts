/** C6 — الدفترُ لهذا القسم: ترحيلُ C3 وعكسُ C7 */
import { assertOpen, bankLeaf, ClosedPeriod, LedgerRefused, post as postOnce, type Line } from '../console/support/ledger.js'
import type { DateTime } from '../console/clock.js'
import { reverse as reversed } from '../finance/support/ledger.js'
import { Refused, type Books, type Row } from './kit.js'

export { assertOpen, bankLeaf, ClosedPeriod, LedgerRefused, type Line }
/** ‎Ledger::post‎ — والقيدُ غيرُ المتوازن RuntimeException في Laravel يلتقطها المتحكّم، وفي نقل C3 خطأٌ عامّ */
const plain = (e: any): never => {
  throw Object.getPrototypeOf(e) === Error.prototype ? new Refused(e.message) : e
}
export const post: typeof postOnce = (x, a) => postOnce(x, a).catch(plain)

/** القيدُ الحيُّ لمستند — ‎whereNull('reversed_at')‎ */
export const liveOf = (x: Books, bid: number, type: string, id: number): Promise<Row | null> =>
  x.one('select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and reversed_at is null order by id limit 1', [bid, type, id])

/** ‎Ledger::reverse‎ من نقل C7 (المطابقُ في مقارنة C13؛ لا يسأل من سياقه إلّا ما في الأساس)، ورفضُه ‎RuntimeException‎ كما في الترحيل */
export const reverse = (x: Books, entryId: number, o: { date?: DateTime; userId: number | null; reason?: string | null }): Promise<Row | null> =>
  reversed(x as never, entryId, o.date ?? null, o.userId, o.reason ?? null).catch(plain)
