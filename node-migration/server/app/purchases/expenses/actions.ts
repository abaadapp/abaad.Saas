/** C11 — ما يُفعل بالمصروف: السدادُ والحذفُ وتغييرُ النطاق (ExpenseController)، والاستعادةُ والمحو (TrashController) */
import { type DateTime, now, stamp } from '../../console/clock.js'
import { openOr } from '../../console/support/ledger.js'
import { policyOn } from '../../console/support/policies.js'
import * as rules from '../../core/validation/generated/admin_expense_controller.js'
import { restoreExpense } from '../../core/validation/generated/admin_trash_controller.js'
import * as P from '../../settings/permissions.js'
import { K } from '../constants.js'
import { key, lockShop, num, notFound, PERM, phpTrim, Refused, runtimeMessage, today, type Row, type Tx } from '../ctx.js'
import { Abort, allow, back, forgetFile, routeUrl, streamFile, type LaravelRequest, type Reply } from '../http.js'
import { type Correction, crosses, fit, Invalid, reason, resolve } from './books_period.js'
import { isPaid, isPayroll, paysSheets } from './index.js'
import * as Posting from './posting.js'
import * as Scope from './scope.js'
import * as Sheets from './sheets.js'
import { ackFrom, clearExpense, deskOf, log as logOverlap, OverlapRefused, suspects } from '../support/overlap.js'
import { jsonEncode } from '../../core/validation/php.js'

const E = K.EXPENSES
/** رفضٌ بسببه: يُعرض ولا يُسجَّل عطبًا */
class SettlementRefused extends Refused {}
const payrollRefusal = (x: Tx) => x.__('هذا مصروف راتب موظّف: يُسدَّد من شاشة صرف الرواتب ولا يُحذف ولا يُعدَّل من المصروفات.')
const sheetRefusal = (x: Tx, sheet: Row) => x.__('هذا مصروف ورقة تسوية البوتيك :number، فلا يُحذف: حذفُه لا يُلغي الورقة، ويُظهر مستحقَّها كأنّه لم يُدفع.', { number: sheet.number })
const refused = (errors: Record<string, string>): Reply => ({ back: true, errors, input: false })
/** وسيطُ المسار ‎may:expense.delete‎ */
const mayDelete = (x: Tx): void => {
  if (!x.may(PERM.EXPENSE_DELETE)) throw new Abort(403, x.__('ليس لديك صلاحية لهذا الإجراء.'))
}
const idOf = (x: Tx) => x.http.http.params.id
const expenseOf = (x: Tx, trashed = false, lock = false) =>
  x.one(`select * from expenses where business_id = $1 and id = $2 and deleted_at is ${trashed ? 'not ' : ''}null limit 1${lock ? ' for update' : ''}`, [x.bid, key(idOf(x))])
async function found(x: Tx, trashed = false): Promise<Row> {
  const e = await expenseOf(x, trashed)
  if (!e) throw notFound('Expense', idOf(x))
  return e
}
/** المتجرُ قبل المصروف — ترتيبٌ واحد لأبواب المصروف كلِّها؛ ومن حُذف أو استُعيد بين قراءته والقفل ‎404‎ */
async function locked(x: Tx, trashed = false): Promise<Row> {
  await lockShop(x)
  const e = await expenseOf(x, trashed, true)
  if (!e) throw new Abort(404)
  return e
}
/** ExpenseController::postingFailed — سببُ السقوط يُقيَّد خارج المعاملة الساقطة */
export async function failed(x: Tx, e: unknown, fallback = 'تعذّر ترحيل المصروف إلى الدفتر — لم يُسجَّل شيء.'): Promise<string> {
  let message: string | null = null
  // ‎ValidationException‎ ليست RuntimeException: نصُّها في السجلّ، والاحتياطيُّ على الشاشة
  if (e instanceof Invalid) {
    await x.log('updated', fit('تعذّر ترحيل قيد مصروف: ' + e.message, null), { type: 'expense' })
    return x.__(fallback)
  }
  try {
    message = runtimeMessage(x, e)
  } catch {
    console.error(e)
  }
  await x.log('updated', fit('تعذّر ترحيل قيد مصروف: ' + (message ?? 'error'), null), { type: 'expense' })
  return message ?? x.__(fallback)
}
const pass = (e: unknown) => e instanceof Invalid || e instanceof Abort
const correctionOf = async (request: LaravelRequest, set = rules.correction()): Promise<Correction> => {
  const data = await request.validateSet(set)
  return { mode: data.correction ?? null, reason: data.correction_reason ?? null }
}

