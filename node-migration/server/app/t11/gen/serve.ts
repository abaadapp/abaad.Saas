/**
 * C16 (عن C9 front/serve.ts) — بابُ المسارات العامّة: إشعاراتُ Meta، وصفحةُ ربط العميل، وحالُ حذف بيانات إنستقرام. المتحكّمُ مولَّدٌ من Laravel (t11/gen/generated).
 * الترتيبُ ترتيبُ مجموعة web: جلسةٌ (ولو لزائر) ← CSRF ← throttle ← اللغة ← المتحكّم، ثمّ الردُّ بترويساته وكعكاته، وختمُ التغيّر آخرًا.
 */
import './runtime/index.js' // أوّلًا: دائرةُ conf ← config المولَّد ← index
import type { HttpContext } from '@adonisjs/core/http'
import { Readable } from 'node:stream'
import { expectsJson, LaravelRequest } from '../../core/validation/http.js'
import { parseStr, requestAll } from '../../core/validation/normalise.js'
import { localeFor } from '../../controllers/t4_controller.js'
import { stampLive } from '../../settings/activity.js'
import { sendError } from '../../settings/http.js'
import { securityHeaders } from '../../settings/headers.js'
import { amendSession } from '../../settings/session.js'
import { parseStr as normalQuery } from '../../settings/php.js'
import { db } from '../../t4/env.js'
import { csrfOk } from '../../t4/session_write.js'
import { K } from '../../website/constants.js'
import { limitIn, throttle, tooMany } from '../../website/throttle.js'
import { parseMultipart } from '../../core/validation/multipart.js'
import { jsonDecode, isArr, PhpArray } from '../../core/validation/php.js'
import { RAW } from '#middleware/t11_raw_body_middleware'
import { showPage } from './admin.js'
import { ValidationException as Invalid } from '../../core/validation/index.js'
import { arr, PArr, s, toJs } from './runtime/core.js'
import { withCtx, type Ctx } from './runtime/ctx.js'
import { fromC1, Page, Redirect, ValidationException, X } from './runtime/ext.js'
import { HttpException, Response, View } from './runtime/facades.js'
import { disposition } from './ascii.js'
import { js_ } from './runtime/lib.js'
import { Req } from './runtime/request.js'
import { parseCookies } from '../../t4/laravel_cookie.js'
import { cookie, cookiesOf, close, open, type Visit } from '../../website/front/session.js'
import { classOf } from './runtime/eloquent.js'
import './generated/models.js'

const QUIET = new Set(K.LiveStamp.QUIET as string[])
const LOUD = new Set(K.LiveStamp.GLOBAL_LOUD as string[])

