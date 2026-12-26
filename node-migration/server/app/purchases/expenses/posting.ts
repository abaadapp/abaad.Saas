/** C11 — المصروفُ في الدفتر: Books::{recordExpense,unpostExpense,restorePosting,…} وExpenseController::postToLedger */
import { type DateTime, now, parse, stamp } from '../../console/clock.js'
import { expenseAccount, liveEntries } from '../../console/support/books.js'
import { bankLeaf, post } from '../../console/support/ledger.js'
import { policyOn } from '../../console/support/policies.js'
import { round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { num, phpTrim, Refused, type Row, type Tx } from '../ctx.js'
import { EXPENSE, reverse } from '../support/ledger.js'
import { nextReference } from '../support/supplier_payments.js'
import { fit } from './books_period.js'
import { isPaid } from './index.js'
import { accrued, payNow, sheetOf } from './sheets.js'

const E = K.EXPENSES
const live = (x: Tx, e: Row) => liveEntries(x, EXPENSE, Number(e.id))
export const hasAccrual = async (x: Tx, e: Row): Promise<boolean> => (await live(x, e)).some((j) => j.source === E.ACCRUAL)
export async function entryDate(x: Tx, e: Row): Promise<DateTime | null> {
  const dates = (await live(x, e)).map((j) => String(j.entry_date)).sort()
  return dates.length ? parse(dates[0]) : null
}
/** قيدُ حركته في شاشة الماليّة حيّ */
async function movementIsLive(x: Tx, e: Row): Promise<boolean> {
  return Boolean(await x.one('select 1 from transactions t join journal_entries j on j.id = t.journal_entry_id where t.id = $1 and j.reversed_at is null', [e.transaction_id]))
}
export const bornOfAMovement = async (x: Tx, e: Row): Promise<boolean> => !(await live(x, e)).length && (await movementIsLive(x, e))
const postedElsewhere = async (x: Tx, e: Row): Promise<boolean> => e.payroll_key !== null || e.method === E.LOSS_METHOD || (await movementIsLive(x, e))

/** من أين خرج المال: الصندوق، أو البنكُ المسمّى على المصروف، أو الرئيسيّ */
async function payingLeaf(x: Tx, e: Row): Promise<string | Row> {
  const bank = (E.BANK_METHODS as readonly string[]).includes(phpTrim(e.method))
  if (!bank || !e.bank_account_id) return bank ? 'bank' : 'cash'
  if (!(await x.one('select 1 from bank_accounts where business_id = $1 and id = $2', [x.bid, e.bank_account_id])))
    throw new Refused(x.__('الحساب البنكي الذي خرج منه هذا المصروف لم يعد موجودًا — لا يُرحَّل إلى بنكٍ آخر بصمت. أعد تسمية الحساب أو راجع المحاسب.'))
  const leaf = await bankLeaf(x, x.bid, Number(e.bank_account_id))
  if (!leaf) throw new Refused(x.__('البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك.'))
  return leaf
}
/** Books::recordExpense */
export async function record(x: Tx, e: Row, at: DateTime | null = null, userId: number | null = null, note: string | null = null): Promise<void> {
  const entries = await live(x, e)
  if (entries.some((j) => j.source !== E.ACCRUAL && j.source !== E.RELEASE) || (await postedElsewhere(x, e))) return
  const settles = entries.some((j) => j.source === E.ACCRUAL)
  const sheet = await sheetOf(x, e)
  // سياسةُ المقدَّم (‎expense_prepaid‎) غيرُ متاحةٍ في Laravel، فلا يحمل مصروفٌ أشهرًا؛ ولو حُمل صفٌّ منها يومًا فلا يُقيَّد هنا خطأً
  if (at === null && num(e.prepaid_months) >= 2 && !settles && !sheet) throw new Error('prepaid expense: policy is not available')
  const amount = sheet ? await payNow(x, e, sheet.id) : round3(num(e.amount))
  if (amount <= 0) return
  const due = sheet !== null && (await accrued(x, sheet))
  await post(x, {
    bid: x.bid,
    description: fit(due ? x.__('سداد تسوية بوتيك: ') + (e.reference ?? '') : x.__('مصروف: ') + e.type, note),
    lines: [
      { account: due ? 'boutique_payable' : settles ? 'accrued_expenses' : await expenseAccount(x, e.type, x.bid), debit: amount, memo: e.description },
      { account: await payingLeaf(x, e), credit: amount },
    ],
    date: at ?? (due || settles || !e.spent_at ? now() : parse(String(e.spent_at))), // يومُ المصروف (وعند السداد يومُه اليوم)، وما استُحقّ من قبل يُطفأ اليوم
    source: E.SOURCE,
    branchId: e.branch_id,
    userId,
    from: { type: EXPENSE, id: Number(e.id), business_id: x.bid },
  })
}
export async function unpost(x: Tx, e: Row, reason: string, at: DateTime | null): Promise<void> {
  for (const j of await live(x, e)) await reverse(x, Number(j.id), at, Number(x.user.id), reason)
}
/** ExpenseController::postToLedger — صفُّ الحركة ثمّ القيدُ المزدوج */
export async function postPaid(x: Tx, e: Row, paidAt: DateTime | null): Promise<void> {
  const sheet = await sheetOf(x, e)
  const amount = sheet ? await payNow(x, e, sheet.id) : num(e.amount)
  const due = sheet !== null && (await accrued(x, sheet))
  const sheetRow = sheet !== null && (await policyOn(x, x.bid, E.CASH_ROWS))
  let movement: Row | null = null
  if (!sheet || amount > 0) {
    movement = await x.insert('transactions', {
      business_id: x.bid,
      branch_id: e.branch_id,
      reference: await nextReference(x),
      description: e.type + (e.description ? ' — ' + e.description : ''),
      method: e.method,
      bank_account_id: e.bank_account_id,
      type: 'مصروف',
      kind: sheetRow ? E.SHEET_KIND : null,
      amount,
      employee_name: e.employee_name,
      occurred_at: due ? stamp() : paidAt ? paidAt.toFormat('yyyy-MM-dd HH:mm:ss') : e.spent_at,
    })
    await x.update('expenses', e, { transaction_id: movement.id })
  }
  await record(x, e)
  if (sheetRow && movement) await x.update('transactions', movement, { journal_entry_id: (await live(x, e)).at(-1)?.id ?? null })
}
const lastReversal = async (x: Tx, e: Row): Promise<DateTime | null> => {
  const d = await x.scalar('select entry_date from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reverses_id is not null order by id desc limit 1', [EXPENSE, e.id])
  return d ? parse(d) : null
}
/** استعادةُ مصروف: أيُكتب له قيدٌ من جديد؟ وبأيّ يوم — يومِ عكسه، أو يومِه إن لم يُعكس له قيد */
export async function restorePosting(x: Tx, e: Row): Promise<{ at: DateTime | null; reversed: boolean }> {
  const reversal = isPaid(e) ? await lastReversal(x, e) : null
  const needed = isPaid(e) && !(await live(x, e)).length && !(await postedElsewhere(x, e))
  return { at: needed ? (reversal ?? (e.spent_at ? parse(e.spent_at) : now())) : null, reversed: reversal !== null }
}
/** كُتب له قيدٌ يومًا: عليه، أو على حركته، أو على المخزون */
export const hasHistory = async (x: Tx, e: Row): Promise<boolean> =>
  e.method === E.LOSS_METHOD ||
  Boolean(await x.one('select 1 from journal_entries where sourceable_type = $1 and sourceable_id = $2 limit 1', [EXPENSE, e.id])) ||
  Boolean(await x.one('select 1 from transactions where id = $1 and journal_entry_id is not null', [e.transaction_id]))
