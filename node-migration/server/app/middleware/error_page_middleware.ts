import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { applyErrorPage } from '../core/error_page.js'

/** ردود الخطأ النصّيّة من الحرّاس والمتحكّمات ⇒ صفحة Laravel الكاملة (ديون auto-get: error-page-format) */
export default class ErrorPageMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    await next()
    applyErrorPage(ctx)
  }
}
