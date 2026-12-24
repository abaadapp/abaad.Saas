/** T5B — كتابة المخزون والمنتج (انظر t5b/*.ts لكلّ مسارٍ وما يبقى 501) */
import type { HttpContext } from '@adonisjs/core/http'
import { destroy, quick, store, toggle, update } from '../t5b/product.js'
import { adjustmentStore, movementStore, stocktakeApply } from '../t5b/inventory.js'
import { stockCountRoute } from '../t5b/stockcount.js'

export default class T5bController {
  async adjustmentStore(ctx: HttpContext) { return adjustmentStore(ctx) }
  async stocktakeApply(ctx: HttpContext) { return stocktakeApply(ctx) }
  async movementStore(ctx: HttpContext) { return movementStore(ctx) }
  async stockCountShow(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount', false) }
  async stockCountStart(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.start', true) }
  async stockCountLines(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.lines', true) }
  async stockCountEmpty(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.empty', true) }
  async stockCountApprove(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.approve', true) }
  async stockCountVoid(ctx: HttpContext) { return stockCountRoute(ctx, 'admin.inventory.stockCount.void', true) }
  async productStore(ctx: HttpContext) { return store(ctx) }
  async productUpdate(ctx: HttpContext) { return update(ctx) }
  async productQuick(ctx: HttpContext) { return quick(ctx) }
  async productToggle(ctx: HttpContext) { return toggle(ctx) }
  async productDestroy(ctx: HttpContext) { return destroy(ctx) }
}
