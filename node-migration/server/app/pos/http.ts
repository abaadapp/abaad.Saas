/**
 * C5 — باب مسارات الصندوق `/pos/*`: auth → throttle → export.tenant → tenant → business → ability → plan → pos.branch → المعالج.
 *
 * نظيرُ `settings/http.ts` (C4) لمجموعةٍ وسائطُها غيرُ وسائط اللوحة: لا `panel`، والباقةُ تُسأل في كلّ مسار، والفرعُ من جهاز
 * الصندوق (كعكة pos_device). حين يملك الجلسةَ Laravel (T4_SESSION_OWNER=laravel): ما يهدمها يُحوَّل إلى ‎/session/resume‎ في GET ويُردّ 409 في الكتابة.
 */
import { ziggyFn } from '../core/ziggy_fn.js'
import type { HttpContext } from '@adonisjs/core/http'
import { createHash } from 'node:crypto'
import { flashInvalid, handle, trans, ValidationException, type LaravelRequest } from '../core/validation/index.js'
import { expectsJson } from '../core/validation/http.js'
import { ClosedPeriod } from '../console/support/ledger.js'
import { localeFor } from '../controllers/t4_controller.js'
import { logActivity, stampLive } from '../settings/activity.js'
import { featureAllowed, featureMap, featureRefusal, loadShop, type Shop } from '../settings/business.js'
import { C as SC } from '../settings/constants.js'
import { Abort, authProps, redirect, routeUrl, sendError, userOf } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { exists } from './support/conn.js'
import { normaliseQuery } from './support/query.js'
import { amendSession } from '../settings/session.js'
import { NotPorted } from '../t3/sale.js'
import { db, laravelBase } from '../t4/env.js'
import { tableFor } from '../t4/route_groups.js'
import type { Web } from '../shell/web.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { createSession, csrfOk, ENDS_HERE, endAtDoor, refreshCookies, seenFlash, touchAndAge } from '../t4/session_write.js'
import { blockReason, isHard, maintenance, supportRefusal } from '../t4/tenancy.js'
import { translations } from '../t5/lang.js'
import { C } from './constants.js'
import { stalePage, staleReason } from './paper.js'
import { json, type JsonFlags } from './support/json.js'
import { availableIn, take } from '../shell/rate_limiter.js'
import { currentDevice, supportBranchId, touch, worksAt, type Device } from './support/terminal.js'
import { openIssued } from '../settings/issued_password.js'

export type Toast = { msg: string; type: string; [more: string]: unknown }
export type Ctx = {
  http: HttpContext
  user: P.User
  shop: Shop
  bid: number
  session: Record<string, any>
  sid: string
  locale: 'ar' | 'en'
  t: (text: string, replace?: Record<string, unknown>) => string
  impersonator: { id: number; name: string } | null
  /** كُتب في جدولٍ لا يسكت عنه LiveStamp */
  wrote: boolean
  cookies: Record<string, string>
  /** صندوقُ هذا المتصفّح (PosTerminal::current) */
  device: Device | null
  /** Demo::currentBranchId — فرعُ الصندوق، ثمّ المختارُ في الجلسة؛ أو null */
  branchId: number | null
  /** Demo::activeBranchId */
  activeBranchId: number | null
  /** كتاباتٌ في صفّ الجلسة تُجرى قبل الردّ وبعد أن يُعيد الطلبُ اتّصالَه (تفتح اتّصالَها بنفسها) */
  later: (() => Promise<void>)[]
  /** الجلسةُ بيد من يهدمها (lock.ts): هي تُحفظ وتكتب كعكاتِها بعد الردّ */
  owner: Web | null
}
export type Reply =
  | { page: string; props: Record<string, any> }
  | { back: true; toast?: Toast; errors?: Record<string, string | string[]>; input?: boolean }
  | { to: string; toast?: Toast; flash?: Record<string, unknown> }
  | { json: unknown; status?: number; flags?: JsonFlags; cache?: string }
  /** ردّ المعالجُ بنفسه */
  | { sent: true }
  /** ما يهدم الجلسة، وسببُه لصاحبها */
  | { stop: string; foreign?: boolean }

