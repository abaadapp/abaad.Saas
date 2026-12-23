import { readFileSync } from 'node:fs'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * صفحة الخطأ كما يعرضها Laravel (errors::minimal + errors::{401,402,403,404,419,429,500,503}) لعميل HTML/Inertia.
 * القالب مأخوذ حرفيًّا من مخرجات Laravel (auto/error-pages.php) وعليه علامات \u0001TITLE|CODE|MSG\u0001؛ لا ترجمة عربيّة لهذه العناوين في Laravel فالصفحة واحدة للغتين.
 * الرسالة تتبدّل في 403 وحده (`__($exception->getMessage() ?: 'Forbidden')`)، وتُهرَّب كما يفعل Blade (e()).
 */
const TITLES: Record<number, string> = { 401: 'Unauthorized', 402: 'Payment Required', 403: 'Forbidden', 404: 'Not Found', 419: 'Page Expired', 429: 'Too Many Requests', 500: 'Server Error', 503: 'Service Unavailable' }
const TEMPLATE = readFileSync(new URL('./error_minimal.html', import.meta.url), 'utf8')
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;')

export const hasErrorPage = (status: number) => status in TITLES

export function errorPageHtml(status: number, message?: string | null): string {
  const title = TITLES[status]
  const msg = status === 403 && message ? message : title
  return TEMPLATE.replace('\u0001TITLE\u0001', esc(title)).replace('\u0001CODE\u0001', String(status)).replace('\u0001MSG\u0001', esc(msg))
}

const jsonClient = (ctx: HttpContext) => {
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
