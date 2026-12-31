/**
 * C4 — باب مسارات التاجر: سلسلة Laravel نفسها (auth → tenant → business → panel → ability) ثمّ المعالج، والردّ كما يردّه.
 *
 * الجلسةُ يملكها Laravel (T4C): المنعُ الصلب والدخولُ بـ«تذكّرني» يُحوَّلان إلى ‎/session/resume‎ في GET ويُردّان 409 في الكتابة، ولا
 * يُنشئ Node جلسةً ولا يهدمها. يكتب last_activity والوميض و_previous، وما يحفظه المتحكّم في الجلسة (اللغة، الفرع الحاليّ).
 * وجلسةُ الدعم (CheckTenantStatus::support) كاملة: ممنوعةُ الكتابة على متجرٍ محجوب، وكلُّ كتابةٍ يُسجَّل طلبُها وحالةُ ردّه.
 */
import { laravelErrorPage } from '../t12/error_page.js'
import { ziggyFn } from '../core/ziggy_fn.js'
import { DIAGNOSTICS } from '../core/diagnostics.js'
import type { HttpContext } from '@adonisjs/core/http'
import { handle, ValidationException, type LaravelRequest } from '../core/validation/index.js'
import { expectsJson } from '../core/validation/http.js'
import { rawurlencode, parseStr } from './php.js'
import { trans } from '../core/validation/translator.js'
import { translations } from '../t5/lang.js'
import { phpJson } from '../t5/php.js'
import { NotPorted } from '../t3/sale.js'
import { localeFor, passthroughFor } from '../controllers/t4_controller.js'
import { db, laravelBase, ziggy } from '../t4/env.js'
import { tableFor } from '../t4/route_groups.js'
import { resolveLaravelAuth } from '../t4/session.js'
import {
  createSession,
  csrfOk,
  ejectUser,
  refreshCookies,
  seenFlash, touchAndAge,
} from '../t4/session_write.js'
import { blockReason, isHard, maintenance, supportRefusal } from '../t4/tenancy.js'
import { logActivity, stampLive } from './activity.js'
import { sealHeaders } from './headers.js'
import { BIO } from '../bio/launch.js'
import { featureMap, flagsOf, loadShop, type Shop } from './business.js'
import { C } from './constants.js'
import { checkPassword } from './password.js'
import * as P from './permissions.js'
import { amendSession } from './session.js'
import { openIssued } from './issued_password.js'

export type Ctx = {
  http: HttpContext
  user: P.User
  shop: Shop
  bid: number
  session: Record<string, any>
  sid: string
  locale: string
  /** ‎__()‎ بلغة الطلب */
  t: (text: string, replace?: Record<string, unknown>) => string
  /** جلسةُ دعم: مدير المنصّة داخلًا باسم المستخدم */
  impersonator: { id: number; name: string } | null
  /** كُتب في هذا الطلب ما يراه المتجر (LiveStamp) */
  wrote: boolean
}
type Toast = { msg: string; type: string; [more: string]: unknown }
/** ما يردّه المعالج. الوميضُ يُكتب مع الردّ */
export type Reply =
  | { page: string; props: Record<string, any> }
  | {
      back: true
      toast?: Toast
      flash?: Record<string, unknown>
      errors?: Record<string, string | string[]>
      input?: false
    }
  | { to: string; toast?: Toast; flash?: Record<string, unknown> }
  | { json: unknown; status?: number }

/** ‎abort($status, $message)‎ */
export class Abort extends Error {
  constructor(
    readonly status: number,
    message = ''
  ) {
    super(message)
  }
}
export const modelNotFound = (model: string, id: unknown) =>
  new Abort(404, `No query results for model [App\\Models\\${model}] ${id}`)
export const back = (toast?: Toast, flash?: Record<string, unknown>): Reply => ({
  back: true,
  toast,
  flash,
})

