/** C8 — نقلُ الطلب بين أحواله: OrderDetailController::status وPreparationController::move وOrderController::destroy، فوق OrderTransition::apply */
import type { LaravelRequest } from '../core/validation/index.js'
import * as onPage from '../core/validation/generated/admin_order_detail_controller.js'
import * as onBoard from '../core/validation/generated/admin_preparation_controller.js'
import * as onList from '../core/validation/generated/admin_order_controller.js'
import { logActivity, NOW } from '../settings/activity.js'
import { Abort, back, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { first, scalar, transaction } from '../settings/rows.js'
import { NotPorted } from '../t3/sale.js'
import { db } from '../t4/env.js'
import { C } from './constants.js'
import { preparable } from './preparation.js'
import { notFor } from './support/board.js'
import { cancelOrder, refusalOf, withBoutique } from './support/cancel.js'
import { findOrder, type Row } from './support/order.js'

const MAY_CANCEL = 'preparation.cancel'
const [NEW, CONFIRMED, PREPARING, READY, OUT, DELIVERED] = C.STATUS.ALL as string[]
const CANCELLED = C.STATUS.CANCELLED

/** OrderStatus::canMove */
export function canMove(from: string | null, to: string): boolean {
  if (from === to || from === null) return true
  const next = (C.STATUS.NEXT as Record<string, string[]>)[from]
  return next === undefined || next.includes(to)
}
const EVENTS: Record<string, [setting: string, on: string]> = {
  [NEW]: ['wa_on_received', '1'],
  [CONFIRMED]: ['wa_on_order', '1'],
  [READY]: ['wa_on_ready', '1'],
  [OUT]: ['wa_on_out_for_delivery', '1'],
  [DELIVERED]: ['wa_on_delivered', '0'],
}
/**
 * WhatsAppAutomation::handle: رسالةُ الحال تُكتب في الطابور لمتجرٍ واتسابُه مفعَّل — وهي عند T11، فيُرفض النقلُ قبل أن يُكتب شيء.
 * المتجرُ الذي يسمّيه الإعداد (RIBBON) له أحوالُه: «جديد»، و«قيد التجهيز» بعد «جديد»، وبلا «تم التسليم».
 */
async function refuseNotice(c: Ctx, from: string | null, to: string): Promise<void> {
  const ribbon = (C.STATUS.RIBBON as number[]).includes(c.bid)
  const status = ribbon && from === NEW && to === PREPARING ? CONFIRMED : to
  const event = EVENTS[status]
  if (!event || (ribbon ? status === DELIVERED : status === NEW)) return
  if (from === to || !c.shop.business.whatsapp_enabled) return
  const setting = (bid: number | null, key: string) =>
    scalar('select value from settings where business_id is not distinct from $1 and key = $2 limit 1', [bid, key])
  const platform = (await setting(null, 'whatsapp_enabled')) ?? '0'
  if (['', '0'].includes(platform) || ((await setting(c.bid, event[0])) ?? event[1]) === '0') return
  throw new NotPorted('WhatsAppAutomation::handle (T11)')
}

/** OrderTransition::apply — يعيد رسالةَ الرفض أو الحالَ السابقة */
async function apply(c: Ctx, order: Row, to: string): Promise<{ from: string } | { error: string }> {
  try {
    return await transaction(async (tx) => {
      const fresh = (await first('select * from orders where id = $1 for update', [order.id], tx))!
      const from = fresh.status
      if (!canMove(from, to))
        return { error: c.t('لا يمكن نقل الطلب من «:from» إلى «:to».', { from, to }) }
      if (to === CANCELLED) {
        await cancelOrder(tx, c, Number(order.id), null)
        return { from }
      }
      if (from === to) return { from }
      await refuseNotice(c, from, to)
      const confirms = from === NEW && [CONFIRMED, PREPARING].includes(to) && fresh.confirmed_at === null
      const leaves = fresh.left_shop_at === null && (C.STATUS.LEFT_SHOP as string[]).includes(to)
      await tx.query(
        `update orders set status = $2, updated_at = ${NOW}${leaves ? `, left_shop_at = ${NOW}` : ''}${
          confirms ? `, confirmed_at = ${NOW}, confirmed_by = $3, confirmed_by_name = left($4, 120)` : ''
        } where id = $1`,
        [order.id, to, ...(confirms ? [c.user.id, c.user.name] : [])]
      )
      return { from }
    })
  } catch (e) {
    const error = refusalOf(e)
    if (error === null) throw e
    return { error }
  }
}
const refused = (field: string, msg: string): Reply => ({
  back: true,
  toast: { msg, type: 'danger' },
  errors: { [field]: msg },
  input: false,
})
async function moved(c: Ctx, order: Row, to: string, prefix: string): Promise<Reply> {
  const done = await apply(c, order, to)
  if ('error' in done) return refused('status', done.error)
  await logActivity(
    db,
    c,
    'status',
    `${prefix}نقل الطلب ${order.number} من «${done.from}» إلى «${to}»`,
    { subjectId: Number(order.id), subjectType: 'order' }
  )
  // WebsiteConfirmPrint: طلبُ الموقع يُطبع ساعةَ تأكيده
  const prints = order.channel === 'website' && done.from === NEW && to === CONFIRMED
  return {
    ...back({ msg: c.t('حالة الطلب: :status', { status: to }), type: 'success' }),
    ...(prints ? { flash: { website_confirmed: order.number } } : {}),
  }
}

export async function status(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const order = await findOrder(c)
  const { status: to } = await request.validateSet(onPage.status())
  if (to === CANCELLED && !P.may(c.user, MAY_CANCEL)) throw new Abort(403)
  return moved(c, order, to, '')
}
export async function move(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { status: to } = await request.validateSet(onBoard.move())
  const order = await preparable(c)
  if (to === CANCELLED && !P.may(c.user, MAY_CANCEL))
    return refused('status', c.t('لا تملك صلاحيّة إلغاء الطلب من لوحة التجهيز.'))
  if (notFor(order.fulfillment_type).includes(to))
    return refused(
      'status',
      c.t(
        order.fulfillment_type === 'pickup'
          ? '«:status» لا تناسب طلب استلامٍ من المحل.'
          : '«:status» لا تناسب طلب توصيل.',
        { status: to }
      )
    )
  return moved(c, order, to, 'التجهيز: ')
}
/** حذفُ البيعة: إلغاءٌ من المالك وحده، من أيّ فرع */
export async function destroy(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!P.isOwner(c.user)) throw new Abort(403)
  const order = await findOrder(c, true)
  await request.validateSet(onList.destroy())
  try {
    await transaction((tx) => cancelOrder(tx, c, Number(order.id), c.t('حذف البيعة')))
  } catch (e) {
    const error = refusalOf(e)
    if (error === null) throw e
    return refused('order', error)
  }
  return back({ msg: c.t('حُذفت البيعة — أُلغي أثرها المالي وعاد المخزون'), type: 'success' })
}

/** BoutiqueReturns::cancelQuestion — ما يُسأل عنه قبل الإلغاء: قطعُ البوتيك وحدها، فإن خلا منها فلا سؤال */
async function question(order: Row): Promise<Reply> {
  const cancelled = order.status === CANCELLED
  if (!cancelled && (await withBoutique(db, Number(order.id))))
    throw new NotPorted('BoutiqueReturns::cancelQuestion with boutique pieces')
  const left = (C.STATUS.LEFT_SHOP as string[]).includes(order.status) || order.left_shop_at !== null
  return {
    json: { pieces: [], lines: [], unsettled: [], maybe_left: [], left_shop: !cancelled && left },
  }
}
const mayAsk = (c: Ctx): void => {
  if (!P.may(c.user, MAY_CANCEL)) throw new Abort(403)
}
export async function pageQuestion(c: Ctx): Promise<Reply> {
  mayAsk(c)
  return question(await findOrder(c))
}
export async function boardQuestion(c: Ctx): Promise<Reply> {
  mayAsk(c)
  return question(await preparable(c))
}
