/** T5F — متحكّمُ التحويلات (والتوريد لاحقًا): كلُّ فعلٍ دالّةٌ في وحدته خلف `merchant()` (سلسلةُ C4 نفسها) */
import type { HttpContext } from '@adonisjs/core/http'
import { Abort, merchant, type Handler } from '../settings/http.js'
import { featureAllowed, featureRefusal } from '../settings/business.js'
import * as supply from './supply.js'
import * as transfers from './transfers.js'

const behind = (handler: Handler) => (ctx: HttpContext) => merchant(ctx, handler)
/** وسيط CheckPlanFeature في Laravel: يرفض 403 بنصّ PlanFeatures::refusal قبل المتحكّم */
const gated = (key: string, handler: Handler): Handler => async (c, r) => {
  if (!featureAllowed(c.shop ?? null, key)) throw new Abort(403, featureRefusal(c.locale, c.shop ?? null, key))
  return handler(c, r)
}
export default class T5fController {
  transfersIndex = behind(transfers.index)
  transfersProducts = behind(transfers.products)
  transfersStore = behind(gated('enterprise_transfers', transfers.store))
  transfersShow = behind((c) => transfers.show(c))
  transfersApprove = behind(gated('enterprise_transfers', transfers.approveStep))
  transfersReject = behind(transfers.rejectStep)
  transfersPrepare = behind(gated('enterprise_transfers', transfers.prepareStep))
  transfersDispatch = behind(gated('enterprise_transfers', transfers.sendStep))
  transfersReceive = behind(transfers.receiveStep)
  transfersResolve = behind(transfers.resolveStep)
  transfersCancel = behind(transfers.cancelStep)
  supplyIndex = behind(supply.index)
  supplyStore = behind(gated('enterprise_replenishment', supply.store))
  supplyShow = behind((c) => supply.show(c))
  supplyApprove = behind(gated('enterprise_replenishment', supply.approveStep))
  supplyReject = behind(supply.rejectStep)
  supplyCancel = behind(supply.cancelStep)
}