export const routeUrl = (name: string, params: Record<string, unknown> = {}): string => {
  const uri = String(ziggy.routes[name].uri).replace(/\{(\w+)\??\}/g, (_, k) =>
    rawurlencode(String(params[k]))
  )
  return laravelBase + '/' + uri.replace(/^\/+/, '')
}
/** المستخدم كما تقرؤه دوالُّ الصلاحيات: المعرّفاتُ أعدادٌ ومعه رايتا متجره */
export const userOf = (row: Record<string, any>, shop: Shop | null): P.User => ({
  ...(row as P.User),
  id: Number(row.id),
  business_id: row.business_id === null ? null : Number(row.business_id),
  flags: flagsOf(shop),
})

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
/** صفحةُ الخطأ كما يرسمها إطار Laravel؛ وعميلُ JSON يأخذ الرسالة */
export function sendError(
  ctx: HttpContext,
  locale: string,
  status: 401 | 403 | 404 | 419,
  message: string
) {
  if (expectsJson((n) => ctx.request.header(n))) return sendJson(ctx, status, { message })
  const page = (C.ERROR_PAGES as Record<string, Record<string, string>>)[locale][status] as string | undefined
  const text = escapeHtml(trans(locale, message || 'Forbidden'))
  return ctx.response
    .status(status)
    .header('content-type', 'text/html; charset=utf-8')
    .send(page === undefined ? laravelErrorPage(status) : page.replace('@@', () => text)) // ما لا قالبَ له في الثوابت (401)
}
function sendJson(ctx: HttpContext, status: number, body: unknown) {
  return ctx.response.status(status).header('content-type', 'application/json').send(phpJson(body))
}
/** ‎302‎، ويجعلها وسيطُ Inertia ‎303‎ بعد PUT/PATCH/DELETE كي لا يُعاد الفعل على الصفحة التالية */
export function redirect(ctx: HttpContext, to: string) {
  return ctx.response.status(302).header('location', to).send('')
}

/** Tenancy::supportViewOnly */
async function supportViewOnly(user: P.User, locale: string): Promise<string | null> {
  if (await maintenance()) return trans(locale, 'النظام في وضع الصيانة')
  const reason = await blockReason(user)
  const text: Record<string, string> = {
    user_suspended: 'الحساب موقوف',
    user_removed: 'الحساب محذوف',
    business_disabled: 'المتجر معطَّل',
    subscription_expired: 'اشتراك المتجر منتهٍ',
    awaiting_payment: 'اشتراك المتجر بانتظار السداد',
  }
  return reason === null ? null : trans(locale, text[reason])
}

/** وضعُ T4B القديم (‎T4_SESSION_OWNER=shared‎، لاختباراته وحدها): Node ينشئ جلسة «تذكّرني» ويُخرج الموقوف بنفسه */
const SHARED = process.env.T4_SESSION_OWNER === 'shared'