export async function pay(x: Tx, request: LaravelRequest): Promise<Reply> {
  const expense = await found(x)
  if (isPayroll(expense)) return refused({ pay: payrollRefusal(x), method: payrollRefusal(x) })
  if (!paysSheets(x) && (await Sheets.sheetOf(x, expense))) throw new Abort(403, x.__('ليس لديك صلاحية على مال البوتيكات.'))
  const data = await request.validateSet(rules.markPaid())
  const ack = await ackFrom(request)
  const method: string | null = data.method ?? null
  let bank: number | null = null
  if (data.bank_account_id && (E.BANK_METHODS as readonly string[]).includes(phpTrim(method ?? expense.method)) && (await policyOn(x, x.bid, E.BANK_CHOICE))) {
    if (!(await x.one('select 1 from bank_accounts where business_id = $1 and id = $2', [x.bid, key(data.bank_account_id)]))) return { back: true, errors: { bank_account_id: x.__('هذا الحساب البنكي ليس من حسابات متجرك.') } }
    bank = Number(data.bank_account_id)
  }
  const already = () => back({ msg: x.__('الفاتورة مسدَّدة أصلًا'), type: 'info' })
  if (isPaid(expense)) return already()
  let paid: boolean
  try {
    paid = await x.tx(async () => {
      const e = await locked(x)
      if (isPaid(e)) return false
      const sheet = await Sheets.sheetOf(x, e)
      // مصروفٌ آجلٌ قد يغطّي سندات سُجّلت بعده أو قبله — وما أُقرّ عنه عند كتابته لا يُسأل عنه ثانيةً
      if (e.overlap_ack === null && !sheet) {
        const given = await clearExpense(deskOf(x), String(e.type), num(e.amount), String(e.spent_at ?? today()).slice(0, 10), ack)
        if (given) {
          await x.update('expenses', e, { overlap_ack: jsonEncode(given) })
          await logOverlap(deskOf(x), `سداد المصروف ${e.reference ?? ''}`, given, Number(e.id))
        }
      }
      if (sheet) {
        const [held, amount] = [await Sheets.heldOn(x, sheet.id), await Sheets.payNow(x, e, sheet.id)]
        if (held > 0 && amount <= 0)
          throw new SettlementRefused(x.__('كل ما بقي في الورقة :number معلّق: أُلغي تحصيل فاتورته. حصّله من جديد، أو أفرج عنه من شاشة البوتيك بسببٍ مكتوب.', { number: sheet.number }))
        await Sheets.paying(x, e, sheet, amount, held)
      }
      // يومُ المصروف يومُ سداده، إلّا ما قُيّد استحقاقُه من قبل فيبقى في شهره
      const settles = await Posting.hasAccrual(x, e)
      const stays = settles || (sheet !== null && (await Sheets.accrued(x, sheet)))
      await x.update('expenses', e, { status: E.PAID, ...(stays ? {} : { spent_at: today() }), ...(method ? { method } : {}), ...(bank ? { bank_account_id: bank } : {}) }, { spent_at: 'date' })
      await Posting.postPaid(x, e, settles ? now() : null)
      if (sheet) await Sheets.paid(x, sheet)
      return true
    })
  } catch (e) {
    if (pass(e)) throw e
    if (e instanceof OverlapRefused) return refused({ overlap: e.message })
    if (e instanceof SettlementRefused) return refused({ pay: e.message, method: e.message })
    return refused({ pay: await failed(x, e) })
  }
  if (!paid) return already()
  await x.log('updated', 'سدّد المصروف: ' + (expense.reference ?? ''), { id: expense.id })
  return back({ msg: x.__('سُجّل السداد'), type: 'success' })
}

/** رفضُ الحذف والاستعادة: على حقله وفي إشعارٍ معًا */
const invalid = (e: Invalid): Reply => ({ back: true, errors: { [e.field]: e.message }, input: false, toast: { msg: e.message, type: 'danger' } })