export type Call = { route: string; domain?: string; middleware: string[] } & ({ cls: string; method: string; args: (r: Req) => any[] | Promise<any[]> } | { make: () => any })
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
  r.cookies = cookiesOf({ cookies: parseCookies(ctx.request.header('cookie') ?? '') } as Visit) // جهازُ الصندوق يُعرف بكعكته: بلاها تفقد كلُّ شاشةٍ اسمَ الجهاز المفعَّل وفرعَه
  r.body_ = fromC1(all.all)
  return r
}
/** وسائطُ الفعل كما يحقنها Laravel (`sig` المولَّدة من توقيعه): الطلبُ بنوعه، ومعاملاتُ المسار بترتيبها */
export function injected(cls: string, method: string, r: Req, params: any[]): any[] {
  const left = params.filter((x) => x !== undefined)
  let k = classOf(cls)
  while (!k.sig?.[method]) k = Object.getPrototypeOf(k) // فعلٌ موروث: توقيعُه على صنفه (AutomationsController)
  const sig = k.sig[method] as string[]
  return sig.map((n) => (n === '*request' ? r : n.startsWith('#') ? typed(left.shift()) : left.shift())).filter((x, i) => x !== undefined || i < sig.length - 1)
}
/** معاملُ مسارٍ معلَنٌ نموذجًا (‎@App\Models\X‎ في التوقيع): صفُّه، ومن لا صفَّ له ‎ModelNotFoundException‎ (‎SubstituteBindings‎) */
export async function bind(cls: string, method: string, params: any[]): Promise<any[]> {
  const sig = ((classOf(cls) as any).sig?.[method] as string[] | undefined)?.filter((n) => n !== '*request') ?? []
  return Promise.all(params.map((x, i) => (sig[i]?.startsWith('@') ? (classOf(sig[i].slice(1)) as any).query().findOrFail(x) : x)))
}
/** معاملٌ معلَنٌ ‎int‎: نصٌّ لا يسعه int يرميه PHP ‎TypeError‎ ⇒ 500 (و‎#‎ في التوقيع من c16.patch) */
const typed = (x: any) => { if (typeof x === 'string' && (!/^\s*[+-]?\d+\s*$/.test(x) || BigInt.asIntN(64, BigInt(x.trim().replace(/^\+/, ''))) !== BigInt(x.trim().replace(/^\+/, '')))) throw new Error('TypeError: must be of type int, string given'); return x }
/** سياقُ التشغيل: القاعدةُ واللغةُ والمستخدمُ والجلسةُ وجذرُ الرابط */
export const context = (ctx: HttpContext, req: Req, o: { locale: string; user?: any; session: Record<string, any> }): Ctx => ({
  db, locale: o.locale, request: req, put: new Set(), baseUrl: rootOf(ctx), user: o.user ? classOf('App\\Models\\User').hydrate(o.user) : null, wrote: new Set(), after: [],
  session: new Map([...Object.entries(o.session).map(([k, v]): [string, any] => [k, v !== null && typeof v === 'object' ? js_(v) : v]), ['_previous.url', o.session._previous?.url]]),
})
/** ‎LiveStamp::flush‎: ختمُ متجر الداخل، وما لا يُعرف متجرُه لا يحرّك العامَّ إلّا بجدولٍ في GLOBAL_LOUD */
export async function stamp(wrote: Set<string>, bid: number): Promise<void> {
  if ([...wrote].some((x) => !QUIET.has(x) && (bid || LOUD.has(x)))) await stampLive(db, bid)
}
export async function serve(ctx: HttpContext, call: Call): Promise<unknown> {
  const v = await open(ctx)
  const get = ctx.request.method() === 'GET'
  const write = !get && ctx.request.method() !== 'HEAD'
  const done = () => close(ctx, v, get && !ctx.request.ajax() ? { url: fullUrl(ctx), route: call.route } : null)
  const raw = (ctx as any)[RAW] as { body: Buffer; contentType: string } | undefined
  // ‎validateCsrfTokens(except: webhooks/…)‎
  if (write && !raw && !csrfOk(ctx, v.session)) {
    await done()
    // الوسيطُ يرمي قبل ‎addCookieToResponse‎: لا كعكةَ XSRF مع 419
    const set = [ctx.response.getHeader('set-cookie') ?? []].flat() as string[]
    ctx.response.removeHeader('set-cookie')
    for (const x of set) if (!String(x).startsWith('XSRF-TOKEN=')) ctx.response.append('set-cookie', String(x))
    sealed(ctx)
    ctx.response.header('cache-control', 'no-cache, private')
    return sendError(ctx, 'ar', 419, 'CSRF token mismatch.')
  }
  const limit = limitIn(call.middleware)
  if (limit) {
    const h = await throttle(v.user ? Number(v.user.id) : `${call.domain ?? ''}|${ctx.request.ip()}`, limit[2] || call.route, limit[0], limit[1])
    if (h.limited) { await done(); sealed(ctx); ctx.response.header('cache-control', 'no-cache, private'); return tooMany(ctx, h, 'ar') }
    ctx.response.header('X-RateLimit-Limit', String(h.limit)).header('X-RateLimit-Remaining', String(h.remaining))
  }
  const locale = await localeFor(v.user, v.session)
  const opt = { locale, db, base: rootOf(ctx), session: { sid: v.sid, data: v.session } }
  const all = raw ? (new (LaravelRequest as any)(ctx, rawInput(ctx, raw), opt) as LaravelRequest) : await LaravelRequest.from(ctx, opt)
  const req = await reqOf(ctx, all, call.route)
  if (raw) { req.content = /^multipart\/form-data/i.test(raw.contentType) ? Buffer.alloc(0) : raw.body; /* ‎php://input‎ فارغٌ مع multipart: التوقيعُ يُحسب على فراغ */ req.headers_('content-type', raw.contentType) }
  const c = context(ctx, req, { locale, user: v.user, session: v.session })
  // الجلسةُ القائمة تُعمَّر قبل المتحكّم (كما في سلسلة C4): فما يومضه لا يُمحى بتعمير ما قبله. والجديدةُ تُكتب بعده بما وضعه فيها
  if (!v.fresh) await done()
  try {
    return await withCtx(c, async () => {
      try {
        secure(ctx)
        const out = 'make' in call ? call.make() : await new (classOf(call.cls))()[call.method](...(await call.args(req)))
        // ‎session()->put‎ في المتحكّم: مع الصفّ الجديد، أو على صفّ الجلسة القائمة
        if (c.put?.size) { const put = Object.fromEntries([...c.put].map((k) => [k, toJs(c.session!.get(k) ?? null)])); if (v.fresh) Object.assign(v.session, put); else await amendSession(v.sid, { put }) }
        await answer(ctx, v, out)
      } catch (e) { await refused(ctx, e, c.locale, all) }
      if (v.fresh) await done()
    })
  } finally { await stamp(c.wrote!, Number(v.user?.business_id ?? 0)) }
}
/** ‎SecurityHeaders‎ وVary من وسيط Inertia */
const SECURE = [['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'strict-origin-when-cross-origin'], ['Vary', 'X-Inertia']]
/** قرارُ المالك (ج٤-٩): ترويساتُ الأمان على كلّ ردّ، ولو خرج في Laravel قبل وسيطها (419 و429) — بلا Vary */
const sealed = (ctx: HttpContext) => { for (const [k, x] of Object.entries(securityHeaders(ctx.request.secure(), ''))) ctx.response.header(k, x) }
export function secure(ctx: HttpContext) {
  for (const [k, x] of SECURE) ctx.response.header(k, x)
  if (ctx.request.secure()) ctx.response.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
}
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
  if (r instanceof Page) return showPage(ctx, v, r)
  if (r.stream && ctx.request.header('x-inertia')) return answer(ctx, v, X.back()) // ‎Middleware::onEmptyResponse‎ في Inertia: ملفٌّ لا يُعرض داخلها فيُرجَع
  const body = await bodyOf(r.body)
  head(ctx, r)
  const type = String(r.headers.get('content-type') ?? 'text/html')
  if (/^text\//i.test(type) && !/charset/i.test(type)) ctx.response.header('content-type', `${type}; charset=utf-8`) // ‎Response::prepare‎ في Symfony
  if (r.stream) ctx.response.header('content-disposition', disposition(r.stream.file))
  if (r.headers.get('content-type') === '') { secure(ctx) /* البثُّ لا يمرّ بـsealHeaders */; ctx.response.status(r.status).removeHeader('content-type'); return ctx.response.stream(Readable.from([body])) } // ملفٌّ لم يُعرف نوعُه: Laravel يرسله بلا نوع، و‎send‎ يخمّنه
  return ctx.response.status(r.status).send(Buffer.isBuffer(body) ? body : Buffer.from(s(body)))
}
/** جسمُ الإشعار كما يقرؤه ‎$request->input‎ من البايتات نفسها التي وُقّعت */
function rawInput(ctx: HttpContext, raw: { body: Buffer; contentType: string }): PhpArray {
  const url = ctx.request.request.url ?? '', at = url.indexOf('?'), type = raw.contentType
  const query = parseStr(at < 0 ? '' : url.slice(at + 1)), text = raw.body.toString('utf8')
  const json = /[/+]json/i.test(type)
  let body = new PhpArray(), files = new PhpArray()
  if (json) { let v: any; try { v = jsonDecode(text || '[]') } catch { v = null } body = isArr(v) ? v : v === null ? body : PhpArray.list([v]) }
  else if (/^application\/x-www-form-urlencoded/i.test(type)) body = parseStr(text)
  else if (/^multipart\/form-data/i.test(type)) { const b = /boundary="?([^";,]+)"?/i.exec(type)?.[1]; if (b) ({ fields: body, files } = parseMultipart(raw.body, b, { maxFile: 2 * 1024 * 1024, maxFiles: 20 })) }
  return requestAll({ method: ctx.request.method(), json, query, body, files })
}
const head = (ctx: HttpContext, r: any) => {
  if (!s(r.headers.get('content-security-policy')).includes('frame-ancestors')) ctx.response.header('X-Frame-Options', 'SAMEORIGIN')
  for (const [k, x] of r.headers.h) if (k !== 'location') ctx.response.header(k, s(x))
  for (const [n, x, minutes, http] of r.cookies ?? []) cookie(ctx, n, x, minutes, http)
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
export async function refused(ctx: HttpContext, e: any, locale: string, all: LaravelRequest): Promise<unknown> {
  ctx.response.header('cache-control', 'no-cache, private').header('X-Frame-Options', 'SAMEORIGIN')
  if (e instanceof HttpException) return sendError(ctx, locale, e.status as 404, e.message)
  if (e?.kind === 'Illuminate\\Database\\Eloquent\\ModelNotFoundException') return sendError(ctx, locale, 404, expectsJson((n) => ctx.request.header(n)) ? e.message : 'Not Found')
  if (e instanceof ValidationException) return all.invalid(new Invalid(e.bag.b, locale))
  if (!expectsJson((n) => ctx.request.header(n))) throw e
  ctx.logger.error({ err: e }, 'c16')
  return ctx.response.status(500).header('content-type', 'application/json').send('{"message":"Server Error"}')
}
