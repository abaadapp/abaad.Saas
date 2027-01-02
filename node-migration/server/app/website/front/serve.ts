/**
 * C9 — بابُ الواجهة العامّة: ما بين الطلب والمتحكّم المولَّد من Laravel (front/generated).
 * الترتيبُ ترتيبُ مجموعة web: جلسةٌ (ولو لزائر) ← CSRF ← throttle ← اللغة ← المتحكّم، ثمّ الردُّ بترويساته وكعكاته، وختمُ التغيّر آخرًا.
 */
import { securityHeaders } from '../../settings/headers.js'
import './runtime/index.js' // أوّلًا: دائرةُ conf ← config المولَّد ← index
import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import { expectsJson, LaravelRequest } from '../../core/validation/http.js'
import { parseStr, requestAll } from '../../core/validation/normalise.js'
import { localeFor } from '../../controllers/t4_controller.js'
import { stampLive } from '../../settings/activity.js'
import { sendError } from '../../settings/http.js'
import { amendSession } from '../../settings/session.js'
import { parseStr as normalQuery } from '../../settings/php.js'
import { db } from '../../t4/env.js'
import { csrfOk } from '../../t4/session_write.js'
import { laravelErrorPage } from '../../t12/error_page.js'
import { K } from '../constants.js'
import { limitIn, throttle, tooMany } from '../throttle.js'
import { arr, PArr, s, toJs } from './runtime/core.js'
import { withCtx, type Ctx } from './runtime/ctx.js'
import { fromC1, Page, Redirect, ValidationException } from './runtime/ext.js'
import { HttpException, Response, View } from './runtime/facades.js'
import { json_encode } from './runtime/lib.js'
import { Req } from './runtime/request.js'
import { cookie, cookieOf, cookiesOf, close, open, type Visit } from './session.js'
import { preloaded } from './vite.js'
import { classOf, observe } from './runtime/eloquent.js'
import './generated/models.js'

let booted = false
/** ‎AppServiceProvider::boot‎: المراقبون. تُنادى قبل أوّل استعمالٍ خارج HTTP أيضًا */
export function boot(): void {
  if (!booted) observe(classOf('App\\Models\\Order'), classOf('App\\Observers\\OrderObserver'))
  booted = true
}
boot()
const QUIET = new Set(K.LiveStamp.QUIET as string[])
const LOUD = new Set(K.LiveStamp.GLOBAL_LOUD as string[])

export type Call = { route: string; domain?: string; middleware: string[]; /** بلا جلسةٍ ولا CSRF ولا Inertia (‎withoutMiddleware‎) */ bare?: boolean } & ({ cls: string; method: string; args: (r: Req) => any[] | Promise<any[]> } | { make: (r: Req) => any })
const rootOf = (ctx: HttpContext) => `${ctx.request.protocol()}://${ctx.request.host()}`