export { Abort, routeUrl }
export const back = (toast?: Toast): Reply => ({ back: true, toast })
/** ‎back()->withErrors()‎ بلا withInput */
export const backErrors = (errors: Record<string, string>): Reply => ({ back: true, errors, input: false })
export const notFound = (model: string): Abort => new Abort(404, `No query results for model [App\\Models\\${model}].`)
export type Handler = (c: Ctx, request: LaravelRequest) => Promise<Reply>
/** ‎`owner`‎: المعالجُ قد يملك الجلسةَ فلا تُجدَّد كعكاتُها إلّا إن لم يفعل */
type Gate = { throttle?: [max: number, prefix: string]; owner?: boolean; paper?: boolean }

const isJson = (ctx: HttpContext) => expectsJson((n) => ctx.request.header(n))
const sendJson = (ctx: HttpContext, status: number, body: unknown, flags?: JsonFlags) =>
  ctx.response.status(status).header('content-type', 'application/json').send(json(body, flags))

type Stop = (why: string, blocked: string, foreign?: boolean) => Promise<unknown>
type Entered = { c?: Ctx; cookies?: () => void }
export const till =
  (handler: Handler, gate: Gate = {}) =>
  async (ctx: HttpContext): Promise<unknown> => {
    const entered: Entered = {}
    try {
      const out = await chain(ctx, handler, gate, entered)
      if (entered.c?.owner) await entered.c.owner.close()
      else entered.cookies?.()
      return out
    } finally {
      if (entered.c?.wrote && entered.c.bid) await stampLive(db, entered.c.bid)
    }
  }

/** ThrottleRequests: ‎true‎ إن رُدّ الطلب */
export async function throttled(ctx: HttpContext, userId: number, [max, prefix]: [number, string]): Promise<boolean> {
  const key = prefix + createHash('sha1').update(String(userId)).digest('hex')
  const hits = await take(key, max, 60)
  if (hits === null) {
    const retry = await availableIn(key)
    ctx.response.header('X-RateLimit-Limit', String(max)).header('X-RateLimit-Remaining', '0')
    ctx.response.header('Retry-After', String(retry)).header('X-RateLimit-Reset', String(Math.floor(Date.now() / 1000) + retry))
    if (isJson(ctx)) sendJson(ctx, 429, { message: 'Too Many Attempts.' })
    else ctx.response.status(429).header('content-type', 'text/html; charset=utf-8').send(C.ERROR_429)
    return true
  }
  const left = max - hits
  ctx.response.header('X-RateLimit-Limit', String(max)).header('X-RateLimit-Remaining', String(Math.max(0, left)))
  return false
}

