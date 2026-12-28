/**
 * C13 — ‎`_method`‎ في جسم POST (Laravel: ‎Request::enableHttpMethodParameterOverride‎). نموذجٌ يرفع ملفًّا لا يُرسل PUT لأنّ PHP لا تقرؤه، فيُرسل POST ومعه ‎_method=put‎:
 * تعديلُ المنتج، والملفُّ الشخصيّ، وأتمتةٌ برفع ملفّ. كشفه المالك في المرحلة 2 (28 ديسمبر 2026): كلُّ حفظٍ لمنتجٍ كان 405.
 * المسارُ يُختار قبل قراءة الجسم، فيُختار هنا على ظنّ أنّه تعديل حين لا يقبل العنوانُ POST ويقبل PUT أو PATCH أو DELETE؛ ثمّ يُصدَّق من الجسم بعد قراءته، وإلّا رُدّ 405 كما كان.
 * وجسمُ multipart في مسارات الأقسام يقرؤه LaravelRequest لا محلّلُ الإطار: يُقرأ هنا مرّةً ويُسلَّم إليه (takenBody).
 * ما يقبل PUT وDELETE معًا يُظنّ PUT: لا نموذجَ في النظام يحذف بهذا الطريق.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { accepts, answerNoRoute } from './no_route.js'
import { keepBody } from './taken_body.js'
import { boundaryOf, parseMultipart } from './validation/multipart.js'
const guessed = new WeakMap<HttpContext, string>()
export function guess(ctx: HttpContext): void {
  const raw = ctx.request.request
  if (raw.method !== 'POST') return
  const path = (raw.url ?? '/').split('?')[0], host = ctx.request.hostname()
  if (accepts(path, 'POST', host)) return
  const verb = ['PUT', 'PATCH', 'DELETE'].find((v) => accepts(path, v, host))
  if (verb) { raw.method = verb; guessed.set(ctx, verb) }
}
async function inBody(ctx: HttpContext): Promise<unknown> {
  const req = ctx.request.request, type = ctx.request.header('content-type') ?? ''
  if (!/^multipart\/form-data/i.test(type) || req.readableEnded || req.readableDidRead) return ctx.request.input('_method')
  const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
  const body = Buffer.concat(chunks), b = boundaryOf(type); keepBody(ctx, body)
  return b ? parseMultipart(body, b, { maxFile: 0, maxFiles: 0 }).fields.get('_method') : undefined
}
/** true = صدق الظنّ أو لم يكن؛ false = كُتب الردّ */
export async function confirm(ctx: HttpContext): Promise<boolean> {
  const verb = guessed.get(ctx); if (!verb) return true
  const said = ctx.request.header('x-http-method-override') ?? (await inBody(ctx))
  if (typeof said === 'string' && said.toUpperCase() === verb) return true
  ctx.request.request.method = 'POST'; answerNoRoute(ctx); if (!ctx.response.getHeader('cache-control')) ctx.response.header('Cache-Control', 'no-cache, private') // كما في معالج الأخطاء
  return false
}
