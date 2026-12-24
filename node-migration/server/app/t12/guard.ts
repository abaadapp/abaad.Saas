/**
 * T12 — حرّاس مجموعتَي لوحة المنصّة (routes/web.php):
 *   super : ['auth', 'role:super_admin']                       — مدير المنصّة وحده (بلا tenant)
 *   sales : ['auth', 'role:platform_sales', 'tenant']          — مبيعات المنصّة + مدير المنصّة (CheckRole يُمرّره دائمًا) ثمّ CheckTenantStatus
 * الترتيب في Laravel: جلسة/CSRF (مجموعة web) ← auth ← role ← tenant. حارس التاجر (guard في t4_controller) لا يُمدَّد: سلسلته مختلفة (business/panel/ability).
 * ملاحظة موثَّقة (LARAVEL-DIFFERENCES): مجموعة super لا تمرّ بـtenant، فلا يُفحص فيها إيقاف مدير المنصّة ولا الصيانة — كما في Laravel.
 */
import { sealHeaders } from '../settings/headers.js'
import { DIAGNOSTICS } from '../core/diagnostics.js'
import type { HttpContext } from '@adonisjs/core/http'
import { laravelBase, ziggy } from '../t4/env.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { createSession, csrfOk, ejectUser, refreshCookies, seenFlash, touchAndAge } from '../t4/session_write.js'
import { blockReason, isHard, loadBusiness, maintenance, supportRefusal } from '../t4/tenancy.js'
import { localeFor, renderShell, resume } from '../controllers/t4_controller.js'
import { platformShared } from './panel_props.js'
import { tr } from '../t5/lang.js'
import { phpJson } from '../t5/php.js'
import { featureMapNoBusiness } from './shared.js'
import { laravelErrorPage } from './error_page.js'

/** abort($code, $message) كما تعرضه Laravel: صفحة الخطأ الافتراضيّة */
export const abortPage = (ctx: HttpContext, code: number, message?: string, title?: string) => (ctx.response.removeHeader('x-inertia'), ctx.response).status(code).header('Content-Type', 'text/html; charset=utf-8').send(laravelErrorPage(code, message, title))

const OWNER = process.env.T4_SESSION_OWNER === 'shared' ? 'shared' : 'laravel'
const uri = (name: string) => '/' + String((ziggy.routes ?? ziggy)[name].uri).replace(/^\/+/, '')

/** Request::expectsJson: (ajax && !pjax && يقبل أيّ نوع) || wantsJson */
function expectsJson(ctx: HttpContext): boolean {
  const accept = (ctx.request.header('accept') ?? '').trim()
  const first = accept.split(',')[0].split(';')[0].trim().toLowerCase()
  const ajax = ctx.request.header('x-requested-with')?.toLowerCase() === 'xmlhttprequest'
  const pjax = ctx.request.header('x-pjax') === 'true'
  const anyType = accept === '' || first === '*/*' || first === '*'
  const wantsJson = /\/(?:[^,;]*\+)?json/i.test(first)
  return (ajax && !pjax && anyType) || wantsJson
}
export type Kind = 'super' | 'sales'
export const FORBIDDEN = 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'

