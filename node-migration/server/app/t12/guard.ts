/**
 * T12 — حرّاس مجموعتَي لوحة المنصّة (routes/web.php):
 *   super : ['auth', 'role:super_admin']                       — مدير المنصّة وحده (بلا tenant)
 *   sales : ['auth', 'role:platform_sales', 'tenant']          — مبيعات المنصّة + مدير المنصّة (CheckRole يُمرّره دائمًا) ثمّ CheckTenantStatus
 * الترتيب في Laravel: جلسة/CSRF (مجموعة web) ← auth ← role ← tenant. حارس التاجر (guard في t4_controller) لا يُمدَّد: سلسلته مختلفة (business/panel/ability).
 * ملاحظة موثَّقة (LARAVEL-DIFFERENCES): مجموعة super لا تمرّ بـtenant، فلا يُفحص فيها إيقاف مدير المنصّة ولا الصيانة — كما في Laravel.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { laravelBase, ziggy } from '../t4/env.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { createSession, csrfOk, ejectUser, refreshCookies, touchAndAge } from '../t4/session_write.js'
import { blockReason, isHard, loadBusiness, maintenance } from '../t4/tenancy.js'
import { resume } from '../controllers/t4_controller.js'

const OWNER = process.env.T4_SESSION_OWNER === 'shared' ? 'shared' : 'laravel'
const uri = (name: string) => '/' + String((ziggy.routes ?? ziggy)[name].uri).replace(/^\/+/, '')

export type Kind = 'super' | 'sales'
export const FORBIDDEN = 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'

export async function platformGuard(ctx: HttpContext, routeName: string, kind: Kind, write = false) {
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  ctx.response.header('X-T4-Auth', `${auth.via ?? 'guest'}:${auth.reason}`)
  let { user, session, sid } = auth

  // ValidateCsrfToken في مجموعة web يسبق auth: الكتابة بلا رمز صحيح 419 حتى للضيف
  if (write && !csrfOk(ctx, session)) return { stop: ctx.response.status(419).send('Page Expired') }

  if (user && auth.via === 'remember') {
    if (OWNER === 'laravel') return { stop: resume(ctx, session) }
    const created = await createSession(ctx, user)
    sid = created.sid
    session = created.session
  } else if (sid) {
    const f = session._flash ?? {}
    const full = ctx.request.method() === 'GET' && !ctx.request.ajax() && user
    const previous = full ? { url: `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`, route: routeName } : null
    const live = await touchAndAge(sid, (f.old ?? []).length > 0 || (f.new ?? []).length > 0, previous)
    if (!live) user = null
    else refreshCookies(ctx, auth.cookies)
  }
  if (!user) return { stop: ctx.response.redirect().toPath(laravelBase + uri('login')) }

  // CheckRole: super_admin يمرّ دائمًا؛ وإلّا الدور المذكور فقط
  const roles = kind === 'sales' ? ['platform_sales'] : ['super_admin']
  if (user.role !== 'super_admin' && !roles.includes(user.role)) {
    // أبواب CRM وحدها: طلب Inertia يُفتح من الخادم فتحًا كاملًا (409 + X-Inertia-Location) بدل نافذة 403 فوق الصفحة القديمة
    if (kind === 'sales' && ctx.request.header('x-inertia')) {
      ctx.response.header('X-Inertia-Location', ctx.request.method() === 'GET' ? ctx.request.completeUrl(true) : (ctx.request.header('referer') ?? laravelBase + '/'))
      return { stop: ctx.response.status(409).send('') }
    }
    return { stop: ctx.response.abort(FORBIDDEN, 403) }
  }

  if (kind === 'sales') {
    user.business = await loadBusiness(user)
    // CheckTenantStatus
    if (Object.hasOwn(session, 'impersonator_id')) {
      if (ctx.request.method() !== 'GET') return { stop: ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent('support session writes (CheckTenantStatus::support)')).send('T12: not ported') }
    } else {
      if (user.role !== 'super_admin' && (await maintenance())) return { stop: ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent('maintenance page')).send('T12: not ported') }
      const reason = await blockReason(user)
      if (reason) {
        ctx.response.header('X-T4-Block', reason)
        if (isHard(reason) && OWNER === 'laravel') return { stop: resume(ctx, session) }
        if (isHard(reason)) await ejectUser(sid, user)
        return { stop: ctx.response.redirect().toPath(laravelBase + uri(isHard(reason) ? 'login' : 'subscription.expired')) }
      }
    }
  }
  return { user, session, sid }
}
