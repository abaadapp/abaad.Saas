/** C8 — كتاباتُ العملاء: Admin\CustomerController، والاستعادةُ والمحو من TrashController (النوعُ customer) */
import type { LaravelRequest } from '../core/validation/index.js'
import { ValidationException } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_customer_controller.js'
import { trim } from '../core/validation/php.js'
import { daysInMonth } from '../core/validation/timelib.js'
import { db } from '../t4/env.js'
import { limitChars, logActivity, NOW } from '../settings/activity.js'
import { Abort, back, modelNotFound, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import {
  exists,
  first,
  idParam,
  insertRow,
  rowCount,
  saveRow,
  scalar,
  transaction,
} from '../settings/rows.js'
import { enforceFeature } from './gate.js'
import { forgetPhoneReview } from './support/customer_phone.js'
import { isFilled, phpBool, today } from './support/php.js'

type Row = Record<string, any>
const OVERRIDE = 'customer.block_override'
const ADJUST = 'customerPoints.adjust'
const list = () => routeUrl('admin.customers.index')
const ok = (msg: string) => ({ msg, type: 'success' })

export async function findCustomer(c: Ctx, trashed = false): Promise<Row> {
  const id = c.http.params.id
  const row = await first(
    `select * from customers where business_id = $1 and id = $2 and deleted_at is ${trashed ? 'not null' : 'null'}`,
    [c.bid, idParam(id)]
  )
  if (!row) throw modelNotFound('Customer', id)
  return row
}
/** ‎$customer->update()‎: حدثُ الحفظ يقع ولو لم يتبدّل شيء، فيُمحى عدّادُ الأرقام معه */
async function save(c: Ctx, customer: Row, changes: Row): Promise<void> {
  const changed = await transaction((tx) => saveRow(tx, 'customers', customer, changes))
  c.wrote ||= Object.keys(changed).length > 0
  await forgetPhoneReview(c.bid)
}
/** الاسمُ كما كُتب مقصوصَ الطرفين، والفرعُ من المتجر نفسه أو لا فرع */
async function entered(c: Ctx, data: Row): Promise<Row> {
  const branch = data.branch_id ?? null
  const mine =
    phpBool(branch) &&
    (await exists(
      'select 1 from branches where business_id = $1 and id = $2 and deleted_at is null',
      [c.bid, branch]
    ))
  return { ...data, name: trim(String(data.name)), branch_id: mine ? branch : null }
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await entered(c, await request.validateSet(rules.store({ bid: c.bid })))
  await transaction((tx) => insertRow(tx, 'customers', { ...data, business_id: c.bid }))
  await forgetPhoneReview(c.bid)
  await logActivity(db, c, 'created', 'أضاف عميلًا: ' + data.name)
  return { to: list(), toast: ok(c.t('تم إضافة العميل بنجاح')) }
}

export async function update(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const customer = await findCustomer(c)
  const id = Number(customer.id)
  const data = await entered(c, await request.validateSet(rules.update({ bid: c.bid, id })))
  await save(c, customer, data)
  await logActivity(db, c, 'updated', 'عدّل بيانات العميل: ' + data.name, { subjectId: id })
  return back(ok(c.t('تم حفظ بيانات العميل')))
}

export async function destroy(c: Ctx): Promise<Reply> {
  const customer = await findCustomer(c)
  await db.query(`update customers set deleted_at = ${NOW}, updated_at = ${NOW} where id = $1`, [
    customer.id,
  ])
  await forgetPhoneReview(c.bid)
  await logActivity(db, c, 'deleted', 'حذف العميل: ' + customer.name, {
    subjectId: Number(customer.id),
    subjectType: 'customer',
  })
  const msg = c.t('حُذف العميل «:name» — يمكن استعادته من المحذوفات', { name: customer.name })
  return { to: list(), toast: ok(msg) }
}

export async function language(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const customer = await findCustomer(c)
  const data = await request.validateSet(rules.language())
  await save(c, customer, { language: data.language })
  await logActivity(
    db,
    c,
    'updated',
    `حدّد لغة رسائل العميل: ${customer.name} — ${data.language}`,
    { subjectId: Number(customer.id) }
  )
  return back()
}

/** الميلادُ والتنبيه. ورفعُ حظر البيع يلزمه فعلُ التجاوز نفسُه */
export async function internal(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const customer = await findCustomer(c)
  const data = await request.validateSet(rules.internal({ today: today() }))
  const day = data.birth_day ?? null
  const month = data.birth_month ?? null
  const year = data.birth_year ?? null
  const refuse = (message: string): never => {
    throw ValidationException.withMessages({ birth_day: c.t(message) }, c.locale)
  }
  if (day !== null && month !== null) {
    if (Number(day) > daysInMonth(2000, Number(month))) refuse('هذا اليوم لا يقع في هذا الشهر.')
    if (year !== null && Number(day) > daysInMonth(Number(year), Number(month)))
      refuse('هذا التاريخ لا يقع في هذه السنة.')
  }
  const before = customer.alert_type
  const type = phpBool(data.alert_enabled) ? (data.alert_type ?? null) : null
  if (before === 'block' && type !== 'block' && !P.may(c.user, OVERRIDE)) throw new Abort(403)
  await save(c, customer, {
    birth_day: day,
    birth_month: month,
    birth_year: day === null ? null : year,
    alert_type: type,
    alert_reason: isFilled(data.alert_reason) ? trim(String(data.alert_reason)) : null,
  })
  if (before !== type) {
    const what =
      type === 'block'
        ? 'حظر البيع على العميل'
        : type === 'warning'
          ? 'وضع تنبيه تحذيري على العميل'
          : before === 'block'
            ? 'رفع حظر البيع عن العميل'
            : 'أزال التنبيه عن العميل'
    await logActivity(db, c, 'updated', `${what}: ${customer.name}`, {
      subjectId: Number(customer.id),
      subjectType: 'customer',
    })
  }
  return back(ok(c.t('حُفظت المعلومات الداخلية')))
}

export async function saveNote(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const customer = await findCustomer(c)
  const data = await request.validateSet(rules.saveNote())
  await save(c, customer, { notes: data.notes ?? null })
  await logActivity(db, c, 'updated', 'حدّث ملاحظات العميل: ' + customer.name, {
    subjectId: Number(customer.id),
  })
  return back(ok(c.t('تم حفظ الملاحظة')))
}

/** تصحيحُ رصيد النقاط: الشرطُ في جملة التحديث فلا ينزل الرصيدُ تحت الصفر ولو تزامن تصحيحان */
export async function adjustPoints(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!P.may(c.user, ADJUST)) throw new Abort(403)
  const customer = await findCustomer(c)
  const id = Number(customer.id)
  enforceFeature(c, 'loyalty')
  const data = await request.validateSet(rules.adjustPoints())
  const signed = Number(data.points) * (data.direction === 'deduct' ? -1 : 1)
  const reason = trim(String(data.reason))
  c.wrote = true
  const balance = await transaction(async (tx) => {
    const done = await rowCount(
      `update customers set points = points + $3::int, updated_at = ${NOW}
        where id = $1 and business_id = $2 and deleted_at is null and ($3::int > 0 or points >= -$3::int)`,
      [id, c.bid, signed],
      tx
    )
    const left = await scalar('select points from customers where id = $1', [id], tx)
    if (!done && signed < 0)
      throw ValidationException.withMessages(
        {
          points: c.t('الرصيد لا يكفي لهذا النقص — رصيد العميل :n نقطة.', { n: left }),
        },
        c.locale
      )
    await insertRow(tx, 'point_transactions', {
      business_id: c.bid,
      customer_id: id,
      type: 'adjust',
      points: signed,
      balance_after: left,
      note: limitChars(`تصحيح إداري بيد ${c.user.name} — ${reason}`, 250),
    })
    await logActivity(
      tx,
      c,
      'updated',
      `صحّح رصيد نقاط العميل ${customer.name} (${signed > 0 ? '+' : ''}${signed}) — ${reason}`,
      { subjectId: id }
    )
    return left
  })
  return back(ok(c.t('صُحّح رصيد النقاط — الرصيد الآن :n نقطة', { n: balance })))
}

