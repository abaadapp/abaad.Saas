/** C4 — الوظائف: Admin\JobTitleController. الموظّفُ يحمل اسم وظيفته لا معرّفها */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_job_title_controller.js'
import { db } from '../t4/env.js'
import { logActivity, NOW } from './activity.js'
import { Abort, back, modelNotFound, type Ctx, type Reply } from './http.js'
import * as P from './permissions.js'
import { idParam, insertRow, saveRow, transaction, rowCount, scalar } from './rows.js'

async function find(c: Ctx) {
  const id = c.http.params.id
  const { rows } = await db.query('select * from job_titles where business_id = $1 and id = $2', [
    c.bid,
    idParam(id),
  ])
  if (!rows[0]) throw modelNotFound('JobTitle', id)
  return rows[0]
}
/** لا يُسند أحدٌ دورًا يفتح ما لا يملك */
function refuseRoleAboveMine(c: Ctx, role: string | null | undefined) {
  if (role && !P.mayAssignRole(c.user, role))
    throw new Abort(
      403,
      c.t('لا تملك صلاحية إسناد دور «:role».', { role: P.roleLabel(c.locale, role) })
    )
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.store({ bid: c.bid }))
  refuseRoleAboveMine(c, data.role)
  await transaction(async (tx) => {
    await insertRow(tx, 'job_titles', {
      business_id: c.bid,
      name: data.name,
      role: data.role || 'cashier',
      description: data.description ?? null,
    })
    await logActivity(tx, c, 'created', 'أضاف وظيفة: ' + data.name)
  })
  return back({ msg: c.t('تم إضافة الوظيفة'), type: 'success' })
}
export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const title = await find(c)
  const data = await request.validateSet(rules.update({ bid: c.bid, id: Number(title.id) }))
  refuseRoleAboveMine(c, data.role)
  const affected = await transaction(async (tx) => {
    await saveRow(tx, 'job_titles', title, { ...data, role: data.role || title.role })
    const n = await rowCount(
      `update users set job_title = $3, updated_at = ${NOW} where business_id = $1 and job_title = $2 and deleted_at is null`,
      [c.bid, title.name, data.name],
      tx
    )
    await logActivity(
      tx,
      c,
      'updated',
      `عدّل الوظيفة: ${title.name} → ${data.name} (تأثّر ${n} موظفًا)`,
      { subjectId: Number(title.id) }
    )
    return n
  })
  const msg =
    c.t('تم تحديث الوظيفة') +
    (affected > 0 ? ' · ' + c.t('حُدِّث :n موظفًا يحملها', { n: affected }) : '')
  return back({ msg, type: 'success' })
}
export async function destroy(c: Ctx): Promise<Reply> {
  const title = await find(c)
  const used = await scalar(
    'select count(*)::int as n from users where business_id = $1 and job_title = $2 and deleted_at is null',
    [c.bid, title.name]
  )
  if (used > 0)
    return back({
      msg: c.t('لا يمكن حذف «:name» لأنها مستخدمة لدى :count موظف. غيّر وظيفتهم أولًا.', {
        name: title.name,
        count: used,
      }),
      type: 'danger',
    })
  await transaction(async (tx) => {
    await logActivity(tx, c, 'deleted', 'حذف الوظيفة: ' + title.name, {
      subjectId: Number(title.id),
    })
    await tx.query('delete from job_titles where id = $1', [title.id])
  })
  return back({ msg: c.t('تم حذف الوظيفة'), type: 'warning' })
}