export type Handler = (c: Ctx, request: LaravelRequest) => Promise<Reply>
/** يشغّل المعالج خلف السلسلة. ‎`gate: 'hard'`‎ لما هو خلف ‎`auth, tenant:hard`‎ (الملف الشخصيّ)، و‎`'auth'`‎ لما هو خلف auth وحدها */
export async function merchant(
  ctx: HttpContext,
  handler: Handler,
  gate: 'panel' | 'hard' | 'auth' = 'panel'
): Promise<unknown> {
  const entered: { c?: Ctx } = {}
  try {
    return await chain(ctx, handler, gate, entered)
  } finally {
    // آخرُ ما يُكتب، بعد سجلّ جلسة الدعم
    if (entered.c?.wrote && entered.c.bid) await stampLive(db, entered.c.bid)
  }
}
async function chain(
  ctx: HttpContext,
  handler: Handler,
  gate: 'panel' | 'hard' | 'auth',
  entered: { c?: Ctx }
): Promise<unknown> {
  const route = ctx.route!.name!
  const write = !['GET', 'HEAD'].includes(ctx.request.method())
  const wantsJson = expectsJson((n) => ctx.request.header(n))
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (DIAGNOSTICS) ctx.response.header('X-T4-Auth', `${auth.via ?? 'guest'}:${auth.reason}`)
  let { session, sid } = auth
  let row = auth.user
  let trusted = false
  sealHeaders(ctx, () => trusted && row !== null)
  // ValidateCsrfToken في مجموعة web قبل auth، وقبل SetLocale فلغتُه العربيّة
  if (write && !csrfOk(ctx, session)) return sendError(ctx, 'ar', 419, 'CSRF token mismatch.')
  trusted = true
  const resume = () =>
    write || session._resumed
      ? ctx.response.status(409).send('C4: session state mismatch')
      : ctx.response
          .redirect()
          .clearQs()
          .toPath(`${laravelBase}/session/resume?to=${encodeURIComponent(ctx.request.url(true))}`)
  /** المنعُ الصلب: الجلسةُ تنتهي — بيد مالكها */
  const eject = async (why: string) => {
    if (DIAGNOSTICS) ctx.response.header('X-T4-Block', why)
    if (!SHARED) return resume()
    await ejectUser(sid, row!)
    return redirect(ctx, routeUrl('login'))
  }
  if (row && auth.via === 'remember') {
    if (!SHARED) return resume()
    ;({ sid, session } = await createSession(ctx, row))
  } else if (sid) {
    const visit = ctx.request.method() === 'GET' && !ctx.request.ajax() && row
    const url = `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`
    if (
      await touchAndAge(
        sid,
        seenFlash(session),
        visit ? { url, route } : null
      )
    )
      refreshCookies(ctx, auth.cookies)
    else row = null
  }
  if (!row || !sid)
    return wantsJson
      ? sendJson(ctx, 401, { message: 'Unauthenticated.' })
      : redirect(ctx, routeUrl('login'))

  const shop = await loadShop(row.business_id === null ? null : Number(row.business_id))
  const user = userOf({ ...row, business: shop?.business ?? null }, shop)
  const locale = await localeFor(user, session)
  const t: Ctx['t'] = (text, replace) => trans(locale, text, replace)
  const c: Ctx = {
    http: ctx,
    user,
    shop: shop!,
    bid: user.business_id ?? 0,
    session,
    sid,
    locale,
    t,
    impersonator: null,
    wrote: false,
  }
  entered.c = c
  const supporting = Object.hasOwn(session, 'impersonator_id')
  if (supporting) {
    const { rows } = await db.query(
      'select id, name from users where id = $1 and deleted_at is null',
      [session.impersonator_id]
    )
    c.impersonator = rows[0] ? { id: Number(rows[0].id), name: rows[0].name } : null
  }

  const run = async (): Promise<unknown> => {
    if (gate === 'panel') {
      if (!user.business_id) {
        if (user.role !== 'super_admin')
          return sendError(ctx, locale, 403, 'حسابك غير مرتبط بأي متجر.')
        await amendSession(sid, {
          flash: {
            toast: {
              msg: t('لوحة النشاط تخصّ متجرًا بعينه — ادخل إليه من صفحة الشركات.'),
              type: 'info',
            },
          },
        })
        return redirect(ctx, routeUrl('super-admin.dashboard'))
      }
      // لم تُطلق لهذا المتجر: المسارُ غيرُ موجود، لا ممنوع
      if (route.startsWith('admin.bio.') && user.flags.closed.includes(BIO)) return sendError(ctx, locale, 404, 'Not Found')
      const refused = refusal(user, route, t)
      if (refused) return sendError(ctx, locale, 403, refused)
    }
    const opt = {
      locale,
      db,
      base: laravelBase,
      session: { sid, data: session },
      currentPassword: (plain: string) => checkPassword(plain, user.password),
    }
    return handle(ctx, opt, async (request) => {
      try {
        return await send(c, request, await handler(c, request))
      } catch (e) {
        if (e instanceof NotPorted)
          return ctx.response
            .status(501)
            .header('X-T5-Not-Ported', encodeURIComponent(e.message))
            .send('C4: not ported — ' + e.message)
        if (e instanceof Abort) return sendError(ctx, locale, e.status as 403, e.message)
        throw e
      }
    })
  }
  // ‎`tenant:hard`‎: ما يُنهي الجلسة وحده. منتهي الاشتراك والصيانةُ لا يحجزان، وجلسةُ الدعم السليمة لا يُقيَّد طلبُها هنا
  if (gate === 'auth') return run() // من يفحص المتجرَ بنفسه بعد ‎auth‎ (C16: ‎entering‎)
  if (gate === 'hard') {
    const why = supporting ? await supportRefusal(session) : await blockReason(user)
    return why !== null && isHard(why) ? eject(why) : run()
  }

  // CheckTenantStatus
  if (supporting) {
    const why = await supportRefusal(session)
    if (why) return eject(why)
    if (!write) return run()
    const limit = await supportViewOnly(user, locale)
    if (limit === null) await run()
    else {
      const msg = t('للعرض فقط أثناء الدعم — :reason. لا يُحفظ هنا شيء.', { reason: limit })
      if (wantsJson) sendJson(ctx, 403, { ok: false, blocked: 'support_view_only', message: msg })
      else
        await handle(
          ctx,
          { locale, db, base: laravelBase, session: { sid, data: session } },
          (request) => send(c, request, back({ msg, type: 'warning' }))
        )
    }
    const status = ctx.response.getStatus() === 303 ? 302 : ctx.response.getStatus() // الحالةُ قبل وسيط Inertia
    await logActivity(
      db,
      c,
      'support',
      `طلب عبر الدعم: ${ctx.request.method()} ${route} ${ctx.request.url()} → ${status}${limit !== null ? ' (مرفوض: للعرض فقط)' : ''}`
    )
    return
  }
  if (user.role !== 'super_admin' && (await maintenance())) {
    const message = t('النظام في وضع الصيانة مؤقّتًا. سنعود بعد قليل.')
    if (wantsJson) return sendJson(ctx, 503, { ok: false, blocked: 'maintenance', message })
    ctx.response.status(503)
    return render(c, 'Auth/Maintenance', { message })
  }
  const reason = await blockReason(user)
  if (reason === null) return run()
  if (isHard(reason)) return eject(reason)
  if (DIAGNOSTICS) ctx.response.header('X-T4-Block', reason)
  const message = t((C.TENANCY_MESSAGES as Record<string, string>)[reason])
  return wantsJson
    ? sendJson(ctx, 403, { ok: false, blocked: reason, message })
    : redirect(ctx, routeUrl('subscription.expired'))
}