async function chain(ctx: HttpContext, handler: Handler, gate: Gate, entered: Entered): Promise<unknown> {
  ctx.response.header('cache-control', 'no-cache, private') // افتراضيُّ Symfony لكلّ ردٍّ؛ والتغذياتُ والورقُ تكتب فوقه
  const route = ctx.route!.name!.split(':')[0]
  const write = !['GET', 'HEAD'].includes(ctx.request.method())
  const wantsJson = isJson(ctx)
  const auth = await resolveLaravelAuth(ctx.request.header('cookie'))
  let { session, sid } = auth, row = auth.user
  if (write && !csrfOk(ctx, session)) return sendError(ctx, 'ar', 419, 'CSRF token mismatch.')
  const resume = () =>
    write || session._resumed
      ? ctx.response.status(409).send('C5: session state mismatch')
      : ctx.response.redirect().clearQs().toPath(`${laravelBase}/session/resume?to=${encodeURIComponent(ctx.request.url(true))}`)
  /** لا يبقى داخلًا: يُخرَج ويُقال له السببُ عند الباب */
  const stop: Stop = async (why, blocked, foreign = false) => {
    if (!ENDS_HERE) return resume()
    entered.cookies = undefined // كعكةُ الجلسة التي أُنهيت لا تُكتب بعد كعكة الباب
    await endAtDoor(ctx, sid, row!, why, foreign ? { foreign_device: true } : {})
    return wantsJson ? sendJson(ctx, 403, { ok: false, blocked, message: why }) : redirect(ctx, routeUrl('login'))
  }
  let alive = false
  // «تذكّرني» وقد انتهت جلستُه: تُنشأ له جلسةٌ ويُكمل طلبَه، بيعةً كان أو صفحة
  if (row && auth.via === 'remember') {
    if (!ENDS_HERE) return resume()
    ;({ sid, session } = await createSession(ctx, row))
  } else if (sid) {
    const visit = ctx.request.method() === 'GET' && !ctx.request.ajax() && row
    const url = `${ctx.request.protocol()}://${ctx.request.host()}${normalisedUrl(ctx)}` // ‎fullUrl()‎: الاستعلامُ مرتَّبًا كما تكتبه Symfony
    alive = await touchAndAge(sid, seenFlash(session), visit ? { url, route } : null)
    if (!alive) row = null
    else if (gate.owner) entered.cookies = () => refreshCookies(ctx, auth.cookies)
    else refreshCookies(ctx, auth.cookies)
  }
  if (!row || !sid) {
    if (wantsJson) return sendJson(ctx, 401, { message: 'Unauthenticated.' })
    // ‎redirect()->guest()‎: جلسةٌ حيّةٌ بلا مستخدم (خرج، أو حُذف حسابُه) تحفظ وجهتَه ليعود إليها بعد الدخول؛ والكتابةُ تحفظ الصفحةَ السابقة
    if (alive) await amendSession(sid!, { put: { url: { ...(session.url ?? {}), intended: write ? (ctx.request.header('referer') ?? session._previous?.url ?? laravelBase) : `${ctx.request.protocol()}://${ctx.request.host()}${normalisedUrl(ctx)}` } } })
    return redirect(ctx, routeUrl('login'))
  }
  if (gate.throttle && (await throttled(ctx, Number(row.id), gate.throttle))) return

  const shop = await loadShop(row.business_id === null ? null : Number(row.business_id))
  const user = userOf({ ...row, business: shop?.business ?? null }, shop)
  const locale = (await localeFor(user, session)) as 'ar' | 'en'
  const t: Ctx['t'] = (text, replace) => trans(locale, text, replace)
  const c: Ctx = {
    http: ctx, user, shop: shop!, bid: user.business_id ?? 0, session, sid, locale, t,
    impersonator: null, wrote: false, cookies: auth.cookies, device: null, branchId: null, activeBranchId: null, later: [], owner: null,
  }
  entered.c = c
  const supporting = Object.hasOwn(session, 'impersonator_id')
  if (supporting) {
    const { rows } = await db.query('select id, name from users where id = $1 and deleted_at is null', [session.impersonator_id])
    c.impersonator = rows[0] ? { id: Number(rows[0].id), name: rows[0].name } : null
  }

  const run = async (): Promise<unknown> => {
    // RequiresBusiness
    if (!user.business_id) {
      if (user.role !== 'super_admin') return sendError(ctx, locale, 403, t('حسابك غير مرتبط بأي متجر.'))
      const toast = { msg: t('لوحة النشاط تخصّ متجرًا بعينه — ادخل إليه من صفحة الشركات.'), type: 'info' }
      await amendSession(sid, { flash: { toast } })
      return redirect(ctx, routeUrl('super-admin.dashboard'))
    }
    const opt = { locale, db, base: laravelBase, session: { sid, data: session } }
    return handle(ctx, opt, async (request) => {
      try {
        // CheckAbility
        const section = P.sectionFromRoute(route)
        if (!P.allows(user, section)) {
          if (route === 'pos.checkout' && request.boolean('replay')) await refusedReplay(c, request)
          throw new Abort(403, t('ليس لديك صلاحية للوصول إلى قسم «:section».', { section }))
        }
        // CheckPlanFeature
        const key = (C.PLAN_ROUTES as Record<string, string>)[route]
        if (key === undefined ? !(await posRecords(c)) : !featureAllowed(shop, key))
          throw new Abort(403, featureRefusal(locale, shop, key ?? 'pos'))
        const halted = await bindBranch(c, supporting, request)
        const reply = halted ?? (await handler(c, request))
        for (const write of c.later) await write()
        return await send(c, request, reply, stop)
      } catch (e) {
        if (e instanceof NotPorted)
          return ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(e.message)).send('C5: not ported — ' + e.message)
        // ‎ClosedPeriod::render‎: دفاترُ مقفلة أو إقرارٌ مقدَّم — جوابٌ للتاجر لا عطب
        if (e instanceof ClosedPeriod) {
          if (wantsJson) return sendJson(ctx, 422, { message: e.message, errors: { period: [e.message] } })
          return send(c, request, { ...backErrors({ period: e.message }), toast: { msg: e.message, type: 'danger' } } as Reply, stop)
        }
        if (e instanceof Abort) return sendError(ctx, locale, e.status as 403, e.message)
        throw e
      }
    })
  }

  // TenantExportGuard: قبل فحص المتجر واشتراكه كما في سلسلة Laravel
  const stale = gate.paper ? staleReason(ctx, c.bid) : null
  if (stale) {
    if (wantsJson) return sendJson(ctx, 409, { message: t('تغيّرت جلسة النشاط منذ فتح هذه الصفحة. حدّث الصفحة ثم أعد التصدير.'), reason: stale })
    return ctx.response.status(409).header('cache-control', 'no-store, private').header('content-type', 'text/html; charset=utf-8').send(stalePage(locale, stale))
  }

  // CheckTenantStatus
  const says = (reason: string) => t((SC.TENANCY_MESSAGES as Record<string, string>)[reason])
  if (supporting) {
    const refused = await supportRefusal(session)
    if (refused) return stop(says(refused), refused)
    if (!write) return run()
    const limit = await supportViewOnly(user, t)
    if (limit === null) await run()
    else {
      const msg = t('للعرض فقط أثناء الدعم — :reason. لا يُحفظ هنا شيء.', { reason: limit })
      if (wantsJson) sendJson(ctx, 403, { ok: false, blocked: 'support_view_only', message: msg })
      else await handle(ctx, { locale, db, base: laravelBase, session: { sid, data: session } }, (request) => send(c, request, back({ msg, type: 'warning' }), stop))
    }
    const status = ctx.response.getStatus() === 303 ? 302 : ctx.response.getStatus()
    const said = `طلب عبر الدعم: ${ctx.request.method()} ${route} ${ctx.request.url()} → ${status}${limit !== null ? ' (مرفوض: للعرض فقط)' : ''}`
    await (c.owner ? c.owner.log('support', said) : logActivity(db, c, 'support', said))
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
  const message = says(reason)
  if (isHard(reason)) return stop(message, reason)
  return wantsJson ? sendJson(ctx, 403, { ok: false, blocked: reason, message }) : redirect(ctx, routeUrl('subscription.expired'))
}

