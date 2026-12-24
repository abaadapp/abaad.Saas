/** T5F — متحكّمُ التحويلات (والتوريد لاحقًا): كلُّ فعلٍ دالّةٌ في وحدته خلف `merchant()` (سلسلةُ C4 نفسها) */
import type { HttpContext } from '@adonisjs/core/http'
import { merchant, type Handler } from '../settings/http.js'
import { enforceFeature } from '../orders/gate.js'
import * as transfers from './transfers.js'

const behind = (handler: Handler) => (ctx: HttpContext) => merchant(ctx, handler)
/** وسيطُ الباقة (CheckPlanFeature) قبل المتحكّم: يُرفض بلا الميزة ولو كان المستندُ غيرَ موجود — بدالّة C8 نفسِها */
const licensed = (handler: Handler) => behind(async (c, ...rest) => {
  enforceFeature(c, 'enterprise_transfers')
  return handler(c, ...rest)
})
export default class T5fController {
  transfersIndex = behind(transfers.index)
  transfersProducts = behind(transfers.products)
  transfersStore = licensed(transfers.store)
  transfersShow = behind((c) => transfers.show(c))
  transfersApprove = licensed(transfers.approveStep)
  transfersReject = behind(transfers.rejectStep)
  transfersPrepare = licensed(transfers.prepareStep)
  transfersDispatch = licensed(transfers.sendStep)
  transfersReceive = behind(transfers.receiveStep)
  transfersResolve = behind(transfers.resolveStep)
  transfersCancel = behind(transfers.cancelStep)
}
