/**
 * C8 — إلغاءُ طلب (OrderCorrection::cancel): المخزونُ والكوبونُ والنقاطُ وقيودُ البيع والتحصيل والفاتورةُ التي تحمله، في معاملةٍ واحدة.
 * خارج النقل (501 بلا كتابة): طلبٌ فيه قطعةُ بوتيك أو مستحقٌّ لصاحبها، وطلبٌ رُدّت نقاطُه بإشعار دائن؛ وما يستثنيه t3d/billed.ts من الفواتير.
 */
import type { PoolClient } from 'pg'
import { Ctx as Books } from '../../console/ctx.js'
import { LedgerRefused } from '../../console/support/ledger.js'
import { reverse } from '../../finance/support/ledger.js'
import { logActivity, NOW } from '../../settings/activity.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { all, exists, first, insertRow } from '../../settings/rows.js'
import { float14 } from '../../t3/money.js'
import { NotPorted, S } from '../../t3/sale.js'
import { assertUnderLock, billedRefusal, issueCancelNote } from '../../t3d/billed.js'
import { filedCovering } from '../../t3d/period.js'
import { lockShelves } from '../../t5/stock.js'
import { C } from '../constants.js'
import { giveBack, linesOf, shelvesOf, type Shelf } from './line_stock.js'

type Row = Record<string, any>
const CANCELLED = C.STATUS.CANCELLED
const ORDER = 'App\\Models\\Order'
const TRANSACTION = 'App\\Models\\Transaction'
const ACCRUAL = 'حصة بوتيك يوم البيع'
/** RuntimeException — رسالةٌ يعرضها المتحكّم */
export class Refused extends Error {}

/** قطعةُ بوتيك في الطلب أو مستحقٌّ لصاحبها */
export const withBoutique = (on: Queryable, orderId: number): Promise<boolean> =>
  exists(
    `select 1 where exists (select 1 from boutique_component_dues where order_id = $1) or exists (
      select 1 from order_items where order_id = $1 and (boutique_id is not null or boutique_policy is not null or boutique_accrued is not null
        or boutique_settlement_id is not null or boutique_accrual_entry_id is not null))`,
    [orderId],
    on
  )
async function portable(tx: PoolClient, order: Row): Promise<void> {
  const has = (sql: string) => exists(`${sql} limit 1`, [order.id], tx)
  if (await withBoutique(tx, order.id))
    throw new NotPorted('OrderCorrection::cancel with boutique pieces (BoutiqueDues, BoutiqueReturns)')
  if (await has("select 1 from point_transactions where order_id = $1 and source_key is not null and source_key not like 'till-return:%'"))
    throw new NotPorted('EarnedPointsOnReturn::dueOf')
  if (await has('select 1 from customer_credit_note_orders where order_id = $1'))
    throw new NotPorted('BilledOrderCancel::cuts')
}
async function releaseCoupon(tx: PoolClient, order: Row): Promise<void> {
  if ((order.coupon_code ?? '').trim() === '') return
  await tx.query(
    `update coupons set used_count = used_count - 1, updated_at = ${NOW} where business_id = $1 and code = $2 and used_count > 0`,
    [order.business_id, order.coupon_code]
  )
  await tx.query('delete from coupon_redemptions where order_id = $1', [order.id])
}
/** ما اكتُسب يُسحب بقدر ما بقي في رصيده، وما استُبدل يُردّ كاملًا */
async function reverseLoyalty(tx: PoolClient, order: Row): Promise<void> {
  const customer =
    order.customer_id &&
    (await first(
      'select id, points from customers where business_id = $1 and id = $2 and deleted_at is null',
      [order.business_id, order.customer_id],
      tx
    ))
  if (!customer) return
  const move = async (type: 'earn' | 'redeem', points: number, note: string) => {
    const { rows } = await tx.query(
      `update customers set points = points + $2, updated_at = ${NOW} where id = $1 returning points`,
      [customer.id, points]
    )
    await insertRow(tx, 'point_transactions', {
      business_id: order.business_id,
      customer_id: customer.id,
      order_id: order.id,
      type,
      points,
      balance_after: rows[0].points,
      note: note + order.number,
    })
  }
  const earned = Number(order.points_earned)
  const redeemed = Number(order.redeemed_points)
  const take = Math.min(earned, Number(customer.points))
  if (take > 0) await move('redeem', -take, 'إلغاء فاتورة ')
  if (redeemed > 0) await move('earn', redeemed, 'ردّ نقاط فاتورة ملغاة ')
  if (earned > 0 || redeemed > 0)
    await tx.query(
      `update orders set points_earned = 0, redeemed_points = 0, updated_at = ${NOW} where id = $1`,
      [order.id]
    )
}
/** Books::liveEntriesFor ثمّ Ledger::reverse لكلٍّ منها */
async function reverseEntries(x: Books, type: string, id: unknown, userId: number, reason: string) {
  const live = await x.q(
    `select id from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null and source <> $3 order by id`,
    [type, id, ACCRUAL]
  )
  for (const e of live) await reverse(x, e.id, null, userId, reason)
}