// ───── العناوين ─────
async function findAddress(customer: Row, addressId: unknown): Promise<Row> {
  const row = await first('select * from customer_addresses where customer_id = $1 and id = $2', [
    customer.id,
    idParam(addressId),
  ])
  if (!row) throw modelNotFound('CustomerAddress', addressId)
  return row
}
export async function saveAddress(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const customer = await findCustomer(c)
  const data = await request.validateSet(rules.saveAddress())
  const wanted = request.input('address_id')
  const editing = phpBool(wanted)
  if (editing) {
    const address = await findAddress(customer, wanted)
    await transaction((tx) => saveRow(tx, 'customer_addresses', address, data))
  } else {
    const has = await exists('select 1 from customer_addresses where customer_id = $1', [
      customer.id,
    ])
    await transaction((tx) =>
      insertRow(tx, 'customer_addresses', { ...data, is_default: !has, customer_id: customer.id })
    )
  }
  await logActivity(
    db,
    c,
    'updated',
    (editing ? 'عدّل عنوان العميل: ' : 'أضاف عنوانًا للعميل: ') + customer.name,
    { subjectId: Number(customer.id) }
  )
  return back(ok(c.t('تم حفظ العنوان')))
}
export async function defaultAddress(c: Ctx): Promise<Reply> {
  const customer = await findCustomer(c)
  const address = await findAddress(customer, c.http.params.addressId)
  c.wrote = true
  // الافتراضيُّ واحد: يُنزل عن الكلّ ثمّ يُرفع لواحد
  await transaction(async (tx) => {
    const set = `update customer_addresses set updated_at = ${NOW}, is_default =`
    await tx.query(`${set} false where customer_id = $1`, [customer.id])
    await tx.query(`${set} true where customer_id = $1 and id = $2`, [customer.id, address.id])
  })
  return back(ok(c.t('تم تعيين العنوان الافتراضي')))
}
export async function deleteAddress(c: Ctx): Promise<Reply> {
  const customer = await findCustomer(c)
  const address = await findAddress(customer, c.http.params.addressId)
  await db.query('delete from customer_addresses where id = $1', [address.id])
  // يرث الأقدمُ الافتراضيّ
  const next = address.is_default
    ? await first('select * from customer_addresses where customer_id = $1 order by id limit 1', [
        customer.id,
      ])
    : null
  if (next)
    await transaction((tx) => saveRow(tx, 'customer_addresses', next, { is_default: true }))
  await logActivity(db, c, 'deleted', 'حذف عنوانًا للعميل: ' + customer.name, {
    subjectId: Number(customer.id),
  })
  return back(ok(c.t('تم حذف العنوان')))
}

