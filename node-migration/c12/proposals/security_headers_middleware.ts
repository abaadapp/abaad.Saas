/**
 * ترويساتُ الأمان على كلّ ردٍّ من مسارٍ مسجَّل (قرارُ المالك 2026-12-24، ج٤-٩) من موضعٍ واحد: ما كتبه بابُ القسم (`sealHeaders`) يبقى كما هو، وما نسيه بابٌ يُكتب له هنا.
 * وصفحةٌ سمّت من يؤطّرها (‎frame-ancestors‎) لا يُكتب لها X-Frame-Options. تُكتب لحظةَ الإرسال، فتشمل الملفّات والبثّ والتحويل.
 */
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { securityHeaders } from '../settings/headers.js'

export default class SecurityHeadersMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    const raw = ctx.response.response, send = raw.writeHead.bind(raw) as (...a: any[]) => any
    raw.writeHead = ((...a: any[]) => {
      for (const [name, value] of Object.entries(securityHeaders(ctx.request.secure(), String(raw.getHeader('content-security-policy') ?? '')))) if (!raw.hasHeader(name)) raw.setHeader(name, value)
      return send(...a)
    }) as typeof raw.writeHead
    return next()
  }
}
