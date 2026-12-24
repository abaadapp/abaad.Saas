/** T5F — متحكّمُ التحويلات (والتوريد لاحقًا): كلُّ فعلٍ دالّةٌ في وحدته خلف `merchant()` (سلسلةُ C4 نفسها) */
import type { HttpContext } from '@adonisjs/core/http'
import { merchant, type Handler } from '../settings/http.js'
import * as transfers from './transfers.js'

const behind = (handler: Handler) => (ctx: HttpContext) => merchant(ctx, handler)
export default class T5fController {
  transfersIndex = behind(transfers.index)
  transfersProducts = behind(transfers.products)
  transfersStore = behind(transfers.store)
  transfersShow = behind((c) => transfers.show(c))
  transfersApprove = behind(transfers.approveStep)
  transfersReject = behind(transfers.rejectStep)
  transfersPrepare = behind(transfers.prepareStep)
  transfersDispatch = behind(transfers.sendStep)
  transfersReceive = behind(transfers.receiveStep)
  transfersResolve = behind(transfers.resolveStep)
  transfersCancel = behind(transfers.cancelStep)
}
