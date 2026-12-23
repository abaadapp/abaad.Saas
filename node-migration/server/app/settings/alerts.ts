/** C4 — التنبيهاتُ المخصّصة: Admin\CustomAlertController (بلا سجلّ نشاط كما في Laravel) */
import type { LaravelRequest } from '../core/validation/index.js'
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { C } from './constants.js'
import { back, modelNotFound, type Ctx, type Reply } from './http.js'
import * as P from './permissions.js'
import { first, idParam, insertRow, saveRow, transaction } from './rows.js'

const oneOf = (list: string[]) => `in:${list.map((v) => `"${v}"`).join(',')}`
async function find(c: Ctx) {
  const id = c.http.params.id
  const row = await first(
    `select *, to_char(due_at, 'YYYY-MM-DD HH24:MI:SS') as due_at from custom_alerts where business_id = $1 and id = $2`,
    [c.bid, idParam(id)]
  )
  if (!row) throw modelNotFound('CustomAlert', id)
  return row
}
/** قاعدةٌ برقمٍ يُراقَب، أو تذكيرٌ بموعد: ما للأوّل يُمحى من الثاني والعكس */
async function validated(request: LaravelRequest): Promise<Record<string, any>> {
  const isRule = request.input('type') === 'rule'
  const data = await request.validate({
    type: ['required', oneOf(['rule', 'reminder'])],
    message: ['required', 'string', 'max:255'],
    section: ['required', oneOf(P.SECTIONS)],
    color: ['nullable', oneOf(['warning', 'danger', 'info', 'success'])],
    ...(isRule
      ? {
          metric: ['required', oneOf(Object.keys(C.ALERTS.METRICS))],
          operator: ['required', oneOf(C.ALERTS.OPERATORS)],
          threshold: ['required', 'numeric'],
        }
      : { due_at: ['required', 'date'] }),
  })
  if (isRule) return { ...data, due_at: null }
  const due = formatTime(carbonParse(String(data.due_at))!, 'Y-m-d H:i:s')
  return { ...data, due_at: due, metric: null, operator: null, threshold: null }
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await validated(request)
  await transaction((tx) =>
    insertRow(tx, 'custom_alerts', {
      ...data,
      business_id: c.bid,
      created_by: c.user.id,
      active: true,
    })
  )
  c.wrote = true
  return back({ msg: c.t('تم إضافة التنبيه'), type: 'success' })
}
export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const alert = await find(c)
  const switching = request.all.has('active') && !request.all.has('message')
  const data = switching ? { active: request.boolean('active') } : await validated(request)
  const changed = await transaction((tx) => saveRow(tx, 'custom_alerts', alert, data))
  c.wrote = Object.keys(changed).length > 0
  return switching ? back() : back({ msg: c.t('تم تحديث التنبيه'), type: 'success' })
}
export async function destroy(c: Ctx): Promise<Reply> {
  const alert = await find(c)
  await transaction((tx) => tx.query('delete from custom_alerts where id = $1', [alert.id]))
  c.wrote = true
  return back({ msg: c.t('تم حذف التنبيه'), type: 'warning' })
}
