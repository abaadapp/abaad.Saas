/** C16 — متحكّمُ مسارات واتساب وإنستقرام (start/routes_c16.ts): كلُّ مسارٍ يناديه متحكّمُه المولَّد من Laravel، خلف سلسلته كما في المانيفست */
import type { HttpContext } from '@adonisjs/core/http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { C } from '../../settings/constants.js'
import { expectsJson } from '../../core/validation/http.js'
import { sealHeaders } from '../../settings/headers.js'
import { logActivity, stampLive } from '../../settings/activity.js'
import { Abort, back, merchant, routeUrl, sendError, type Ctx, type Handler, type Reply } from '../../settings/http.js'
import * as P from '../../settings/permissions.js'
import { resolveLaravelAuth } from '../../t4/session.js'
import { csrfOk, seenFlash, touchAndAge } from '../../t4/session_write.js'
import { db, laravelBase } from '../../t4/env.js'
import { blockReason, isHard, maintenance, supportRefusal } from '../../t4/tenancy.js'
import { planned } from '../../website/base.js'
import { throttled } from '../../website/throttle.js'
import { platform as platformChain, type Reply as PlatformReply } from '../../platform_accounts/http.js'
import { abortPage } from '../../t12/guard.js'
import { generated, Sent, wrote } from './admin.js'
import { classOf } from './runtime/eloquent.js'
import { injected, serve, stamp } from './serve.js'

type Entry = { method: string; name: string; action: string; middleware_resolved: string[]; parameters: { name: string }[] }
/** حيث يبحث app/manifest/register.ts وبترتيبه: مانيفستُ البناء ثمّ المصدر */
const file = [process.env.MANIFEST_ROUTES, resolve(import.meta.dirname, '../../../manifest/routes.json'), resolve(import.meta.dirname, '../../../../manifest/routes.json'), resolve(process.cwd(), 'manifest/routes.json')].find((f) => f && existsSync(f))
if (!file) throw new Error('manifest/routes.json غير موجود — شغّل node manifest/generate.mjs أو scripts/prepare-manifest.mjs')
const byName = new Map((JSON.parse(readFileSync(file, 'utf8')).routes as Entry[]).filter((e) => e.name).map((e) => [e.name, e]))
const of = (ctx: HttpContext) => { const e = byName.get(ctx.route!.name!)!; const [cls, method] = e.action.split('@'); return { e, cls, method, params: e.parameters.map((p) => p.name) } }

/**
 * ‎CheckAbility‎ لمسارات الصندوق: صلاحيّتُها فعلٌ (‎Permissions::routeAction‎) لا قسم، و‎refusal()‎ في C4 لا تعرف إلّا القسم.
 * فتُطلب السلسلةُ حتى ‎auth‎ ويُستكمل ما بعدها هنا بترتيب Laravel: business ← panel ← ability.
 */
