/** C8 — باب مسارات القسم: سلسلة C4 (`merchant`) ومعها وسيط الباقة `plan` (CheckPlanFeature) قبل المتحكّم */
import type { HttpContext } from '@adonisjs/core/http'
import { featureAllowed, featureRefusal } from '../settings/business.js'
import { Abort, merchant, type Ctx, type Handler } from '../settings/http.js'

/** PlanFeatures::enforce */
export function enforceFeature(c: Ctx, key: string): void {
  if (!featureAllowed(c.shop, key)) throw new Abort(403, featureRefusal(c.locale, c.shop, key))
}
export const behind = (handler: Handler, feature?: string) => (ctx: HttpContext) =>
  merchant(ctx, (c, request) => {
    if (feature) enforceFeature(c, feature)
    return handler(c, request)
  })
