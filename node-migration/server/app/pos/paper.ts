/**
 * C5 — ورقُ الصندوق: الإيصالُ (PDF وHTML) وورقةُ التجهيز لطابعته. الورقةُ وأفعالُها من C15 (`pdf/http.ts` ← `perform`)، والحارسُ سلسلةُ الصندوق (http.ts).
 * الرابطُ يحمل رقمَ النشاط الذي فُتحت عليه الصفحة، وما خالفه 409 (TenantExportGuard للمستندات).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { queryOf } from '../reports/http.js'
import { Abort as PaperAbort } from '../reports/php.js'
import { S } from '../shell/constants.js'
import { appKey } from '../t4/env.js'
import { decryptLaravelCookie } from '../t4/laravel_cookie.js'
import { Abort, routeUrl, type Ctx, type Handler } from './http.js'
import { C } from './constants.js'

const paper = (controller: () => Promise<any>, method: string, args: (http: HttpContext) => any[]): Handler => async (c: Ctx) => {
  const device = decryptLaravelCookie(C.DEVICE_COOKIE, c.cookies[C.DEVICE_COOKIE], appKey)
  const { perform } = await import('../pdf/http.js') // المحرّكُ والأصنافُ المولَّدة تُحمّل مع أوّل ورقة، لا مع الصندوق
  try {
    await perform(c.http, { user: c.user, session: c.session, query: queryOf(c.http), cookies: device === null ? {} : { [C.DEVICE_COOKIE]: device }, c: { bid: c.bid, locale: c.locale } }, controller, method, args)
  } catch (e) {
    throw e instanceof PaperAbort ? new Abort(e.status, e.message) : e
  }
  return { sent: true }
}
const number = (http: HttpContext) => [http.params.number]
export const receipt = paper(async () => (await import('../pdf/generated/classes/PdfController.js')).PdfController, 'orderThermal', number)
export const receiptPaper = paper(async () => (await import('../pdf/generated/classes/PosController.js')).PosController, 'receiptPaper', number)
export const jobPaper = paper(async () => (await import('../pdf/generated/classes/PrintJobController.js')).PrintJobController, 'pdf', (http) => [Number(http.params.id)])

/** سببُ الرفض أو null. الغائبُ يمرّ في المستندات */
export function staleReason(http: HttpContext, bid: number): string | null {
  const v = queryOf(http).expected_business_id
  if (v === undefined || v === null) return null
  if (typeof v !== 'string' || !/^\d+$/.test(v) || Number(v) <= 0) return 'invalid'
  return bid <= 0 || v !== String(bid) ? 'stale' : null
}
export const stalePage = (locale: string, reason: string): string => (S.STALE_EXPORT as Record<string, string>)[locale].replace('@reason@', reason).replace(/<a href="[^"]*"/, `<a href="${routeUrl('pos.index')}"`)
