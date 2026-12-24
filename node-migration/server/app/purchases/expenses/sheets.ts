/** C11 — ما يخصّ ورقةَ البوتيك من مصروفها: BoutiqueReturns::{sheetOf,reductions,payable} وBoutiqueHolds::{heldOn,payNow} قراءةً */
import { stamp } from '../../console/clock.js'
import { round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { num, today, type Row, type Tx } from '../ctx.js'

const H = K.HOLDS
/** ما عُلّق ولم يُحسم ولم تُسدَّد الورقةُ دونه */
const OPEN = 'boutique_settlement_id = $1 and boutique_component_due_id is null and live_key is not null and paid_before = false and withheld_at is null'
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
  const holds = await x.q(`select * from boutique_sheet_holds where ${OPEN}`, [sheetId])
  let held = 0
  for (const h of holds) held += await heldIn(x, h)
  return round3(held)
}
/** ما يخرج الآن: المبلغُ ناقصًا ما خُفّض منه وما أُوقف */
export async function payNow(x: Tx, expense: Row, sheetId: number): Promise<number> {
  const payable = Math.max(0, round3(num(expense.amount) - (await reductions(x, sheetId))))
  return Math.max(0, round3(payable - (await heldOn(x, sheetId))))
}

/** Boutiques::accrued — أقُيّد مستحقُّها يومَ صدورها (أو يومَ البيع)؟ */
export const accrued = async (x: Tx, sheet: Row): Promise<boolean> =>
  num(sheet.accrued_at_sale) > 0 ||
  Boolean(
    await x.one(
      'select 1 from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 and posted = true and reverses_id is null and reversed_at is null limit 1',
      [sheet.business_id, 'App\\Models\\BoutiqueSettlement', sheet.id, K.EXPENSES.SHEET_ACCRUAL]
    )
  )
/** BoutiqueHolds::paying — سدادٌ قرأ ما عُلّق يكتب صفَّه قبل الوسم؛ وبغيره تردّه القاعدة */
export async function paying(x: Tx, expense: Row, sheet: Row, amount: number, held: number): Promise<void> {
  const row = { business_id: expense.business_id, boutique_settlement_id: sheet.id, amount, held, created_by: x.user.id }
  const seen = await x.one('select * from boutique_sheet_payments where expense_id = $1 limit 1', [expense.id])
  if (seen) await x.update('boutique_sheet_payments', seen, row)
  else await x.insert('boutique_sheet_payments', { expense_id: expense.id, ...row })
}
/** BoutiqueReturns::onSheetPaid ثمّ BoutiqueHolds::withhold — ما خُفّض به يدخل الدفترَ يومَ السداد، وما عُلّق يبقى دَينًا بصفّه */
export async function paid(x: Tx, sheet: Row): Promise<void> {
  await x.q('update boutique_returns set booked_at = $2, updated_at = $3 where boutique_settlement_id = $1 and status = $4 and booked_at is null', [sheet.id, today(), stamp(), H.REDUCED])
  for (const h of await x.q(`select * from boutique_sheet_holds where ${OPEN} for update`, [sheet.id])) {
    const held = await heldIn(x, h)
    if (held > 0) await x.update('boutique_sheet_holds', h, { withheld_at: stamp(), withheld_amount: held, reduced_base: await returned(x, h, [H.REDUCED]) }, { withheld_at: 'datetime' })
  }
}
