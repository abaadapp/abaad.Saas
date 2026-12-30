/**
 * C8 — ما يُشغَّل مولَّدًا من متحكّمات Laravel (generated/، ‎c8/generate.sh‎): القبضُ عند التسليم، ونقلُ الطلب وإلغاؤه بقطع البوتيك وإشعاره،
 * وبابُ C6 نفسُه (‎invoices/render/bridge.ts‎) هو السياقُ والردّ.
 */
import { ctx } from '../pdf/runtime/ctx.js'
import { register } from '../pdf/runtime/eloquent.js'
import { refundDebt } from '../finance/support/paymob_entries.js'
import { amendSession } from '../settings/session.js'
import { may } from '../settings/permissions.js'
import { db } from '../t4/env.js'
import { does as run } from '../invoices/render/bridge.js'
import { CollectOnDeliveryController } from './generated/classes/CollectOnDeliveryController.js'
import { OrderController } from './generated/classes/OrderController.js'
import { OrderDetailController } from './generated/classes/OrderDetailController.js'
import { OrderEditController } from './generated/classes/OrderEditController.js'
import { PageController } from './generated/classes/PageController.js'
import { PreparationController } from './generated/classes/PreparationController.js'
import { all } from './generated/models.js'
import './render/events.js'
import './render/repeated.js'

for (const c of all) register(c)
/** بائعٌ مختارٌ زال يُنسى من الجلسة (‎PosCashier::current‎): الشجرةُ تنساه من نسختها، وهنا من الجلسة المحفوظة */
const CASHIER = 'pos_cashier_id'
const does: typeof run = (work) =>
  run(async (request, c) => {
    try {
      return await work(request, c)
    } finally {
      if (c.session[CASHIER] && !ctx().session?.has(CASHIER)) await amendSession(c.sid, { forget: [CASHIER] })
    }
  })
/** فعلٌ يأخذ ‎$request‎ ثمّ معرّفَ مساره، وآخرُ يأخذ المعرّفَ وحده */
const asks = (Controller: any, method: string, param = 'number') => does((request, c) => new Controller()[method](request, c.http.params[param]))
const by = (Controller: any, method: string, param = 'number') => does((_, c) => new Controller()[method](c.http.params[param]))

export const collectOnDelivery = asks(CollectOnDeliveryController, 'store')
export const status = asks(OrderDetailController, 'status'), move = asks(PreparationController, 'move'), destroy = asks(OrderController, 'destroy')
export const pageQuestion = by(OrderDetailController, 'cancelQuestion'), boardQuestion = by(PreparationController, 'cancelQuestion')
export const boutiquePieces = asks(OrderDetailController, 'boutiquePieces'), boutiqueReturns = asks(OrderDetailController, 'boutiqueReturns'), boutiqueChecks = asks(OrderDetailController, 'boutiqueChecks')
export const invoiceMove = asks(PreparationController, 'invoiceMove', 'id')
/** تصحيحُ الفاتورة من صفحة الطلب: ‎items‎ و‎addons‎ يأخذان معرّفاتٍ بعد الرقم */
const edits = (method: string, ...ids: string[]) =>
  does((request, c) => (new OrderEditController() as any)[method](request, c.http.params.number, ...ids.map((k) => c.http.params[k])))
export const editItem = edits('update', 'item'), editAddon = edits('addon', 'item', 'addon'), editReplace = edits('replace', 'item'), editNote = edits('note', 'item')
export const editStore = edits('store'), editPayment = edits('payment'), editCollect = edits('collect')
const page = by(PageController, 'ordersShow')
/** ومعها بابُ تحصيل دينٍ عاد باسترجاع Paymob، حيث لا يُفتح للمتجر بابُ «تحصيل المتبقّي» */
export const show: typeof page = async (c, request) => {
  const reply = (await page(c, request)) as any
  if (!reply?.props?.order?.balance_due || !may(c.user, 'order.edit')) return reply
  const owed = await refundDebt({ one: async (sql: string, v?: any[]) => (await db.query(sql, v)).rows[0] ?? null } as any, c.bid, { order: String(c.http.params.number) })
  return owed ? { ...reply, props: { ...reply.props, refundDebt: Number(owed.id) } } : reply
}
