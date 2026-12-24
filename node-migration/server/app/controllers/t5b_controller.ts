/** T5B — أبوابُ الجرد المعتمد (انظر t5b/stockcount.ts) */
import type { HttpContext } from '@adonisjs/core/http'
import { stockCountRoute } from '../t5b/stockcount.js'

export default class T5bController {
  async stockCountShow(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount', false) }
  async stockCountStart(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.start', true) }
  async stockCountLines(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.lines', true) }
  async stockCountEmpty(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.empty', true) }
  async stockCountApprove(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.approve', true) }
  async stockCountVoid(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.void', true) }
}
