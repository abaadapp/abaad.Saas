import type { HttpContext } from '@adonisjs/core/http'
import { setQuantity } from '../t3d/ret.js'

export default class T3dController {
  /** PUT /admin/orders/:number/items/:item — OrderEditController::update (المرتجع الجزئيّ) */
  async returnLine(ctx: HttpContext) { return setQuantity(ctx, 'admin.orders.items.update') }

  /** PUT /pos/orders/:number/items/:item — بابُ الصندوق نفسُه تحت pos.branch (فرعُ الجهاز): لم يُنقل */
  async returnLinePos(ctx: HttpContext) { return ctx.response.status(501).send('T3D: not ported — the till door of the line correction (device branch)') }
}