export async function platformGuard(ctx: HttpContext, routeName: string, kind: Kind, write = false) {
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (DIAGNOSTICS) ctx.response.header('X-T4-Auth', `${auth.via ?? 'guest'}:${auth.reason}`)
  let { user, session, sid } = auth
  // C13: ترويساتُ وسيط SecurityHeaders ومنعُ التخزين على كلّ ردٍّ من هذا الباب — دالّةُ C4 نفسُها؛ و419 والزائرُ قبل الوسيط فلا يحملانها
  let trusted = false
  sealHeaders(ctx, () => trusted && user !== null)

  // ValidateCsrfToken في مجموعة web يسبق auth: الكتابة بلا رمز صحيح 419 حتى للضيف
  if (write && !csrfOk(ctx, session)) return { stop: ctx.response.status(419).send('Page Expired') }
  trusted = true

  if (user && auth.via === 'remember') {
    if (OWNER === 'laravel') return { stop: resume(ctx, session) }
    const created = await createSession(ctx, user)
    sid = created.sid
    session = created.session
  } else if (sid) {
    const full = ctx.request.method() === 'GET' && !ctx.request.ajax() && user
    const previous = full ? { url: `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`, route: routeName } : null
    const live = await touchAndAge(sid, seenFlash(session), previous)
    if (!live) user = null
    else refreshCookies(ctx, auth.cookies)
  }
  // الوسيط auth: من يتوقّع JSON يأخذ 401 لا تحويلًا
  if (!user && expectsJson(ctx)) return { stop: ctx.response.status(401).header('Content-Type', 'application/json').send(phpJson({ message: 'Unauthenticated.' })), guest: true }
  if (!user) return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('login')), guest: true }

  // CheckRole: super_admin يمرّ دائمًا؛ وإلّا الدور المذكور فقط
  const roles = kind === 'sales' ? ['platform_sales'] : ['super_admin']
  if (user.role !== 'super_admin' && !roles.includes(user.role)) {
    // أبواب CRM وحدها: طلب Inertia يُفتح من الخادم فتحًا كاملًا (409 + X-Inertia-Location) بدل نافذة 403 فوق الصفحة القديمة
    if (kind === 'sales' && ctx.request.header('x-inertia')) {
      ctx.response.header('X-Inertia-Location', ctx.request.method() === 'GET' ? ctx.request.completeUrl(true) : (ctx.request.header('referer') ?? laravelBase + '/'))
      return { stop: ctx.response.status(409).header('Content-Type', 'text/html; charset=utf-8').send('') }
    }
    // abort(403) لمن يتوقّع JSON: HttpException يُعرض JSON {message}
    if (expectsJson(ctx)) return { stop: ctx.response.status(403).header('Content-Type', 'application/json').send(phpJson({ message: tr(await localeFor(user, session), FORBIDDEN) })) }
    return { stop: abortPage(ctx, 403, tr(await localeFor(user, session), FORBIDDEN), 'Forbidden') }
  }

  // مجموعة super-admin صار فيها وسيط tenant أيضًا (PR #470)؛ ومجموعة CRM فيها منذ الأصل
  {
    user.business = await loadBusiness(user)
    // CheckTenantStatus
    if (Object.hasOwn(session, 'impersonator_id')) {
      const why = await supportRefusal(session)
      if (why) {
        if (DIAGNOSTICS) ctx.response.header('X-T4-Block', why)
        if (OWNER === 'laravel') return { stop: resume(ctx, session) }
        await ejectUser(sid, user)
        return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri('login')) }
      }
      if (ctx.request.method() !== 'GET') return { stop: ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent('support session writes (CheckTenantStatus::support)')).send('T12: not ported') }
    } else {
      if (user.role !== 'super_admin' && (await maintenance())) {
        // CheckTenantStatus: الصيانة تسبق كلّ فحص ولا تُنهي الجلسة؛ 503 JSON لمن يتوقّع JSON وإلّا صفحة Auth/Maintenance
        const message = tr(await localeFor(user, session), 'النظام في وضع الصيانة مؤقّتًا. سنعود بعد قليل.')
        if (expectsJson(ctx)) return { stop: ctx.response.status(503).header('Content-Type', 'application/json').send(phpJson({ ok: false, blocked: 'maintenance', message })) }
        ctx.response.status(503)
        return { stop: await renderShell(ctx, user, session, 'Auth/Maintenance', { message, ...(await platformShared(ctx, user, await localeFor(user, session))) }, null, featureMapNoBusiness()) }
      }
      const reason = await blockReason(user)
      if (reason) {
        if (DIAGNOSTICS) ctx.response.header('X-T4-Block', reason)
        if (isHard(reason) && OWNER === 'laravel') return { stop: resume(ctx, session) }
        if (isHard(reason)) await ejectUser(sid, user)
        return { stop: ctx.response.redirect().clearQs().toPath(laravelBase + uri(isHard(reason) ? 'login' : 'subscription.expired')) }
      }
    }
  }
  return { user, session, sid }
}
