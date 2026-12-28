/**
 * C12 — باب مسارات المنصّة: حارسُ T12 ‏(auth → role → tenant) ثمّ المعالجُ على اتّصالٍ واحد (P)، والردّ كما يردّه Laravel.
 * رفضُ التحقّق من C1 (handle)؛ وNotFound ⇒ 404، وتحويلُ back()/redirect() بوميضه في صفّ الجلسة.
 */
import { createReadStream, statSync } from 'node:fs'
import type { HttpContext } from '@adonisjs/core/http'
import { expectsJson } from '../core/validation/http.js'
import { handle, type LaravelRequest } from '../core/validation/index.js'
import { localeFor, renderShell } from '../controllers/t4_controller.js'
import { NotPorted } from '../t3/sale.js'
import { redirect, sendError } from '../settings/http.js'
import { amendSession } from '../settings/session.js'
import { db, laravelBase } from '../t4/env.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { PhpArray } from '../core/validation/php.js'
import { csrfOk } from '../t4/session_write.js'
import { phpJson } from '../t5/php.js'
import { abortPage, platformGuard, type Kind } from '../t12/guard.js'
import { throttled } from '../website/throttle.js'
import { NotPortedData, platformShared } from '../t12/panel_props.js'
import { featureMapNoBusiness, pinNormalizedUrl, platformCurrency } from '../t12/shared.js'
import { Forbidden, HttpAbort, NotFound, withP, type P } from './support/ctx.js'

export type Toast = { msg: string; type: string }
export type Reply =
  | { page: string; props: Record<string, any>; currency?: false }
  | { back: true; toast?: Toast; errors?: Record<string, string | string[]>; input?: true; flash?: Record<string, unknown> }
  | { to: string; toast?: Toast; flash?: Record<string, unknown> }
  | { json: unknown; status?: number }
  | { file: Buffer; type: string; name: string; inline?: true }
  | { download: string; type: string; name: string; sent: () => void }
  | { html: string; headers?: Record<string, string> }
  | { notPorted: string }
export type Req = LaravelRequest
export type Handler = (x: P, r: Req, ctx: HttpContext, session: Record<string, any>, sid: string) => Promise<Reply>
export const back = (msg?: string, type = 'success', errors?: Record<string, string | string[]>): Reply => ({ back: true, ...(msg === undefined ? {} : { toast: { msg, type } }), ...(errors ? { errors } : {}) })

/** اسمُ النموذج كما تكتبه رسالةُ findOrFail */
const MODEL: Record<string, string> = {
  businesses: 'Business', plans: 'Plan', invoices: 'Invoice', subscriptions: 'Subscription', subscription_addons: 'SubscriptionAddon', addon_orders: 'AddonOrder', business_addons: 'BusinessAddon',
  platform_documents: 'PlatformDocument', platform_document_templates: 'PlatformDocumentTemplate', signup_requests: 'SignupRequest', crm_leads: 'CrmLead', business_purges: 'PurgeRun', signup_request_documents: 'SignupRequestDocument', platform_attachments: 'PlatformAttachment', users: 'User', sectors: 'Sector',
}
/** C12-3 — فرقٌ مقصودٌ عن Laravel: كلمةُ مرور المالك لا تُكتب في الجلسة. Laravel يحفظها نصًّا في `_old_input` عند رفض النموذج (dontFlash لا يعرف `login_password`) */
const SECRETS = ['login_password']
function withoutSecrets(request: Req): void {
  const plain = request.oldInput.bind(request)
  request.oldInput = () => { const kept = new PhpArray(); for (const [k, v] of plain().entries()) if (!SECRETS.includes(String(k))) kept.set(k, v); return kept }
}
/** رسالةُ ModelNotFoundException */
export const missing = (e: NotFound): string => { const id = e.id ?? ''; return `No query results for model [App\\Models\\${MODEL[e.message] ?? e.message}]${id === '' ? '.' : ' ' + id}` }
/** حدُّ الطلبات المعلَنُ للمسار في المانيفست (`throttle:N,M`) يسبق حارسَ الدور كما في Laravel: يُعدّ المرفوضُ صلاحيّةً، ولا يُعدّ ضيفٌ ولا رمزٌ خاطئ. وما لا حدَّ له يمضي */
export const platform = (ctx: HttpContext, handler: Handler, kind: Kind = 'super'): Promise<unknown> => throttled(ctx, () => entered(ctx, handler, kind))
async function entered(ctx: HttpContext, handler: Handler, kind: Kind): Promise<unknown> {
  const write = !['GET', 'HEAD'].includes(ctx.request.method()), wantsJson = expectsJson((n) => ctx.request.header(n))
  if (write) { const a = await resolveLaravelAuth(ctx.request.header('cookie')); if (!csrfOk(ctx, a.session)) return ctx.response.header('Cache-Control', 'no-cache, private'), sendError(ctx, 'ar', 419, 'CSRF token mismatch.') }
  const g = await platformGuard(ctx, ctx.route!.name!, kind)
  if ('stop' in g) return g.stop
  const { user, session } = g as any, sid = (g as any).sid as string, locale = await localeFor(user, session)
  const actor = { ...user, id: Number(user.id), business_id: user.business_id === null ? null : Number(user.business_id) }
  if (!write && !pinNormalizedUrl(ctx)) return notPorted(ctx, 'unbalanced brackets in a query key (parse_str)')
  try {
    return await handle(ctx, { locale, db, base: laravelBase, session: { sid, data: session } }, async (request) => {
      withoutSecrets(request)
      const reply = await withP(actor, ctx.request.ip(), locale, null, (x) => handler(x, request, ctx, session, sid))
      return send(ctx, request, reply, { user, session, sid, locale })
    })
  } catch (e) {
    if (e instanceof NotFound) return wantsJson ? sendError(ctx, locale, 404, e.message === '' ? '' : missing(e)) : abortPage(ctx, 404)
    if (e instanceof Forbidden) return wantsJson ? sendError(ctx, locale, 403, e.message) : abortPage(ctx, 403, e.message || undefined, 'Forbidden')
    if (e instanceof HttpAbort) return wantsJson ? ctx.response.status(e.status).header('content-type', 'application/json').send(phpJson({ message: e.message })) : e.status === 404 ? abortPage(ctx, 404) /* صفحةُ 404 في Laravel لا تعرض نصَّ الرفض */ : abortPage(ctx, e.status, e.message, 'Unprocessable Content')
    if (e instanceof NotPorted) return notPorted(ctx, e.message)
    if (e instanceof NotPortedData) return notPorted(ctx, e.message)
    throw e
  }
}
const notPorted = (ctx: HttpContext, why: string) => ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(why)).send('C12: not ported — ' + why)

