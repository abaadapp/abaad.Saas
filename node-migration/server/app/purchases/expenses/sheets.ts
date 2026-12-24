/** C11 — ما يخصّ ورقةَ البوتيك من مصروفها: BoutiqueReturns::{sheetOf,reductions,payable} وBoutiqueHolds::{heldOn,payNow} قراءةً */
import { round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { num, type Row, type Tx } from '../ctx.js'

const H = K.HOLDS
export const sheetOf = (x: Tx, expense: Row) =>
  x.one('select * from boutique_settlements where business_id = $1 and expense_id = $2 limit 1', [expense.business_id, expense.id])

/** ما خُفّض من مستحقّ الورقة: مرتجعاتٌ تحمّلها البوتيك قبل سدادها، وخصومُ مطالباتٍ منها */
async function reductions(x: Tx, sheetId: number): Promise<number> {
  const notes = num(await x.scalar('select sum(amount) from boutique_returns where boutique_settlement_id = $1 and status = $2', [sheetId, H.REDUCED]))
  const offsets = num(await x.scalar('select sum(amount) from boutique_return_recoveries where boutique_settlement_id = $1 and kind = $2', [sheetId, H.OFFSET]))
  return round3(notes + offsets)
}
/** إشعاراتُ بندِ طلبٍ بهذه الأحوال — وهدفُ بند الفاتورة لا إشعارَ له */
const returned = async (x: Tx, hold: Row, statuses: readonly string[]): Promise<number> =>
  hold.boutique_invoice_line_id !== null || hold.order_item_id === null
    ? 0
    : round3(num(await x.scalar('select sum(amount) from boutique_returns where order_item_id = $1 and status = any($2)', [hold.order_item_id, statuses])))

async function heldIn(x: Tx, hold: Row): Promise<number> {
  if (hold.closed_at !== null) return 0
  const left = Math.max(0, round3(num(hold.amount) - ((await returned(x, hold, H.DECIDED)) - num(hold.decided_base))))
  const collected = await x.one(`select 1 from customer_invoices where customer_invoices.id = $1 and ${H.COLLECTED_SQL}`, [hold.customer_invoice_id])
  return collected ? Math.min(left, await returned(x, hold, H.PENDING)) : left
}
/** الموقوفُ سدادُه من الورقة: ما أُلغي تحصيلُه بعد صدورها */
export async function heldOn(x: Tx, sheetId: number): Promise<number> {
  const holds = await x.q(
    'select * from boutique_sheet_holds where boutique_settlement_id = $1 and boutique_component_due_id is null and live_key is not null and paid_before = false and withheld_at is null',
    [sheetId]
  )
  let held = 0
  for (const h of holds) held += await heldIn(x, h)
  return round3(held)
}
/** ما يخرج الآن: المبلغُ ناقصًا ما خُفّض منه وما أُوقف */
export async function payNow(x: Tx, expense: Row, sheetId: number): Promise<number> {
  const payable = Math.max(0, round3(num(expense.amount) - (await reductions(x, sheetId))))
  return Math.max(0, round3(payable - (await heldOn(x, sheetId))))
}