/** Tenancy::supportViewOnly */
async function supportViewOnly(user: P.User, t: Ctx['t']): Promise<string | null> {
  if (await maintenance()) return t('النظام في وضع الصيانة')
  const reason = await blockReason(user)
  const text: Record<string, string> = {
    user_suspended: 'الحساب موقوف', user_removed: 'الحساب محذوف', business_disabled: 'المتجر معطَّل',
    subscription_expired: 'اشتراك المتجر منتهٍ', awaiting_payment: 'اشتراك المتجر بانتظار السداد',
  }
  return reason === null ? null : t(text[reason])
}

/** PlanFeatures::allowsPosRecords — من كان له صندوقٌ يقرأ سجلَّه بعد أن أُغلق */
const posRecords = async (c: Ctx): Promise<boolean> =>
  featureAllowed(c.shop, 'pos') ||
  (await exists('select 1 from orders where business_id = $1 and channel = $2 limit 1', [c.bid, C.CHANNEL_POS])) ||
  (await exists('select 1 from business_addons r join subscription_addons s on s.id = r.subscription_addon_id where r.business_id = $1 and s.capability = $2 limit 1', [c.bid, 'pos']))

async function refusedReplay(c: Ctx, request: LaravelRequest) {
  const uuid = request.input('client_uuid', '—')
  await logActivity(db, c, 'status', 'رُفضت بيعة طابورٍ قبل أي كتابة (sender_not_allowed) — مرسلها لا يملك البيع، وبقيت على الجهاز — مفتاحها ' + [...String(uuid ?? '')].slice(0, 64).join('').replace(/\s+$/u, (s) => ([...String(uuid)].length > 64 ? '' : s)), { subjectType: C.REVIEW_SUBJECT })
}

