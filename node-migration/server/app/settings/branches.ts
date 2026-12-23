/** C4 — الفروع: Admin\BranchController كاملًا، واستعادةُ الفرع من TrashController::restore */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_branch_controller.js'
import { NotPorted } from '../t3/sale.js'
import { db } from '../t4/env.js'
import { logActivity, NOW, randomToken } from './activity.js'
import { enforceLimit, limitCap, limitReached } from './business.js'
import { C } from './constants.js'
import { Abort, back, modelNotFound, routeUrl, type Ctx, type Reply } from './http.js'
import { idParam, insertRow, saveRow, transaction, all, rowCount, scalar, exists } from './rows.js'
import { amendSession } from './session.js'
import { createHash } from 'node:crypto'

type Row = Record<string, any>
/** ‎Demo::branches()‎ */
export async function branchList(bid: number) {
  const { rows } = await db.query(
    `select b.id::int as id, b.name, b.phone, b.address,
            (select count(*)::int from orders o where o.branch_id = b.id and o.is_held = false and o.status <> $2) as orders,
            (select count(*)::int from pos_devices d where d.branch_id = b.id) as devices
       from branches b where b.business_id = $1 and b.deleted_at is null order by b.id`,
    [bid, C.ORDER_CANCELLED]
  )
  return rows
}
export const branchOptions = async (bid: number) =>
  await all(
    'select id::int as value, name as label from branches where business_id = $1 and deleted_at is null order by id',
    [bid]
  )

async function find(c: Ctx, trashed = false): Promise<Row> {
  const id = c.http.params.id
  const { rows } = await db.query(
    `select * from branches where business_id = $1 and id = $2 and deleted_at is ${trashed ? 'not null' : 'null'}`,
    [c.bid, idParam(id)]
  )
  if (!rows[0]) throw modelNotFound('Branch', id)
  return rows[0]
}
const refuse = (msg: string): Reply => back({ msg, type: 'danger' })

export const index = async (c: Ctx): Promise<Reply> => ({
  page: 'Admin/Branches/Index',
  props: { branches: await branchList(c.bid) },
})

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.store({ bid: c.bid }))
  await transaction(async (tx) => {
    await enforceLimit(tx, c.locale, c.shop, 'branches')
    await insertRow(tx, 'branches', { ...data, business_id: c.bid })
    await logActivity(tx, c, 'created', 'أضاف فرعًا: ' + data.name)
  })
  return back({ msg: c.t('تم إضافة الفرع'), type: 'success' })
}

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const branch = await find(c)
  const data = await request.validateSet(rules.update({ bid: c.bid, id: Number(branch.id) }))
  const was: string = branch.name
  const moved = await transaction(async (tx) => {
    await saveRow(tx, 'branches', branch, data)
    // الموظّفُ يحمل اسم فرعه لا معرّفه
    const n =
      was === data.name
        ? 0
        : await rowCount(
            `update users set branch = $3, updated_at = ${NOW} where business_id = $1 and branch = $2 and deleted_at is null`,
            [c.bid, was, data.name],
            tx
          )
    await logActivity(
      tx,
      c,
      'updated',
      was === data.name ? 'عدّل بيانات الفرع: ' + data.name : `غيّر اسم الفرع: ${was} ← ${data.name}`,
      { subjectId: Number(branch.id), subjectType: 'branch' }
    )
    return n
  })
  return back({
    msg:
      moved > 0 ? c.t('تم حفظ الفرع · حُدِّث :n موظفًا يعمل فيه', { n: moved }) : c.t('تم حفظ الفرع'),
    type: 'success',
  })
}

/** ‎PosTerminal::revoke‎: الرمزُ يصير هاشَ عشوائيّ لا يُعرف أصلُه، والصندوقُ ملغى */
async function revokeDevice(tx: Parameters<Parameters<typeof transaction>[0]>[0], device: Row) {
  if (
    await exists(
      "select 1 from print_jobs where business_id = $1 and pos_device_id = $2 and status = 'pending' limit 1",
      [device.business_id, device.id],
      tx
    )
  )
    throw new NotPorted('PrintJobs::release (ورقٌ ينتظر الصندوق الملغى)')
  await saveRow(tx, 'pos_devices', device, {
    status: 'ملغى',
    token_hash: createHash('sha256').update(randomToken(64)).digest('hex'),
  })
}

