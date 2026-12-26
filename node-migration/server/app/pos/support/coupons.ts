/** C5 — كوبونُ الصندوق: البحثُ والرفضُ والخصم، وCouponLimits (سقفُ كلّ زبون)، ومعرفةُ الزبون كما يعرفه الدفع */
import { trim } from '../../core/validation/php.js'
import { whatsappPhone } from '../../core/validation/custom_rules.js'
import { filled, fl, r3 } from '../../reports/php.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import type { Row, Work } from './work.js'

const NOW = `(now() at time zone 'Asia/Muscat')`
/** strtoupper: ASCII وحدها */
const upper = (s: string) => s.replace(/[a-z]/g, (ch) => ch.toUpperCase())
export const find = async (x: Work, c: Ctx, code: string | null, lock = false): Promise<Row | null> =>
  code === null || code === '' || code === '0'
    ? null
    : x.one(
        `select *, (expires_at is not null and date_trunc('day', expires_at) + interval '1 day' - interval '1 microsecond' < ${NOW}) as expired
           from coupons where business_id = $1 and UPPER(code) = $2 limit 1${lock ? ' for update' : ''}`,
        [c.bid, upper(trim(code))]
      )
/** Coupon::discountFor */
export function discountFor(k: Row, subtotal: number): number {
  if (subtotal < fl(k.min_order)) return 0
  const d = k.type === 'نسبة' ? (subtotal * fl(k.value)) / 100 : fl(k.value)
  return r3(Math.min(d, subtotal))
}
/** ما يُقال قبل سؤال سقف الزبون */
export function refusal(c: Ctx, k: Row | null, subtotal: number, money: (v: number) => string): string | null {
  if (!k) return c.t('كود الخصم غير صحيح')
  if (!k.active) return c.t('هذا الكوبون موقوف')
  if (k.expired) return c.t('انتهت صلاحية الكوبون')
  if (k.max_uses !== null && k.used_count >= k.max_uses) return c.t('انتهت مرات استخدام الكوبون')
  if (subtotal < fl(k.min_order)) return c.t('الحد الأدنى للطلب :amount', { amount: money(fl(k.min_order)) })
  return null
}
/** CouponLimits::identity */
export function identity(customer: Row | null, rawPhone: string | null): string | null {
  const own = customer?.phone
  const phone = whatsappPhone(own !== undefined && own !== null && own !== '' && own !== '0' ? own : rawPhone)
  return phone !== null ? 'phone:' + phone : customer ? 'customer:' + customer.id : null
}
/** CouponLimits::refusal */
export async function limitRefusal(x: Work, c: Ctx, k: Row, key: string | null, customerId: number | null): Promise<string | null> {
  if (k.max_uses !== null) {
    const { n } = (await x.one(`select count(*) as n from coupon_redemptions where business_id = $1 and coupon_id = $2 and order_id is null and reserved_until > ${NOW}`, [k.business_id, k.id]))!
    if (k.used_count + n >= k.max_uses) return c.t('انتهت مرات استخدام الكوبون')
  }
  if (k.per_customer_limit === null) return null
  if (key === null && customerId === null) return c.t('هذا الكوبون محدودٌ لكلّ زبون — أضف رقم هاتف الزبون ليُحسب له.')
  const { n } = (await x.one(
    `select count(*) as n from coupon_redemptions where business_id = $1 and coupon_id = $2 and (($3::text is not null and customer_key = $3) or ($4::bigint is not null and customer_id = $4))
        and ($5::timestamp is null or redeemed_at >= $5 or reserved_until is not null) and (order_id is not null or reserved_until > ${NOW})`,
    [k.business_id, k.id, key, customerId, k.per_customer_since]
  ))!
  return n >= k.per_customer_limit ? c.t('حدُّ هذا الكوبون :n استخدام لكل زبون، وقد بلغه هذا الزبون.', { n: k.per_customer_limit }) : null
}
/** PosController::customerFor — بالمعرّف، ثمّ الهاتف، ثمّ اسمٍ لا يحمله إلّا واحد */
export async function customerFor(x: Work, c: Ctx, name: string | null, id: number | null, phone: string | null): Promise<Row | null> {
  const from = 'select * from customers where business_id = $1 and'
  if (id) return x.one(`${from} id = $2 and deleted_at is null`, [c.bid, id])
  if (filled(phone)) {
    const found = await x.one(`${from} phone = $2 and deleted_at is null limit 1`, [c.bid, phone])
    if (found) return found
  }
  if (name === null || name === '' || name === '0' || name === C.FLOWER.WALK_IN) return null
  const matches = await x.q(`${from} (name = $2 or name_en = $2) and deleted_at is null limit 2`, [c.bid, name])
  return matches.length === 1 ? matches[0] : null
}
