import { laravelErrorPage } from '../t12/error_page.js'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * صفحة الخطأ كما يعرضها Laravel (errors::minimal + errors::{401,402,403,404,419,429,500,503}) لعميل HTML/Inertia.
 * القالب مأخوذ حرفيًّا من مخرجات Laravel (auto/error-pages.php) وعليه علامات \u0001TITLE|CODE|MSG\u0001؛ لا ترجمة عربيّة لهذه العناوين في Laravel فالصفحة واحدة للغتين.
 * الرسالة تتبدّل في 403 وحده (`__($exception->getMessage() ?: 'Forbidden')`)، وتُهرَّب كما يفعل Blade (e()).
 */
const TITLES: Record<number, string> = { 401: 'Unauthorized', 402: 'Payment Required', 403: 'Forbidden', 404: 'Not Found', 419: 'Page Expired', 429: 'Too Many Requests', 500: 'Server Error', 503: 'Service Unavailable' }

export const hasErrorPage = (status: number) => status in TITLES

export function errorPageHtml(status: number, message?: string | null): string {
  // قالبٌ واحد: ما نقله ط12 حرفًا بحرف من Laravel؛ الرسالة تتبدّل في 403 وحده
  return laravelErrorPage(status, status === 403 && message ? message : null)
}

export const jsonClient = (ctx: HttpContext) => {
  const accept = (ctx.request.header('accept') ?? '').split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const any = accept === '' || accept === '*/*' || accept === '*'
  return /[\/+]json$/.test(accept) || (ajax && !ctx.request.header('x-pjax') && any)
}

/** يستبدل ردّ الخطأ النصّيّ المجرّد (من الحرّاس والمتحكّمات) بصفحة Laravel؛ عملاء JSON وما ليس نصًّا مجرّدًا يبقيان كما هما */
export function applyErrorPage(ctx: HttpContext): void {
  const status = ctx.response.getStatus()
  if (!hasErrorPage(status) || jsonClient(ctx)) return
  const body = ctx.response.getBody()
  if (body !== undefined && body !== null && typeof body !== 'string') return
  if (typeof body === 'string' && /^\s*</.test(body)) return // صفحة HTML قائمة (Inertia أو غيرها)
  const type = String(ctx.response.getHeader('content-type') ?? '')
  if (type && !/^text\/plain/i.test(type)) return
  ctx.response.removeHeader('location')
  ctx.response.status(status).type('text/html; charset=utf-8').send(errorPageHtml(status, typeof body === 'string' ? body : null))
}