const entering = (handler: Handler, held: { c?: Ctx; limited?: boolean }): Handler => async (c, request) => {
  const halted = await tenant(c, held)
  if (halted) return halted
  if (!c.user.business_id) {
    if (c.user.role !== 'super_admin') throw new Abort(403, c.t('حسابك غير مرتبط بأي متجر.'))
    return { to: routeUrl('super-admin.dashboard'), flash: { toast: { msg: c.t('لوحة النشاط تخصّ متجرًا بعينه — ادخل إليه من صفحة الشركات.'), type: 'info' } } }
  }
  if (!P.entersPanel(c.user)) throw new Abort(403, c.t('ليس لديك صلاحية الوصول إلى هذه الصفحة.'))
  if (!P.may(c.user, P.routeAction(c.http.route!.name!)!)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  return handler(c, request)
}
/**
 * ‎CheckTenantStatus‎ كاملًا: البوّابةُ ‎'auth'‎ في سلسلة C4 تتخطّاه، وبدونه يدخل الصندوقَ متجرٌ انتهى اشتراكُه أو في الصيانة، ويكتب مَن هو «للعرض فقط» في جلسة الدعم.
 * يعيد ما يُردّ به، أو null ليُكمل.
 */
async function tenant(c: Ctx, held: { c?: Ctx; limited?: boolean }): Promise<Reply | null> {
  const ctx = c.http
  const write = !['GET', 'HEAD'].includes(ctx.request.method())
  const json = expectsJson((n) => ctx.request.header(n))
  // الإنهاءُ الصلب يهدم الجلسةَ في Laravel وحدَه (T4C): كما في سلسلة C4
  const resume = (): never => {
    if (write || c.session._resumed) ctx.response.status(409).send('C4: session state mismatch')
    else ctx.response.redirect().clearQs().toPath(`${laravelBase}/session/resume?to=${encodeURIComponent(ctx.request.url(true))}`)
    throw new Sent()
  }
  const says = (reason: string) => c.t((C.TENANCY_MESSAGES as Record<string, string>)[reason])
  if (Object.hasOwn(c.session, 'impersonator_id')) {
    if (await supportRefusal(c.session)) return resume()
    if (!write) return null
    held.c = c
    // ‎Tenancy::supportViewOnly‎
    const why = await blockReason(c.user as any)
    const short: Record<string, string> = { user_suspended: 'الحساب موقوف', user_removed: 'الحساب محذوف', business_disabled: 'المتجر معطَّل', subscription_expired: 'اشتراك المتجر منتهٍ', awaiting_payment: 'اشتراك المتجر بانتظار السداد' }
    const limit = (await maintenance()) ? c.t('النظام في وضع الصيانة') : why === null ? null : c.t(short[why])
    if (limit === null) return null
    held.limited = true
    const message = c.t('للعرض فقط أثناء الدعم — :reason. لا يُحفظ هنا شيء.', { reason: limit })
    return json ? { json: { ok: false, blocked: 'support_view_only', message }, status: 403 } : back({ msg: message, type: 'warning' })
  }
  if (c.user.role !== 'super_admin' && (await maintenance())) {
    const message = c.t('النظام في وضع الصيانة مؤقّتًا. سنعود بعد قليل.')
    if (json) return { json: { ok: false, blocked: 'maintenance', message }, status: 503 }
    ctx.response.status(503)
    return { page: 'Auth/Maintenance', props: { message } }
  }
  const reason = await blockReason(c.user as any)
  if (reason === null) return null
  if (isHard(reason)) return resume()
  return json ? { json: { ok: false, blocked: reason, message: says(reason) }, status: 403 } : { to: routeUrl('subscription.expired') }
}
/** سطرُ «طلب عبر الدعم» بعد أن تُعرف حالةُ الردّ */
async function supported(ctx: HttpContext, held: { c?: Ctx; limited?: boolean }): Promise<void> {
  if (!held.c) return
  const status = ctx.response.getStatus() === 303 ? 302 : ctx.response.getStatus()
  await logActivity(db, held.c, 'support', `طلب عبر الدعم: ${ctx.request.method()} ${ctx.route!.name} ${ctx.request.url()} → ${status}${held.limited ? ' (مرفوض: للعرض فقط)' : ''}`)
  if (held.c.bid) await stampLive(db, held.c.bid)
}
/** كلُّ ‎may:‎ على المسار بترتيبها (`planned` تفحص الأولى وحدها) */
const allowed = (actions: string[], handler: Handler): Handler => async (c, request) => {
  for (const a of actions) if (!P.may(c.user, a)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  return handler(c, request)
}
/** 429 تمرّ بـStartSession: يتعمّر الوميضُ وتُحفظ ‎_previous‎ كما في أيّ ردّ */
async function limited(ctx: HttpContext): Promise<void> {
  if (ctx.response.getStatus() !== 429) return
  ctx.response.header('cache-control', 'no-cache, private')
  const { user, session, sid } = await resolveLaravelAuth(ctx.request.header('cookie'))
  if (!sid || !user) return
  const url = `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`
  await touchAndAge(sid, seenFlash(session), ctx.request.method() === 'GET' && !ctx.request.ajax() ? { url, route: ctx.route!.name! } : null)
}

/** نوعُ المحتوى كما يكتبه Laravel: JSON بلا charset، والتحويلُ صفحةُ HTML — السلسلةُ المشتركة تتركهما لـAdonis */
function typedAs(ctx: HttpContext, out: unknown) {
  if (ctx.response.getHeader('content-type')) return
  const body = ctx.response.content?.[0] ?? out, status = ctx.response.getStatus()
  if (status >= 300 && status < 400) ctx.response.header('content-type', 'text/html; charset=utf-8')
  else if (body && typeof body === 'object' && !(body instanceof Uint8Array)) ctx.response.header('content-type', 'application/json')
}

/** ردُّ المتحكّم المولَّد بشكل سلسلة C12 */
function replied(r: Reply): PlatformReply {
  if ('back' in r) return { back: true, flash: (r as any).flash, ...((r as any).errors ? { errors: (r as any).errors } : {}) } as PlatformReply
  if ('page' in r) return { ...r, currency: false } // خصائصُ الصفحة كلُّها من متحكّمها: لا تُزاد عملةُ لوحات T12
  return r as PlatformReply
}
/** ‎SubstituteBindings‎ في مجموعة web يسبق ‎role‎: من لا صفَّ له 404 لأيّ داخل، ولو لم يكن مديرَ المنصّة */
async function unbound(ctx: HttpContext, cls: string, method: string, params: string[]): Promise<string | null> {
  const sig = (((classOf(cls) as any).sig?.[method] ?? []) as string[]).filter((n) => n !== '*request'), at = sig.findIndex((n) => n.startsWith('@'))
  if (at < 0) return null
  const model = classOf(sig[at].slice(1)) as any, id = ctx.params[params[at]]
  const { rowCount } = await db.query(`select 1 from ${new model().getTable()} where id = $1`, [id])
  return rowCount ? null : `No query results for model [${sig[at].slice(1)}] ${id}`
}

export default class C16Controller {
  /** مسارُ تاجر: throttle ← السلسلة ← الباقة و`may:` ← المتحكّم */
  async panel(ctx: HttpContext) {
    const { e, cls, method, params } = of(ctx)
    const mays = e.middleware_resolved.filter((m) => m.startsWith('may:')).map((m) => m.slice(4))
    const go = planned(allowed(mays, generated(cls, method, params))) // وترويساتُ الأمان تكتبها السلسلةُ المشتركة (settings/headers.ts)
    let ran = false, moved = false
    // ‎Inertia::location‎ من المتحكّم (409 إلى Meta) يحمل Vary، و‎sealHeaders‎ تنزعه من كلّ 409 لأنّ ردَّ تبدّل النسخة بلا Vary
    const flush = ctx.response.writeHead.bind(ctx.response)
    ctx.response.writeHead = (status?: number) => { if (moved && ctx.response.getStatus() === 409) ctx.response.header('Vary', 'X-Inertia'); return flush(status) }
    const held: { c?: Ctx; limited?: boolean } = {}
    const out = await throttled(ctx, () => {
      ran = true
      return (P.routeAction(e.name) === null ? merchant(ctx, go) : merchant(ctx, entering(go, held), 'auth')).catch((err) => {
        if (err instanceof Sent) { moved = true; return }
        if (expectsJson((n) => ctx.request.header(n))) ctx.response.header('content-type', 'application/json') // 500 لعميل JSON بلا charset
        throw err
      })
    })
    if (!ran) await limited(ctx)
    await supported(ctx, held)
    typedAs(ctx, out)
    return out
  }
  /** مسارُ لوحة المنصّة: auth ← throttle ← ربطُ النموذج ← role ← tenant (سلسلةُ C12 وT12) ← المتحكّم. مديرُ المنصّة لا متجرَ له: الختمُ بالجداول التي كُتبت */
  async platform(ctx: HttpContext) {
    const { e, cls, method, params } = of(ctx)
    const kind = e.middleware_resolved.some((m) => m.startsWith('role:') && m.includes('platform_sales')) ? 'sales' : 'super' // محادثاتُ المبيعات (C14) يفتحها موظّفُها أيضًا
    let inside = false // الزائرُ و419 و429 وصفٌّ لا وجودَ له (ربطُ النموذج) يخرجون قبل وسيط الأمان
    sealHeaders(ctx, () => inside)
    const json = expectsJson((n) => ctx.request.header(n))
    const absent = (why: string) => (json ? sendError(ctx, 'ar', 404, why) : abortPage(ctx, 404))
    const out = await throttled(ctx, async () => {
      const { user, session } = await resolveLaravelAuth(ctx.request.header('cookie'))
      inside = Boolean(user) && csrfOk(ctx, session)
      const gone = inside ? await unbound(ctx, cls, method, params) : null
      if (gone) { inside = false; return absent(gone) }
      const c = { http: ctx } as unknown as Ctx
      try {
        return await platformChain(ctx, async (x, request, _, session): Promise<PlatformReply> => {
          Object.assign(c, { locale: x.locale, user: x.user, session })
          return replied(await generated(cls, method, params)(c, request))
        }, kind)
      } catch (e) {
        if (e instanceof Sent) return // ملفٌّ كُتب ردُّه
        if (e instanceof Abort) return e.status === 404 ? absent((e as any).missing ?? e.message) : json ? sendError(ctx, c.locale, e.status as 403, e.message) : abortPage(ctx, e.status, e.message)
        if (json) ctx.response.header('content-type', 'application/json')
        throw e
      } finally {
        await stamp(wrote.get(c) ?? new Set(), 0)
      }
    })
    await limited(ctx)
    typedAs(ctx, out)
    return out
  }
  /** بابٌ عامّ: إشعاراتُ Meta وصفحاتُ الزائر */
  async open(ctx: HttpContext) {
    const { e, cls, method, params } = of(ctx)
    return serve(ctx, { cls, method, route: e.name, middleware: e.middleware_resolved, args: (r) => injected(cls, method, r, params.map((p) => ctx.params[p])) })
  }
}
