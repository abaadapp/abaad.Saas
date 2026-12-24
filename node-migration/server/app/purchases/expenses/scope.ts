/** C11 — ExpenseScope: للنشاط كلِّه، أو لفرع، أو موزَّعٌ على فروع */
import { PhpArray, type PhpValue } from '../../core/validation/php.js'
import { amount3 } from '../../t3/money.js'
import { num, orNull, type Row, type Tx } from '../ctx.js'
import type { LaravelRequest } from '../http.js'
import { Invalid } from './books_period.js'

export type Scope = { branch_id: number | null; allocations: { branch_id: number; amount: number }[] }
/** ‎filter_var($v, FILTER_VALIDATE_INT)‎ */
const wholeOf = (v: PhpValue | undefined): number | null => {
  const s = v === true ? '1' : v === null || v === undefined || v === false || v instanceof PhpArray ? '' : String(v).trim()
  return /^[+-]?(0|[1-9]\d*)$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : null
}
const milli = (n: number) => Math.round(Number((n * 1000).toPrecision(15)))
const isNumber = (v: PhpValue | undefined): boolean => typeof v === 'number' || (typeof v === 'string' && /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(v)) || (v !== null && typeof v === 'object' && !(v instanceof PhpArray))

export async function read(x: Tx, request: LaravelRequest, amount: number): Promise<Scope> {
  const no = (field: string, message: string, vars = {}): never => {
    throw new Invalid(field, x.__(message, vars))
  }
  const scope = String(orNull(request.input('scope')) ?? 'business')
  if (scope === 'business') return { branch_id: null, allocations: [] }
  if (scope !== 'branch' && scope !== 'split') return no('scope', 'اختر نطاق المصروف.')
  const owned = new Set((await x.q('select id from branches where business_id = $1 and deleted_at is null', [x.bid])).map((b) => Number(b.id)))
  if (scope === 'branch') {
    const branch = wholeOf(request.input('branch_id'))
    if (branch === null || !owned.has(branch)) return no('branch_id', 'اختر فرعًا من فروع متجرك.')
    return { branch_id: branch, allocations: [] }
  }
  const given = request.input('allocations')
  const rows = given instanceof PhpArray ? given.values() : given === null || given === undefined ? [] : [given]
  if (!rows.length) return no('allocations', 'أضف فرعًا واحدًا على الأقل للتوزيع.')
  const out: Scope['allocations'] = []
  let sum = 0
  for (const [i, row] of rows.entries()) {
    const at = (k: string) => (row instanceof PhpArray ? row.get(k) : undefined)
    const [branch, value] = [wholeOf(at('branch_id')), at('amount')]
    if (branch === null || !owned.has(branch)) return no(`allocations.${i}.branch_id`, 'اختر فرعًا من فروع متجرك.')
    if (out.some((o) => o.branch_id === branch)) return no(`allocations.${i}.branch_id`, 'الفرع مكرّر في التوزيع.')
    const mils = isNumber(value) ? milli(num(String(value))) : 0
    if (mils <= 0) return no(`allocations.${i}.amount`, 'المبلغ الموزّع يجب أن يكون أكبر من صفر.')
    sum += mils
    out.push({ branch_id: branch, amount: mils / 1000 })
  }
  if (sum !== milli(amount)) return no('allocations', 'مجموع التوزيع (:sum) لا يساوي مبلغ المصروف (:amount).', { sum: amount3(sum / 1000), amount: amount3(milli(amount) / 1000) })
  return { branch_id: null, allocations: out }
}
export async function apply(x: Tx, expense: Row, scope: Scope): Promise<void> {
  await x.update('expenses', expense, { branch_id: scope.branch_id })
  await x.q('delete from expense_branch_allocations where expense_id = $1', [expense.id])
  for (const a of scope.allocations) await x.insert('expense_branch_allocations', { expense_id: expense.id, ...a })
}