/** BindPosBranch — والفرعُ الجاري بعده: `Demo::currentBranchId` */
async function bindBranch(c: Ctx, supporting: boolean, request: LaravelRequest): Promise<Reply | null> {
  const { user, session } = c
  let bound: number | null = null
  if (supporting) {
    bound = await supportBranchId(user)
    if (bound === null && (await exists('select 1 from branches where business_id = $1 and deleted_at is null limit 1', [c.bid]))) {
      const toast = { msg: c.t('هذا الحساب غير مُسنَد إلى أي فرع في متجره — لا صندوق له.'), type: 'warning' }
      const home = P.homeFor(user)
      return home !== 'pos.index' ? { to: routeUrl(home), toast } : ENDS_HERE ? (await import('./lock.js')).leaveSupport(c, request, toast) : { stop: toast.msg }
    }
  } else {
    c.device = await currentDevice(c.cookies)
    if (c.device?.branch_id) {
      if (!(await worksAt(user, c.device.branch_id))) {
        const foreign = c.device.business_id !== c.bid
        const home = P.homeFor(user)
        const unassigned = c.t('هذا الجهاز يعمل على فرعٍ لست مُسنَدًا إليه. راجع مديرك.')
        if (home === 'pos.index') return { stop: foreign ? c.t('هذا الجهاز صندوقٌ لمتجرٍ آخر — انسَه ليفتح صندوقُ متجرك عليه.') : unassigned, foreign }
        // ‎forget('url.intended')‎: يبقى الأبُ مصفوفةً
        const { intended, ...rest } = session.url ?? {}
        if (intended !== undefined) await amendSession(c.sid, { put: { url: Object.keys(rest).length ? rest : [] } })
        const toast: Toast = foreign
          ? {
              msg: c.t('هذا الجهاز صندوقٌ لمتجرٍ آخر. انسَه ليفتح صندوقُ متجرك على هذا الجهاز.'),
              type: 'warning',
              confirm: { url: routeUrl('device.forget'), method: 'post', label: c.t('انسَ هذا الجهاز') },
            }
          : { msg: unassigned, type: 'warning' }
        return { to: routeUrl(home), toast }
      }
      bound = c.device.branch_id
      await touch(c.device)
    }
  }
  if (bound) (c.http as any).tillBranch = Number(bound) // ‎Demo::bindTillBranch‎: يقرؤه سياقُ الصفحة المشترك (shell/shared_props)
  const id = Math.trunc(Number(bound ?? session.current_branch ?? 0)) || 0
  if (id > 0 && (await exists('select 1 from branches where id = $1 and business_id = $2 and deleted_at is null', [id, c.bid]))) c.branchId = id
  const first = c.branchId ?? (await db.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [c.bid])).rows[0]?.id
  c.activeBranchId = first === undefined ? null : Number(first)
  return null
}