export async function destroy(x: Tx, request: LaravelRequest): Promise<Reply> {
  mayDelete(x)
  const correction = await correctionOf(request)
  const plain = x.__('حذف المصروف')
  let expense: Row, why: string, at: DateTime | null
  try {
    ;({ expense, why, at } = await x.tx(async () => {
      const e = await locked(x)
      const no = (message: string): never => {
        throw new Invalid('expense', message)
      }
      if (isPayroll(e)) no(payrollRefusal(x))
      const sheet = await Sheets.sheetOf(x, e)
      if (sheet) no(sheetRefusal(x, sheet))
      if (await Posting.bornOfAMovement(x, e)) no(x.__('هذا المصروف سُجّل من حركةٍ في شاشة المالية، وقيدُه على الحركة لا عليه — فلا يُحذف من هنا، كي لا يبقى قيدُه حيًّا بلا مصروف.'))
      if (e.method === E.LOSS_METHOD) no(x.__('هذا هالكُ مخزونٍ قُيّد من الجرد، وقيدُه على المخزون لا على الصندوق — فلا يُحذف من شاشة المصروفات، كي لا يختفي من هنا ويبقى في الدفتر.'))
      const entry = await Posting.entryDate(x, e)
      const when = entry && (await resolve(x, entry, correction))
      const text = reason(x, plain, entry, when, correction.reason)
      await x.q('update transactions set deleted_at = $2, updated_at = $2 where id = $1 and deleted_at is null', [e.transaction_id, stamp()])
      await Posting.unpost(x, e, text, when)
      await x.q('update expenses set deleted_at = $2, updated_at = $2 where id = $1', [e.id, stamp()])
      return { expense: e, why: text, at: when }
    }))
  } catch (e) {
    if (e instanceof Invalid) return invalid(e)
    if (pass(e)) throw e
    return back({ msg: await failed(x, e, 'تعذّر حذف المصروف — لم يتغيّر شيء.'), type: 'danger' })
  }
  await x.log('deleted', fit('حذف المصروف: ' + (expense.reference ?? ''), why !== plain ? why : null), { id: expense.id, type: 'expense' })
  // «تراجع» لا يُعرض لعكسٍ وقع في شهرٍ مضى: الاستعادةُ حينئذٍ تسأل عن فترتها
  const undo = at && crosses(at) ? null : { url: routeUrl('admin.expenses.restore', { id: expense.id }), label: expense.reference || expense.type }
  return back({ msg: x.__('تم حذف المصروف'), type: 'warning', undo } as any)
}

export async function scope(x: Tx, request: LaravelRequest): Promise<Reply> {
  const expense = await found(x)
  if (isPayroll(expense)) return refused({ scope: payrollRefusal(x) })
  const sheet = await Sheets.sheetOf(x, expense)
  if (sheet && (await Sheets.accrued(x, sheet))) return refused({ scope: x.__('نطاق ورقة البوتيك يُقرأ من فروع مبيعاتها — لا يُغيَّر يدويًّا.') })
  const outside = (e: Invalid): Reply => ({ back: true, errors: { [e.field]: e.message } })
  const wanted = await Scope.read(x, request, num(expense.amount)).catch((e) => {
    if (e instanceof Invalid) return e
    throw e
  })
  if (wanted instanceof Invalid) return outside(wanted)
  const correction = await correctionOf(request)
  try {
    await x.tx(async () => {
      const e = await locked(x)
      const before = e.branch_id
      await Scope.apply(x, e, wanted)
      const entry = await Posting.entryDate(x, e)
      if (entry && Number(before) !== Number(e.branch_id)) {
        // العكسُ وإعادةُ الترحيل بتاريخٍ واحد
        const at = await resolve(x, entry, correction)
        const why = reason(x, x.__('تغيير نطاق المصروف'), entry, at, correction.reason)
        await Posting.unpost(x, e, why, at)
        await Posting.record(x, e, at ?? (await openOr(x, x.bid, entry)), Number(x.user.id), why)
      }
      if (entry && e.transaction_id) await x.q('update transactions set branch_id = $2, updated_at = $3 where id = $1 and deleted_at is null', [e.transaction_id, e.branch_id, stamp()])
    })
  } catch (e) {
    if (e instanceof Invalid) return outside(e)
    if (pass(e)) throw e
    return refused({ scope: await failed(x, e) })
  }
  await x.log('updated', 'غيّر نطاق المصروف: ' + (expense.reference ?? ''), { id: expense.id })
  return back({ msg: x.__('حُفظ نطاق المصروف'), type: 'success' })
}