// ───── المحذوفات ─────
export async function restore(c: Ctx): Promise<Reply> {
  const customer = await findCustomer(c, true)
  await db.query(`update customers set deleted_at = null, updated_at = ${NOW} where id = $1`, [
    customer.id,
  ])
  await forgetPhoneReview(c.bid)
  await logActivity(db, c, 'restore', 'استعاد العميل: ' + customer.name, {
    subjectId: Number(customer.id),
    subjectType: 'customer',
  })
  return back(ok(c.t('تمت الاستعادة: :name', { name: customer.name })))
}
const PAPERS = ['customer_invoices', 'customer_payments', 'customer_payment_links']
/** المحوُ النهائيّ لمن يملك الإعدادات. ومن له مستندٌ ماليّ يبقى في المحذوفات بسجلّه (customerPurgeRefusal) */
export async function purge(c: Ctx): Promise<Reply> {
  if (!P.allows(c.user, 'settings'))
    throw new Abort(403, c.t('ليس لديك صلاحية للمحو النهائي — وهو في الإعدادات.'))
  const customer = await findCustomer(c, true)
  const name = customer.name
  const refusal = await transaction(async (tx) => {
    const fresh = await first(
      'select id from customers where business_id = $1 and id = $2 and deleted_at is not null for update',
      [c.bid, customer.id],
      tx
    )
    if (!fresh) return c.t('لم يعد هذا العميل في المحذوفات — استُعيد قبل لحظة.')
    for (const table of PAPERS)
      if (await exists(`select 1 from ${table} where customer_id = $1 limit 1`, [fresh.id], tx))
        return c.t(
          '«:name» له فواتير أو تحصيلات أو روابط دفع — لا يُمحى نهائيًّا، ويبقى في المحذوفات بسجلّه.',
          { name }
        )
    c.wrote = true
    await tx.query('delete from customers where id = $1', [fresh.id])
    return null
  })
  if (refusal !== null) return back({ msg: refusal, type: 'danger' })
  await forgetPhoneReview(c.bid)
  await logActivity(db, c, 'deleted', 'محا العميل نهائيًّا: ' + name, {
    subjectId: Number(customer.id),
    subjectType: 'customer',
  })
  return back({ msg: c.t('تم المحو النهائي: :name', { name }), type: 'warning' })
}