/** ‎$request->fullUrl()‎ */
function fullUrl(ctx: HttpContext): string {
  const raw = ctx.request.request.url ?? '/'
  const at = raw.indexOf('?')
  const q = at < 0 ? '' : normalQuery(raw.slice(at + 1))
  return (rootOf(ctx) + (at < 0 ? raw : raw.slice(0, at))).replace(/\/+$/, '') + (q === '' ? '' : (at === 1 ? '/?' : '?') + q)
}
/** الطلبُ كما يقرؤه المتحكّم المولَّد */
export async function reqOf(ctx: HttpContext, all: LaravelRequest, route: string): Promise<Req> {
  const url = ctx.request.request.url ?? ''
  const at = url.indexOf('?')
  const q = fromC1(requestAll({ method: 'GET', query: parseStr(at < 0 ? '' : url.slice(at + 1)) }))
  const r = new Req(q, {}, ctx.request.url(), ctx.request.ip(), { ...ctx.params }, route, ctx.request.headers())
  r.http = ctx
  r.body_ = fromC1(all.all)
  return r
}
/** وسائطُ الفعل كما يحقنها Laravel (`sig` المولَّدة من توقيعه): الطلبُ بنوعه، ومعاملاتُ المسار بترتيبها */
export function injected(cls: string, method: string, r: Req, params: any[]): any[] {
  const left = params.filter((x) => x !== undefined)
  const sig = classOf(cls).sig[method] as string[]
  return sig.map((n) => (n === '*request' ? r : left.shift())).filter((x, i) => x !== undefined || i < sig.length - 1)
}
/** سياقُ التشغيل: القاعدةُ واللغةُ والمستخدمُ والجلسةُ وجذرُ الرابط */
export const context = (ctx: HttpContext, req: Req, o: { locale: string; user?: any; session: Record<string, any> }): Ctx => ({
  db, locale: o.locale, request: req, baseUrl: rootOf(ctx), user: o.user ? classOf('App\\Models\\User').hydrate(o.user) : null, wrote: new Set(), after: [],
  session: new Map([...Object.entries(o.session), ['_previous.url', o.session._previous?.url]]),
})
/** ‎LiveStamp::flush‎: ختمُ متجر الداخل، وما لا يُعرف متجرُه لا يحرّك العامَّ إلّا بجدولٍ في GLOBAL_LOUD */
export async function stamp(wrote: Set<string>, bid: number): Promise<void> {
  if ([...wrote].some((x) => !QUIET.has(x) && (bid || LOUD.has(x)))) await stampLive(db, bid)
}
export async function serve(ctx: HttpContext, call: Call): Promise<unknown> {
  const v: Visit = call.bare ? { user: null, session: {}, sid: '', fresh: false, cookies: {} } : await open(ctx)
  const get = ctx.request.method() === 'GET'
  const write = !get && ctx.request.method() !== 'HEAD'
  const done = async (token = true) => call.bare ? undefined : close(ctx, v, get && !ctx.request.ajax() ? { url: fullUrl(ctx), route: call.route } : null, token)
  // ما يُردّ قبل الصفحة (419 و429): ترويساتُ الأمان عليه أيضًا (ج٤-٩)، و‎Cache-Control‎ كما تكتبها Symfony
  const early = () => { ctx.response.header('Cache-Control', 'no-cache, private'); for (const [name, value] of Object.entries(securityHeaders(ctx.request.secure(), ''))) ctx.response.header(name, value) }
  if (write && !call.bare && !csrfOk(ctx, v.session)) { early(); await done(false); return sendError(ctx, 'ar', 419, 'CSRF token mismatch.') }
  const limit = limitIn(call.middleware)
  if (limit) {
    const h = await throttle(v.user ? Number(v.user.id) : `${call.domain ?? ''}|${ctx.request.ip()}`, limit[2] || call.route, limit[0], limit[1])
    if (h.limited) { early(); await done(); return tooMany(ctx, h, 'ar') }
    ctx.response.header('X-RateLimit-Limit', String(h.limit)).header('X-RateLimit-Remaining', String(h.remaining))
  }
  const locale = await localeFor(v.user, v.session)
  const all = await LaravelRequest.from(ctx, { locale, db, session: { sid: v.sid, data: v.session } })
  const req = await reqOf(ctx, all, call.route)
  req.cookies = cookiesOf(v)
  const c = context(ctx, req, { locale, user: v.user, session: v.session })
  try {
    return await withCtx(c, async () => {
      try {
        for (const [k, x] of SECURE) if (k !== 'Vary' || !call.bare) ctx.response.header(k, x)
        if (ctx.request.secure()) ctx.response.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
        await answer(ctx, v, 'make' in call ? await call.make(req) : await new (classOf(call.cls))()[call.method](...(await call.args(req))))
      } catch (e) { await refused(ctx, v, e, c.locale) }
      await done()
    })
  } finally { await stamp(c.wrote!, Number(v.user?.business_id ?? 0)) }
}
/** ‎SecurityHeaders‎ وVary من وسيط Inertia */
const SECURE = [['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'strict-origin-when-cross-origin'], ['Vary', 'X-Inertia']]
const bodyOf = async (b: any) => (b instanceof View ? b.render() : b)
/** ما يعيده المتحكّم ← ردّ HTTP */
export async function answer(ctx: HttpContext, v: Visit | null, r: any): Promise<unknown> {
  if (r instanceof View) r = new Response(r, 200, null)
  if (typeof r === 'string') r = new Response(r, 200, null)
  if (r instanceof Redirect) {
    if (v && (r.flash.size || r.errors)) await amendSession(v.sid, { flash: { ...Object.fromEntries([...r.flash].map(([k, x]) => [k, toJs(x)])), ...(r.errors ? { errors: bagged(r.errors) } : {}) } })
    const to = s(r.headers.get('location'))
    ctx.response.status(r.status).header('location', to).header('content-type', 'text/html; charset=utf-8')
    head(ctx, r)
    return ctx.response.send(redirectPage(to))
  }
  if (r instanceof Page) throw new Error('صفحةُ Inertia في بابٍ عامّ: ' + r.page)
  const body = await bodyOf(r.body)
  head(ctx, r)
  if (!r.headers.has('content-type')) ctx.response.header('content-type', 'text/html; charset=utf-8')
  const links = preloaded.get(ctx)
  if (links) ctx.response.header('link', links.join(', '))
  return ctx.response.status(r.status).send(Buffer.isBuffer(body) ? body : Buffer.from(s(body)))
}
const head = (ctx: HttpContext, r: any) => {
  if (!s(r.headers.get('content-security-policy')).includes('frame-ancestors')) ctx.response.header('X-Frame-Options', 'SAMEORIGIN')
  for (const [k, x] of r.headers.h) if (k !== 'location') ctx.response.header(k, s(x))
  for (const [n, x, minutes, http] of r.cookies ?? []) cookie(ctx, n, x, minutes, http)
  for (const c of r.jar ?? []) cookieOf(ctx, c)
}
export const bagged = (e: PArr) => ({ default: { format: ':message', messages: Object.fromEntries([...e].map(([k, x]) => [k, arr(x).vals()])) } })
const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]!)
/** Symfony RedirectResponse */
const redirectPage = (to: string) => `<!DOCTYPE html>
<html>
    <head>
        <meta charset="UTF-8" />
        <meta http-equiv="refresh" content="0;url='${esc(to)}'" />

        <title>Redirecting to ${esc(to)}</title>
    </head>
    <body>
        Redirecting to <a href="${esc(to)}">${esc(to)}</a>.
    </body>
</html>`
export async function refused(ctx: HttpContext, v: Visit | null, e: any, locale: string): Promise<unknown> {
  ctx.response.header('cache-control', 'no-cache, private').header('X-Frame-Options', 'SAMEORIGIN')
  if (e instanceof HttpException) return sendError(ctx, locale, e.status as 404, e.message)
  if (e?.kind === 'Illuminate\\Database\\Eloquent\\ModelNotFoundException') return sendError(ctx, locale, 404, expectsJson((n) => ctx.request.header(n)) ? e.message : 'Not Found')
  if (e instanceof ValidationException) {
    if (expectsJson((n) => ctx.request.header(n))) return ctx.response.status(422).header('content-type', 'application/json').send(json_encode(arrOf(e)))
    const r = new Redirect('', 302)
    r.headers.set('Location', v?.session._previous?.url ?? rootOf(ctx))
    r.withErrors(e.errors())
    return answer(ctx, v, r)
  }
  return crashed(ctx, e)
}
/** 500 كما يردّها Laravel في الإنتاج. ولا يُترك لمعالج الإطار: صفحتُه من Inertia، ووسيطُ المضيف يسبقها، فيسقط هو ويُخفي العطبَ عن السجلّ ويعرض رسالتَه للزبون */
export function crashed(ctx: HttpContext, e: unknown): unknown {
  const json = expectsJson((n) => ctx.request.header(n))
  if (!json && !app.inProduction) throw e
  ctx.logger.error({ err: e }, 'c9 front')
  ctx.response.header('cache-control', 'no-cache, private').header('X-Frame-Options', 'SAMEORIGIN')
  return json ? ctx.response.status(500).header('content-type', 'application/json').send('{"message":"Server Error"}') : ctx.response.status(500).header('content-type', 'text/html; charset=utf-8').send(laravelErrorPage(500))
}
const arrOf = (e: ValidationException) => { const a = new PArr(); a.set('message', e.message); a.set('errors', e.errors()); return a }