const labelOf = (e: Row): string => [e.reference, e.description, e.type].find((v) => v && v !== '0') ?? e.type
export async function restore(x: Tx, request: LaravelRequest): Promise<Reply> {
  mayDelete(x)
  const row = await found(x, true)
  const correction = await correctionOf(request, restoreExpense())
  const plain = x.__('استعادة المصروف')
  let why: string
  try {
    why = await x.tx(async () => {
      const e = await locked(x, true)
      const posting = await Posting.restorePosting(x, e)
      if (e.method === E.LOSS_METHOD && posting.reversed)
        throw new Invalid('expense', x.__('هذا هالكُ مخزونٍ عُكس قيدُه في الدفتر، فلا يُعاد من هنا: قيدُه على المخزون لا على الصندوق، واستعادتُه من المصروفات تكتبه على الصندوق.'))
      // مصروفٌ أُلغي لأنّ سنداتِ الموردين غطّته لا يعود من السلّة فيُخصم ثمنُها ثانيةً
      if (posting.at && e.overlap_ack === null && (await suspects(deskOf(x), String(e.type), num(e.amount), String(e.spent_at ?? today()).slice(0, 10)))?.strict)
        throw new Invalid('expense', x.__('هذا المصروف يطابق سندات موردين مسجّلة — استعادته تخصم الثمن مرتين. إن كان عملية أخرى فسجّله من جديد بسببه.'))
      const at = posting.at && (await resolve(x, posting.at, correction))
      const text = reason(x, plain, posting.at, at, correction.reason)
      await x.q('update expenses set deleted_at = null, updated_at = $2 where id = $1', [e.id, stamp()])
      await x.q('update transactions set deleted_at = null, updated_at = $2 where id = $1', [e.transaction_id, stamp()])
      if (posting.at) await Posting.record(x, e, at ?? (await openOr(x, x.bid, posting.at)), Number(x.user.id), text)
      return text
    })
  } catch (e) {
    if (e instanceof Invalid) return invalid(e)
    if (pass(e)) throw e
    x.report(e)
    return back({ msg: x.__('تعذّرت استعادة المصروف — لم يتغيّر شيء.'), type: 'danger' })
  }
  const label = labelOf(row)
  await x.log('restore', fit('استعاد المصروف: ' + label, why !== plain ? why : null), { id: row.id, type: 'expense' })
  return back({ msg: x.__('تمت الاستعادة: :name', { name: label }), type: 'success' })
}

export async function purge(x: Tx): Promise<Reply> {
  mayDelete(x)
  if (!P.allows(x.user, 'settings')) throw new Abort(403, x.__('ليس لديك صلاحية للمحو النهائي — وهو في الإعدادات.'))
  const row = await found(x, true)
  const no = (msg: string) => back({ msg, type: 'danger' })
  const sheet = await Sheets.sheetOf(x, row)
  if (sheet) return no(sheetRefusal(x, sheet))
  const why = await x.tx(async () => {
    const e = await expenseOf(x, true, true)
    if (!e) return 'لم يعد هذا المصروف في المحذوفات — استُعيد قبل لحظة.'
    if (await Posting.hasHistory(x, e)) return 'لا يُمحى هذا المصروف نهائيًّا: كُتب له قيدٌ في الدفتر، فيبقى في المحذوفات دليلًا محاسبيًّا بمرفقه وحركته.'
    await x.q('delete from transactions where id = $1', [e.transaction_id])
    await x.q('delete from expenses where id = $1', [e.id])
    return null
  })
  if (why !== null) return no(x.__(why))
  forgetFile(row.attachment)
  const label = labelOf(row)
  await x.log('deleted', 'محا المصروف نهائيًّا: ' + label, { id: row.id, type: 'expense' })
  return back({ msg: x.__('تم المحو النهائي: :name', { name: label }), type: 'warning' })
}

export async function attachment(x: Tx): Promise<Reply> {
  allow(x, 'ATTACHMENT_VIEW')
  const e = await found(x)
  return streamFile(x, e.attachment, e.attachment_name, `expense-${e.id}`)
}
