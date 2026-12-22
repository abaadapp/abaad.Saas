/**
 * T11 — الجسم الخام لأبواب الإشعارات. Laravel يوقّع على `getContent()` (البايتات كما وصلت) قبل أيّ تحليل؛
 * ومحلّل الجسم في AdonisJS يردّ 400 على JSON معطوب قبل أن يصل المتحكّم (وLaravel يردّ 403 أو 200 حسب التوقيع).
 * لذا يُقرأ الجسم هنا ويُخفى نوعه عن محلّل الجسم (وسيط خادم يسبق وسيط المسار). لا يمسّ غير POST /webhooks/*.
 */
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export const RAW = Symbol.for('abaad.t11.raw')

export default class T11RawBodyMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const req = ctx.request.request
    if (req.method === 'POST' && (req.url ?? '').startsWith('/webhooks/')) {
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      ;(ctx as any)[RAW] = { body: Buffer.concat(chunks), contentType: String(req.headers['content-type'] ?? '') }
      req.headers['content-type'] = 'application/x-t11-raw'
    }
    return next()
  }
}