/** EntersPanel ثمّ CheckAbility: رسالةُ الرفض أو null. و`plan` لا يمسّ مسارًا في هذا القسم (CheckPlanFeature::ROUTES) */
export function refusal(user: P.User, route: string, t: Ctx['t']): string | null {
  if (!P.entersPanel(user)) return 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'
  if (P.isShell(route)) return null
  if (!P.entersBySections(user)) return 'ليس لديك صلاحية الوصول إلى هذه الصفحة.'
  const section = P.sectionFromRoute(route)
  return P.allows(user, section)
    ? null
    : t('ليس لديك صلاحية للوصول إلى قسم «:section».', { section })
}

async function send(c: Ctx, request: LaravelRequest, reply: Reply): Promise<unknown> {
  if ('page' in reply) return render(c, reply.page, reply.props)
  if ('json' in reply) return sendJson(c.http, reply.status ?? 200, reply.json)
  const flash: Record<string, unknown> = {
    ...reply.flash,
    ...(reply.toast ? { toast: reply.toast } : {}),
  }
  // ‎back()->withErrors()->withInput()‎: الأخطاءُ بجواب التحقّق نفسه ثمّ يُضاف الوميض
  if ('errors' in reply && reply.errors) {
    if (reply.input === false)
      flash.errors = {
        default: {
          format: ':message',
          messages: Object.fromEntries(
            Object.entries(reply.errors).map(([k, v]) => [k, [v].flat()])
          ),
        },
      }
    else await request.invalid(ValidationException.withMessages(reply.errors, c.locale))
    if (Object.keys(flash).length) await amendSession(c.sid, { flash })
    if (reply.input !== false) return
    return redirect(c.http, request.previous())
  }
  if (Object.keys(flash).length) await amendSession(c.sid, { flash })
  return redirect(c.http, 'to' in reply ? reply.to : request.previous())
}

