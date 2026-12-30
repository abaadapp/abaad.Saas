import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'
import { applyErrorPage, errorPageHtml, hasErrorPage, jsonClient } from '../core/error_page.js'
import { answerNoRoute } from '../core/no_route.js'
import { securityHeaders } from '../settings/headers.js'

export default class HttpExceptionHandler extends ExceptionHandler {
  /**
   * In debug mode, the exception handler will display verbose errors
   * with pretty printed stack traces.
   */
  protected debug = !app.inProduction

  /**
   * The method is used for handling errors and returning
   * response to the client
   */
  async handle(error: unknown, ctx: HttpContext) {
    // استثناءات HTTP (مسار غير موجود 404 …) تُعرض بصفحة Laravel بدل صفحة التصحيح؛ ولا نكشف نصّ الاستثناء إلا في 403 (رسالة abort)
    const status = (error as any)?.status
    // مسارٌ لا يطابق شيئًا لا يبلغ بابًا يكتبها: ترويساتُ الأمان على كلّ ردّ (ج٤-٩)، و‎Cache-Control‎ كما تكتبها Symfony
    if (!ctx.response.getHeader('cache-control')) ctx.response.header('Cache-Control', 'no-cache, private')
    if (!ctx.response.getHeader('x-content-type-options')) for (const [name, value] of Object.entries(securityHeaders(ctx.request.secure(), ''))) ctx.response.header(name, value)
    if ((error as any)?.code === 'E_ROUTE_NOT_FOUND' && answerNoRoute(ctx)) return
    if (typeof status === 'number' && hasErrorPage(status) && status !== 500) {
      ctx.response.status(status).removeHeader('content-type')
      ctx.response.send(status === 403 ? String((error as any)?.message ?? '') : '')
      applyErrorPage(ctx)
      if (ctx.response.getHeader('content-type')) return
    }
    // عطلٌ لم يتوقّعه أحد: صفحةُ «Server Error» أو سطرُها كما عند Laravel، والتفصيلُ في السجلّ وحده
    if (app.inProduction && (status === undefined || status === 500) && typeof (error as any)?.handle !== 'function' && (error as any)?.code !== 'E_VALIDATION_ERROR') {
      ctx.response.removeHeader('location')
      ctx.response.status(500)
      return jsonClient(ctx) ? ctx.response.json({ message: 'Server Error' }) : ctx.response.type('text/html; charset=utf-8').send(errorPageHtml(500))
    }
    const r = await super.handle(error, ctx)
    applyErrorPage(ctx)
    return r
  }

  /**
   * The method is used to report error to the logging service or
   * the a third party error monitoring service.
   *
   * @note You should not attempt to send a response from this method.
   */
  async report(error: unknown, ctx: HttpContext) {
    return super.report(error, ctx)
  }
}
