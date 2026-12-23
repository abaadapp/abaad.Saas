/** C8 — باب مسارات القسم: سلسلة C4 (`merchant`) ومعها وسيط الباقة `plan` (CheckPlanFeature) قبل المتحكّم */
import type { HttpContext } from '@adonisjs/core/http'
import { featureAllowed, featureRefusal } from '../settings/business.js'
import { Abort, merchant, type Ctx, type Handler, type Reply } from '../settings/http.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { expectsJson } from '../core/validation/http.js'
import { C } from './constants.js'

/** PlanFeatures::enforce */
export function enforceFeature(c: Ctx, key: string): void {
  if (!featureAllowed(c.shop, key)) throw new Abort(403, featureRefusal(c.locale, c.shop, key))
}
/** ردٌّ بنصّه لا بصفحة Inertia: ورقةٌ أو ملفّ أو صفحةُ خطأ */
export type Raw = { raw: string | Buffer; type: string; status?: number; headers?: Record<string, string> }
type Worker = (c: Ctx, request: LaravelRequest) => Promise<Reply | Raw>
const NATIVE = [403, 404, 419]
/** ما لا صفحةَ له في إطار Laravel (422 لفترةٍ غير صالحة): صفحةُ Symfony العامّة بلا الرسالة، ولعميل JSON الرسالة */
function errorPage(c: Ctx, e: Abort): Reply | Raw {
  if (expectsJson((n) => c.http.request.header(n)))
    return { json: { message: e.message }, status: e.status }
  return { raw: C.ERRORS[422], type: 'text/html; charset=UTF-8', status: e.status }
}
export const behind = (worker: Worker, feature?: string) => async (ctx: HttpContext) => {
  let raw: Raw | null = null
  const handler: Handler = async (c, request) => {
    if (feature) enforceFeature(c, feature)
    const reply = await worker(c, request).catch((e: unknown) => {
      if (e instanceof Abort && !NATIVE.includes(e.status)) return errorPage(c, e)
      throw e
    })
    if (!('raw' in reply)) return reply
    raw = reply
    return { json: null }
  }
  const sent = await merchant(ctx, handler)
  if (raw === null) return sent
  const { raw: body, type, status = 200, headers = {} } = raw as Raw
  for (const [k, v] of Object.entries(headers)) ctx.response.header(k, v)
  return ctx.response.status(status).header('content-type', type).send(body)
}
