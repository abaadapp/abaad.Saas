/** C8 — باب مسارات القسم: سلسلة C4 (`merchant`) ومعها وسيط الباقة `plan` (CheckPlanFeature) قبل المتحكّم */
import type { HttpContext } from '@adonisjs/core/http'
import { featureAllowed, featureRefusal } from '../settings/business.js'
import { Abort, merchant, type Ctx, type Handler, type Reply } from '../settings/http.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { errorPageHtml } from '../core/error_page.js'
import { expectsJson } from '../core/validation/http.js'
import { C } from './constants.js'
import * as P from '../settings/permissions.js'
import { open, queryOf } from '../reports/http.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { bareHeaders, secureHeaders } from './support/secure.js'
import { throttled } from './support/throttle.js'

/** PlanFeatures::enforce */
export function enforceFeature(c: Ctx, key: string): void {
  if (!featureAllowed(c.shop, key)) throw new Abort(403, featureRefusal(c.locale, c.shop, key))
}
/** ردٌّ بنصّه لا بصفحة Inertia: ورقةٌ أو ملفّ أو صفحةُ خطأ */
export type Raw = {
  raw: string | Buffer
  type: string
  status?: number
  headers?: Record<string, string>
  /** ملفٌّ يتدفّق: لا جسمَ له عند وسيط Inertia */
  stream?: true
}
type Worker = (c: Ctx, request: LaravelRequest) => Promise<Reply | Raw>
const NATIVE = [403, 404, 419]
/** 429 بصفحة الإطار، وما لا صفحةَ له فيه (422 لفترةٍ غير صالحة) بصفحة Symfony العامّة؛ ولعميل JSON الرسالة */
function errorPage(c: Ctx, e: Abort): Reply | Raw {
  if (expectsJson((n) => c.http.request.header(n)))
    return { json: { message: e.message }, status: e.status }
  const page = e.status === 429 ? errorPageHtml(429) : C.ERRORS[422]
  return { raw: page, type: 'text/html; charset=UTF-8', status: e.status }
}
export type Guards = {
  feature?: string
  may?: string
  throttle?: [name: string, max: number]
  /** ملفٌّ يحمل رقمَ متجر الصفحة (TenantExportGuard::REQUIRED) */
  export?: boolean
}
/** أليس رقمُ المتجر في الرابط رقمَ متجر الجلسة؟ والردُّ نفسُه (409) عند C2 */
async function strayExport(ctx: HttpContext): Promise<boolean> {
  const { user } = await resolveLaravelAuth(ctx.request.header('cookie'))
  return user !== null && queryOf(ctx).expected_business_id !== String(user.business_id ?? '')
}
export const behind = (worker: Worker, guards: Guards = {}) => async (ctx: HttpContext) => {
  const { feature, may, throttle } = guards
  if (guards.export && (await strayExport(ctx))) {
    secureHeaders(ctx)
    return open(ctx, ctx.route!.name!, { export: true }, () => Promise.reject(new Error('stray export')))
  }
  let raw: Raw | null = null
  // ThrottleRequests يسبق SecurityHeaders في ترتيب Laravel: ردُّه ‎429‎ بلا ترويسات الأمان، وسلسلةُ التاجر تكتبها لحظةَ الإرسال
  let held = false
  const flush = ctx.response.writeHead.bind(ctx.response)
  ctx.response.writeHead = (status?: number) => {
    if (held) bareHeaders(ctx)
    return flush(status)
  }
  const handler: Handler = async (c, request) => {
    if (feature) enforceFeature(c, feature)
    // RequireAction (`may:`)
    if (may && !P.may(c.user, may)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
    const guarded = async () => {
      if (throttle) {
        const wait = await throttled(throttle[0], String(c.user.id), throttle[1])
        if (wait !== null) {
          c.http.response.header('Retry-After', String(wait))
          held = true
          throw new Abort(429, 'Too Many Attempts.')
        }
      }
      return worker(c, request)
    }
    const reply = await guarded().catch((e: unknown) => {
      if (e instanceof Abort && !NATIVE.includes(e.status)) return errorPage(c, e)
      throw e
    })
    if (!('raw' in reply)) return reply
    // Inertia\Middleware::onEmptyResponse: الملفُّ المتدفّق لطلب Inertia يصير عودةً إلى الصفحة السابقة
    if (reply.stream && c.http.request.header('x-inertia')) return { back: true }
    raw = reply
    return { json: null }
  }
  const sent = await merchant(ctx, handler)
  if (raw === null) return sent
  const { raw: body, type, status = 200, headers = {} } = raw as Raw
  for (const [k, v] of Object.entries(headers)) ctx.response.header(k, v)
  return ctx.response.status(status).header('content-type', type).send(body)
}
