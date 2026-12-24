/** C14 — بابُ القسم: سلسلةُ C4 ‏(merchant) ومعها وسيطُ ‎`may:`‎ من المانيفست، واستثناءُ الفترة المقفلة كما يرسمه Laravel */
import type { HttpContext } from '@adonisjs/core/http'
import { registeredFromManifest } from '../manifest/registered.js'
import { Abort, merchant, type Handler, type Reply } from '../settings/http.js'
import { MAX_ID } from './support/db.js'
import { may } from '../settings/permissions.js'
import { ClosedPeriod as ConsoleClosedPeriod } from '../console/support/ledger.js'
import { ClosedPeriod } from '../t3/sale.js'

const actions = new Map<string, string[]>()
/** أفعالُ ‎may:‎ على المسار */
function required(route: string): string[] {
  if (!actions.size)
    for (const r of registeredFromManifest())
      actions.set(r.name, r.laravelMiddleware.filter((m) => m.startsWith('may:')).map((m) => m.slice(4)))
  return actions.get(route) ?? []
}
export const json = (body: unknown, status = 200): Reply => ({ json: body, status })
export const behind = (handler: Handler) => (ctx: HttpContext) =>
  merchant(ctx, async (c, request) => {
    for (const action of required(ctx.route!.name!))
      if (!may(c.user, action)) throw new Abort(403, MAY_REFUSED)
    // معرّفٌ فوق سعة العدد: صفحتا المنتج تردّان 404، وما سواهما خطأُ نوعٍ أو مدًى (500) قبل أيّ عمل
    if (Object.values(ctx.params).some((v) => /^\d+$/.test(String(v)) && BigInt(String(v)) > MAX_ID)) {
      if (['admin.products.show', 'admin.products.edit'].includes(ctx.route!.name!)) throw new Abort(404)
      throw new Error('Numeric route parameter out of range')
    }
    try {
      return await handler(c, request)
    } catch (e) {
      // ClosedPeriod::render
      if (e instanceof ClosedPeriod || e instanceof ConsoleClosedPeriod)
        return request.expectsJson()
          ? { json: { message: e.message, errors: { period: [e.message] } }, status: 422 }
          : { back: true, errors: { period: e.message }, input: false, toast: { msg: e.message, type: 'danger' } }
      throw e
    }
  })
export const MAY_REFUSED = 'ليس لديك صلاحية لهذا الإجراء.'
