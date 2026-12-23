/** C8 — الكوبونات: Admin\CouponController */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_coupon_controller.js'
import { str, trim } from '../core/validation/php.js'
import { db } from '../t4/env.js'
import { logActivity } from '../settings/activity.js'
import { back, modelNotFound, type Ctx, type Reply } from '../settings/http.js'
import { first, idParam, insertRow, saveRow, transaction } from '../settings/rows.js'
import { asciiUpper, dateTimeColumn } from './support/php.js'
import { formatTime, systemNow } from '../core/validation/timelib.js'

const PERCENT = 'نسبة'
const now = () => formatTime(systemNow(), 'Y-m-d H:i:s')

async function find(c: Ctx) {
  const id = c.http.params.id
  const row = await first(
    `select *, to_char(per_customer_since, 'YYYY-MM-DD HH24:MI:SS') as per_customer_since from coupons where business_id = $1 and id = $2`,
    [c.bid, idParam(id)]
  )
  if (!row) throw modelNotFound('Coupon', id)
  return row
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  // يُرفع قبل الفحص: الصندوقُ يبحث بـUPPER(code)
  request.all.set('code', asciiUpper(trim(str(request.input('code')))))
  const context = request.input('type') === PERCENT ? 'percent' : 'amount'
  const data = await request.validateSet(rules.store({ bid: c.bid, context }))
  const perCustomer = data.per_customer_limit ?? null
  await transaction(async (tx) => {
    await insertRow(tx, 'coupons', {
      business_id: c.bid,
      code: data.code,
      type: data.type,
      value: data.value,
      min_order: data.min_order ?? 0,
      max_uses: data.max_uses ?? null,
      per_customer_limit: perCustomer,
      per_customer_since: perCustomer === null ? null : now(),
      expires_at: dateTimeColumn(data.expires_at),
      active: true,
    })
    await logActivity(tx, c, 'created', 'أنشأ كوبون خصم: ' + data.code)
  })
  return back({ msg: c.t('تم إنشاء الكوبون'), type: 'success' })
}

/** لحظةُ تفعيل الحدّ لكلّ زبون تُكتب مرّةً ولا تُمحى بإطفائه */
export async function limits(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const coupon = await find(c)
  const data = await request.validateSet(rules.limits())
  const total = data.max_uses ?? null
  const limit = data.per_customer_limit ?? null
  await transaction(async (tx) => {
    await saveRow(tx, 'coupons', coupon, {
      max_uses: total,
      per_customer_limit: limit,
      per_customer_since: coupon.per_customer_since ?? (limit === null ? null : now()),
    })
    await logActivity(
      tx,
      c,
      'updated',
      `عدّل حدود الكوبون: ${coupon.code} — إجمالًا: ${total ?? 'بلا حدّ'} · لكل زبون: ${limit ?? 'بلا حدّ'}`
    )
  })
  return back({ msg: c.t('تم تحديث حدود الكوبون'), type: 'success' })
}

export async function toggle(c: Ctx): Promise<Reply> {
  const coupon = await find(c)
  const active = !coupon.active
  c.wrote = true
  await transaction((tx) => saveRow(tx, 'coupons', coupon, { active }))
  return back(
    active
      ? { msg: c.t('تم تفعيل الكوبون'), type: 'success' }
      : { msg: c.t('تم إيقاف الكوبون'), type: 'warning' }
  )
}

export async function destroy(c: Ctx): Promise<Reply> {
  const coupon = await find(c)
  await db.query('delete from coupons where id = $1', [coupon.id])
  await logActivity(db, c, 'deleted', 'حذف الكوبون: ' + coupon.code)
  return back({ msg: c.t('تم حذف الكوبون'), type: 'warning' })
}
