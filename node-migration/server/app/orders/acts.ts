/**
 * C8 — ما يُشغَّل مولَّدًا من متحكّمات Laravel (generated/، ‎c8/generate.sh‎): القبضُ عند التسليم، ونقلُ الطلب وإلغاؤه بقطع البوتيك وإشعاره،
 * وبابُ C6 نفسُه (‎invoices/render/bridge.ts‎) هو السياقُ والردّ.
 */
import { register } from '../pdf/runtime/eloquent.js'
import { does } from '../invoices/render/bridge.js'
import { CollectOnDeliveryController } from './generated/classes/CollectOnDeliveryController.js'
import { OrderController } from './generated/classes/OrderController.js'
import { OrderDetailController } from './generated/classes/OrderDetailController.js'
import { PageController } from './generated/classes/PageController.js'
import { PreparationController } from './generated/classes/PreparationController.js'
import { all } from './generated/models.js'
import './render/events.js'
import './render/repeated.js'

for (const c of all) register(c)
/** فعلٌ يأخذ ‎$request‎ ثمّ معرّفَ مساره، وآخرُ يأخذ المعرّفَ وحده */
const asks = (Controller: any, method: string, param = 'number') => does((request, c) => new Controller()[method](request, c.http.params[param]))
const by = (Controller: any, method: string, param = 'number') => does((_, c) => new Controller()[method](c.http.params[param]))

export const collectOnDelivery = asks(CollectOnDeliveryController, 'store')
export const status = asks(OrderDetailController, 'status'), move = asks(PreparationController, 'move'), destroy = asks(OrderController, 'destroy')
export const pageQuestion = by(OrderDetailController, 'cancelQuestion'), boardQuestion = by(PreparationController, 'cancelQuestion')
export const boutiquePieces = asks(OrderDetailController, 'boutiquePieces'), boutiqueReturns = asks(OrderDetailController, 'boutiqueReturns'), boutiqueChecks = asks(OrderDetailController, 'boutiqueChecks')
export const invoiceMove = asks(PreparationController, 'invoiceMove', 'id')
export const show = by(PageController, 'ordersShow')