async function send(ctx: HttpContext, request: Req, reply: Reply, g: { user: any; session: any; sid: string; locale: string }): Promise<unknown> {
  if ('notPorted' in reply) return notPorted(ctx, reply.notPorted)
  if ('json' in reply) return ctx.response.status(reply.status ?? 200).header('content-type', 'application/json').send(phpJson(reply.json))
  if ('html' in reply) for (const [k, v] of Object.entries(reply.headers ?? {})) ctx.response.header(k, v)
  if ('html' in reply) return ctx.response.status(200).header('content-type', 'text/html; charset=utf-8').send(reply.html)
  if ('download' in reply) { // BinaryFileResponse::deleteFileAfterSend: ملفٌّ قد يكبر فيُرسل تدفّقًا ويُمحى متى انتهى الردّ
    if (ctx.request.header('x-inertia')) { reply.sent(); return redirect(ctx, request.previous()) }
    ctx.response.response.once('close', reply.sent)
    return ctx.response.status(200).header('content-type', reply.type).header('content-disposition', disposition('attachment', reply.name)).header('content-length', String(statSync(reply.download).size)).stream(createReadStream(reply.download))
  }
  // طلبُ Inertia لملفٍّ: وسيطُه يرى StreamedResponse بلا محتوى فيعيد إلى الصفحة السابقة (onEmptyResponse)
  if ('file' in reply && ctx.request.header('x-inertia')) return redirect(ctx, request.previous())
  if ('file' in reply) return ctx.response.status(200).header('content-type', reply.type).header('content-disposition', disposition(reply.inline ? 'inline' : 'attachment', reply.name)).header('content-length', String(reply.file.length)).send(reply.file)
  if ('page' in reply) {
    const { clear_history: clear, ...inertia } = g.session.inertia ?? {}
    if (clear) { ctx.inertia.clearHistory(); await amendSession(g.sid, { put: { inertia: Object.keys(inertia).length ? inertia : [] } }) } // مرّةً بعد الدخول، كما يفعل Laravel
    const shared = await platformShared(ctx, g.user, g.locale)
    return renderShell(ctx, g.user, g.session, reply.page, { ...reply.props, ...(reply.currency === false ? {} : { currency: await platformCurrency() }), ...shared }, null, featureMapNoBusiness())
  }
  const flash: Record<string, unknown> = { ...reply.flash, ...(reply.toast ? { toast: reply.toast } : {}) }
  if ('errors' in reply && reply.errors) flash.errors = { ...(g.session.errors ?? {}), default: { format: ':message', messages: Object.fromEntries(Object.entries(reply.errors).map(([k, v]) => [k, [v].flat()])) } }
  if ('input' in reply && reply.input) flash._old_input = request.oldInput()
  if (Object.keys(flash).length) await amendSession(g.sid, { flash })
  return redirect(ctx, 'to' in reply ? reply.to : request.previous())
}
/** HeaderUtils::makeDisposition مع الاسم البديل ASCII كما يبنيه Laravel */
export function disposition(kind: 'inline' | 'attachment', name: string): string {
  const quote = (s: string) => (/^[a-z0-9!#$%&'*.^_`|~+-]+$/i.test(s) ? s : '"' + s.replace(/(["\\])/g, '\\$1') + '"')
  const fallback = name.replace(/%/g, '').replace(/[^\x20-\x7e]/g, '')
  return `${kind}; filename=${quote(fallback)}` + (fallback !== name ? `; filename*=utf-8''${encodeURIComponent(name).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())}` : '')
}