/** Symfony Request::normalizeQueryString: مفاتيحُ مرتّبة وترميزٌ واحد — منه يؤخذ ‎`url`‎ الصفحة */
function normalisedUrl(ctx: HttpContext): string {
  const url = ctx.request.url(true)
  const at = url.indexOf('?')
  const qs = at < 0 ? '' : parseStr(url.slice(at + 1))
  return (at < 0 ? url : url.slice(0, at)) + (qs && '?' + qs)
}
/** صفحة Inertia بالخصائص المشتركة التي نُقلت (الباقي في auto/known-gaps.json) */
async function render(c: Ctx, component: string, props: Record<string, any>) {
  const { http: ctx, user, session, locale } = c
  const supporting = Object.hasOwn(session, 'impersonator_id')
  const group = user.role === 'super_admin' || supporting ? 'all' : 'merchant'
  const base = `${ctx.request.protocol()}://${ctx.request.host()}`
  const url = normalisedUrl(ctx)
  ;(ctx.request as any).url = (qs?: boolean) => (qs ? url : url.split('?')[0])
  const bags = session.errors ?? {}
  const first = (bag: any) =>
    Object.fromEntries(Object.entries(bag?.messages ?? {}).map(([k, v]) => [k, (v as string[])[0]]))
  const errorBag = ctx.request.header('x-inertia-error-bag')
  ;(ctx as any).t4 = {
    passthrough: passthroughFor(ctx, user, component.split('/')[1]?.toLowerCase()), // لاختبار الشريط الجانبيّ وحده (t4)
    auth: {
      ...authProps(user, supporting, locale),
      impersonationLimit: supporting ? await supportViewOnly(user, locale) : null,
      planFeatures: featureMap(c.shop ?? null),
    },
    translations: translations(locale),
    flash: {
      toast: session.toast ?? null,
      status: session.status ?? null,
      password: openIssued(session.issued_password),
      uploaded: session.uploaded ?? null,
      uploaded_meta: session.uploaded_meta ?? null,
      websiteConfirmed: session.website_confirmed ?? null,
      paymentLink: session.paymentLink ?? null,
      whatsappClientLink: session.whatsappClientLink ?? null,
      paymentLinkIssued: Boolean(session.paymentLinkIssued),
    },
    csrf: session._token ?? null,
    errors: bags.default
      ? errorBag
        ? { [errorBag]: first(bags.default) }
        : first(bags.default)
      : Object.fromEntries(Object.entries(bags).map(([k, b]) => [k, first(b)])),
    locale,
    dir: locale === 'en' ? 'ltr' : 'rtl',
  }
  // ‎Inertia::clearHistory()‎ عند الدخول: أوّلُ صفحةٍ بعده تمحو سجلَّ المتصفّح المعمّى، مرّةً
  const inertia = session.inertia ?? {}
  if (inertia.clear_history) {
    const rest = Object.fromEntries(Object.entries(inertia).filter(([k]) => k !== 'clear_history'))
    ctx.inertia.clearHistory()
    await amendSession(c.sid, { put: { inertia: Object.keys(rest).length ? rest : [] } })
  }
  return ctx.inertia.render(component as any, props as any, {
    locale,
    csrfToken: session._token ?? '',
    routeGroup: group,
    ziggyJson: JSON.stringify(tableFor(group, base)),
    ziggyFn,
  })
}
export const avatarUrl = (v: string | null): string =>
  !v ? '' : v.startsWith('http') ? v : `/storage/${v}`
/** ‎auth‎ في HandleInertiaRequests::share */
export function authProps(u: P.User, impersonating: boolean, locale: string) {
  const bySections = P.entersBySections(u)
  const sections = P.SECTIONS.filter((s) => P.allows(u, s))
  const entry = P.panelEntry(u)
  return {
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      roleLabel: P.roleLabel(locale, u.role),
      avatar: avatarUrl(u.avatar),
      branch: u.branch,
      businessId: u.business_id,
      crmOnly: u.role === 'platform_sales',
    },
    entersPanel: P.entersPanel(u),
    isEmployee: u.business_id !== null && u.role !== 'admin',
    panelUrl: entry === null ? null : routeUrl(entry),
    impersonating,
    abilities:
      !bySections && P.inboxCanView(u)
        ? sections.filter((s) => (C.PERMISSIONS.OUTSIDE_PANEL as string[]).includes(s))
        : sections,
    mayActions: [...P.ACTION_KEYS, ...(C.PERMISSIONS.INBOX_ACTIONS as string[])].filter((a) =>
      P.may(u, a)
    ),
  }
}