async function send(c: Ctx, request: LaravelRequest, reply: Reply, stop: Stop): Promise<unknown> {
  if ('sent' in reply) return
  if ('stop' in reply) return stop(reply.stop, 'device_branch', reply.foreign)
  if ('page' in reply) return render(c, reply.page, reply.props)
  if ('json' in reply) {
    if (reply.cache) c.http.response.header('cache-control', reply.cache)
    return sendJson(c.http, reply.status ?? 200, reply.json, reply.flags)
  }
  const flash: Record<string, unknown> = { ...('flash' in reply ? reply.flash : {}), ...(reply.toast ? { toast: reply.toast } : {}) }
  if ('errors' in reply && reply.errors) {
    if (reply.input !== false) {
      // ‎back()->withInput()->withErrors()‎: تحويلٌ دائمًا، ولو كان الطلبُ يريد JSON
      await flashInvalid(db, c.sid, 'default', ValidationException.withMessages(reply.errors, c.locale).errors, request.oldInput())
    } else flash.errors = { default: { format: ':message', messages: Object.fromEntries(Object.entries(reply.errors).map(([k, v]) => [k, [v].flat()])) } }
  }
  if (c.owner) for (const [k, v] of Object.entries(flash)) c.owner.session.flash(k, v)
  else if (Object.keys(flash).length) await amendSession(c.sid, { flash })
  return redirect(c.http, 'to' in reply ? (reply.to as string) : request.previous())
}

function normalisedUrl(ctx: HttpContext): string {
  const url = ctx.request.url(true)
  const at = url.indexOf('?')
  const qs = at < 0 ? '' : normaliseQuery(url.slice(at + 1))
  return (at < 0 ? url : url.slice(0, at)) + (qs && '?' + qs)
}
async function render(c: Ctx, component: string, props: Record<string, any>) {
  const { http: ctx, user, session, locale } = c
  const supporting = Object.hasOwn(session, 'impersonator_id')
  const group = user.role === 'super_admin' || supporting ? 'all' : 'pos' // RouteGroups::forRequest: صفحاتُ Pos/* لها جدولُها
  const url = normalisedUrl(ctx)
  ;(ctx.request as any).url = (qs?: boolean) => (qs ? url : url.split('?')[0])
  const bags = session.errors ?? {}
  const first = (bag: any) => Object.fromEntries(Object.entries(bag?.messages ?? {}).map(([k, v]) => [k, (v as string[])[0]]))
  const errorBag = ctx.request.header('x-inertia-error-bag')
  ;(ctx as any).t4 = {
    auth: { ...authProps(user, supporting, locale), impersonationLimit: supporting ? await supportViewOnly(user, c.t) : null, planFeatures: featureMap(c.shop) },
    translations: translations(locale),
    flash: {
      toast: session.toast ?? null, status: session.status ?? null, password: openIssued(session.issued_password),
      uploaded: session.uploaded ?? null, uploaded_meta: session.uploaded_meta ?? null, websiteConfirmed: session.website_confirmed ?? null,
      paymentLink: session.paymentLink ?? null, whatsappClientLink: session.whatsappClientLink ?? null, paymentLinkIssued: Boolean(session.paymentLinkIssued),
    },
    csrf: session._token ?? null,
    errors: bags.default ? (errorBag ? { [errorBag]: first(bags.default) } : first(bags.default)) : Object.fromEntries(Object.entries(bags).map(([k, b]) => [k, first(b)])),
    locale,
    dir: locale === 'en' ? 'ltr' : 'rtl',
  }
  const inertia = session.inertia ?? {}
  if (inertia.clear_history) {
    const rest = Object.fromEntries(Object.entries(inertia).filter(([k]) => k !== 'clear_history'))
    ctx.inertia.clearHistory()
    await amendSession(c.sid, { put: { inertia: Object.keys(rest).length ? rest : [] } })
  }
  return ctx.inertia.render(component as any, props as any, {
    locale, csrfToken: session._token ?? '', routeGroup: group,
    ziggyJson: JSON.stringify(tableFor(group, `${ctx.request.protocol()}://${ctx.request.host()}`)), ziggyFn,
  })
}
