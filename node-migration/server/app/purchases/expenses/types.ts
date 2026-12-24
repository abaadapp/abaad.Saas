/** C11 — أنواعُ المصروفات: ExpenseTypeController */
import * as rules from '../../core/validation/generated/admin_expense_type_controller.js'
import { stamp } from '../../console/clock.js'
import { find, type Tx } from '../ctx.js'
import { back, type LaravelRequest, type Reply } from '../http.js'

const typeOf = (x: Tx) => find(x, 'expense_types', 'ExpenseType', x.http.http.params.id)
const fields = (d: Record<string, any>) => ({ name: d.name, description: d.description ?? null, account_key: d.account_key ?? null })

export async function store(x: Tx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.store({ bid: x.bid }))
  await x.insert('expense_types', { business_id: x.bid, ...fields(data) })
  await x.log('created', 'أضاف نوع مصروف: ' + data.name)
  return back({ msg: x.__('تم إضافة نوع المصروف'), type: 'success' })
}
export async function update(x: Tx, request: LaravelRequest): Promise<Reply> {
  const type = await typeOf(x)
  const data = await request.validateSet(rules.update({ bid: x.bid, id: type.id }))
  const was = type.name
  await x.tx(async () => {
    await x.update('expense_types', type, fields(data))
    // مصروفاتُه القديمة تحمل الاسمَ نصًّا فتُنقل معه
    if (was !== data.name) await x.q('update expenses set type = $3, updated_at = $4 where business_id = $1 and type = $2 and deleted_at is null', [x.bid, was, data.name, stamp()])
  })
  await x.log('updated', 'عدّل نوع مصروف: ' + data.name, { id: type.id })
  return back({ msg: x.__('تم تعديل نوع المصروف'), type: 'success' })
}
export async function destroy(x: Tx): Promise<Reply> {
  const type = await typeOf(x)
  await x.log('deleted', 'حذف نوع المصروف: ' + type.name, { id: type.id })
  await x.q('delete from expense_types where id = $1', [type.id])
  return back({ msg: x.__('تم حذف نوع المصروف'), type: 'warning' })
}