export async function destroy(c: Ctx): Promise<Reply> {
  const branch = await find(c)
  const id = Number(branch.id)
  const n = await scalar(
    'select count(*)::int from branches where business_id = $1 and deleted_at is null',
    [c.bid]
  )
  if (n <= 1)
    return refuse(
      c.t(
        'لا يمكن حذف آخر فرع — المتجر بلا فرعٍ يبيع ولا يُنسب بيعُه إلى مكان. أضِف فرعًا آخر أوّلًا، أو عدّل بيانات هذا الفرع.'
      )
    )
  const left = Number(
    await scalar(
      'select coalesce(sum(quantity), 0) as q from branch_stocks where branch_id = $1 and quantity > 0',
      [id]
    )
  )
  if (left > 0)
    return refuse(
      c.t(
        'في «:branch» ما زال :qty قطعة. اصرفها من المخزون ← سجل المخزون وأضِفها في فرعٍ آخر، ثم احذفه.',
        { branch: branch.name, qty: left.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') }
      )
    )
  const [devices, stranded] = await transaction(async (tx) => {
    const { rows } = await tx.query(
      'select * from pos_devices where business_id = $1 and branch_id = $2 and status = $3',
      [c.bid, id, C.DEVICE_ACTIVE]
    )
    for (const device of rows) await revokeDevice(tx, device)
    // من كان هذا فرعَه الوحيد (والمحذوفُ من فروعه لا يُعدّ)
    const alone = await scalar(
      `select count(*)::int as n from users u where u.business_id = $1 and u.deleted_at is null
          and exists (select 1 from branch_user x join branches b on b.id = x.branch_id and b.deleted_at is null where x.user_id = u.id and b.id = $2)
          and not exists (select 1 from branch_user x join branches b on b.id = x.branch_id and b.deleted_at is null where x.user_id = u.id and b.id <> $2)`,
      [c.bid, id],
      tx
    )
    await logActivity(tx, c, 'deleted', 'حذف الفرع: ' + branch.name, {
      subjectId: id,
      subjectType: 'branch',
    })
    await tx.query(`update branches set deleted_at = ${NOW}, updated_at = ${NOW} where id = $1`, [
      id,
    ])
    return [rows.length, alone]
  })
  const notes = [
    devices ? c.t('أُبطل تفعيل :count من أجهزته', { count: devices }) : null,
    stranded
      ? c.t(':count موظفًا كان فرعهم الوحيد — أسنِدهم إلى فرعٍ آخر', { count: stranded })
      : null,
  ].filter(Boolean)
  return back({
    msg: [c.t('تم حذف الفرع'), ...notes].join(' · '),
    type: 'warning',
    undo: { url: routeUrl('admin.branches.restore', { id }), label: branch.name },
  })
}

export async function restore(c: Ctx): Promise<Reply> {
  const branch = await find(c, true)
  if (
    await exists(
      'select 1 from branches where business_id = $1 and name = $2 and deleted_at is null limit 1',
      [c.bid, branch.name]
    )
  )
    return refuse(
      c.t('تعذّرت الاستعادة: «:name» صار اسمًا لفرعٍ آخر — غيّره أولًا.', { name: branch.name })
    )
  if (await limitReached(db, c.shop, 'branches')) {
    const msg = c.t('بلغت حدّ باقة «:plan»: :cap من :label. رقِّ الباقة قبل الاستعادة.', {
      plan: c.shop.plan!.name,
      cap: limitCap(c.shop, 'branches'),
      label: c.t('الفروع'),
    })
    return { back: true, toast: { msg, type: 'danger' }, errors: { restore: msg }, input: false }
  }
  await transaction(async (tx) => {
    await tx.query(`update branches set deleted_at = null, updated_at = ${NOW} where id = $1`, [
      branch.id,
    ])
    await logActivity(tx, c, 'restore', 'استعاد الفرع: ' + branch.name, {
      subjectId: Number(branch.id),
      subjectType: 'branch',
    })
  })
  return back({ msg: c.t('تمت الاستعادة: :name', { name: branch.name }), type: 'success' })
}

/** تبديلُ الفرع الحاليّ — في الجلسة وحدها */
export async function switchBranch(c: Ctx): Promise<Reply> {
  const asked = String(c.http.params.branch)
  if (asked === 'all') await amendSession(c.sid, { forget: ['current_branch'] })
  else {
    const id = Number(/^\s*([+-]?\d{1,18})/.exec(asked)?.[1] ?? 0)
    const mine = await exists(
      'select 1 from branches where id = $1 and business_id = $2 and deleted_at is null',
      [id, c.bid]
    )
    if (!mine) throw new Abort(404)
    await amendSession(c.sid, { put: { current_branch: id } })
  }
  return back()
}