/** رفضٌ قبل أيّ قفل: إقرارٌ ضريبيٌّ قُدِّم عن يومه، أو فاتورةٌ لا يبقى فيها ما يغطّيه. يعيد false لما هو ملغى من قبل */
async function mayCancel(tx: PoolClient, c: Ctx, order: Row): Promise<boolean> {
  const filed = await filedCovering(tx, c.bid, order.sold_on)
  if (filed !== null)
    throw new Refused(
      c.t(
        'هذه الفاتورة داخلةٌ في إقرارٍ ضريبيّ قُدِّم في :date — لا تُلغى. وتصحيحُها يكون بإشعارِ دائنٍ في فترةٍ مفتوحة.',
        { date: filed }
      )
    )
  if (order.status === CANCELLED) return false
  const why = await billedRefusal(tx, order, c.locale)
  if (why !== null) throw new Refused(why)
  return true
}
/** داخل معاملة المستدعي؛ والرفضُ يُرمى فيعيدها كلَّها */
export async function cancelOrder(tx: PoolClient, c: Ctx, orderId: number, reason: string | null): Promise<void> {
  const order = (await first(
    'select *, coalesce(ordered_at, created_at)::text as sold_on from orders where id = $1 for update',
    [orderId],
    tx
  ))!
  if (!(await mayCancel(tx, c, order))) return
  if (c.session[S.CASHIER_KEY]) throw new NotPorted('PosCashier: chosen cashier')
  const lines = await linesOf(tx, orderId)
  await portable(tx, order)
  const x = new Books(tx, c.locale, () => {})
  ;(x as unknown as { depth: number }).depth = 1 // المعاملةُ مفتوحةٌ من المستدعي
  const userId = Number(c.user.id)
  const why = reason ?? c.t('إلغاء الطلب')
  const shelf: Shelf = {
    bid: c.bid,
    branchId: order.branch_id,
    number: order.number,
    employee: c.user.name,
  }
  c.wrote = true
  // الأقفالُ بترتيبٍ واحد: الأصنافُ فالكوبونُ فالمتجر
  await lockShelves(tx, c.bid, await shelvesOf(tx, shelf, lines))
  if (order.coupon_code)
    await tx.query('select id from coupons where business_id = $1 and code = $2 for update', [
      c.bid,
      order.coupon_code,
    ])
  await tx.query('select id from businesses where id = $1 for update', [c.bid])
  await giveBack(tx, shelf, lines)
  await releaseCoupon(tx, order)
  await reverseLoyalty(tx, order)
  await assertUnderLock(tx, order, c.locale, Refused)
  const settlements = await all(
    `select id from transactions where order_id = $1 and kind = any($2) and deleted_at is null order by id`,
    [orderId, C.STATUS.SETTLEMENT_KINDS],
    tx
  )
  for (const s of settlements) await reverseEntries(x, TRANSACTION, s.id, userId, why)
  await tx.query(
    `update transactions set deleted_at = ${NOW}, updated_at = ${NOW} where order_id = $1 and deleted_at is null`,
    [orderId]
  )
  await reverseEntries(x, ORDER, orderId, userId, why)
  await tx.query(`update orders set status = $2, updated_at = ${NOW} where id = $1`, [orderId, CANCELLED])
  await issueCancelNote(tx, c.user, order, reason ?? c.t('إلغاء الطلب ') + order.number, (type: string, id: number, text: string, action: string) =>
    logActivity(tx, c, action, text, { subjectId: id, subjectType: type })
  )
  await insertRow(tx, 'order_edits', {
    business_id: c.bid,
    order_id: orderId,
    order_item_id: null,
    kind: 'إلغاء',
    subject: order.number,
    order_total_before: order.total,
    order_total_after: order.total,
    reason: why,
    user_id: userId,
    employee_name: c.user.name,
  })
  const because = reason ? ` — ${reason}` : ''
  await logActivity(
    tx,
    c,
    'deleted',
    `أُلغي الطلب ${order.number} بقيمة ${float14(Number(order.total))}${because} — أُلغي أثره المالي`,
    { subjectId: orderId, subjectType: 'order' }
  )
}
/** رسالةُ ما يلتقطه ‎catch (RuntimeException)‎، أو null */
export const refusalOf = (e: unknown): string | null =>
  e instanceof Refused || e instanceof LedgerRefused ? e.message : null
