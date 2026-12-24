/** C16 (عن C9 front/admin.ts) — مساراتُ اللوحة: سلسلةُ التاجر عند C4 كما هي، والمتحكّمُ مولَّدٌ من Laravel (t11/gen/generated)، وردُّه إلى ردّها */
import './runtime/index.js' // أوّلًا: دائرةُ conf ← config المولَّد ← index
import './generated/models.js'
import { ValidationException as Invalid } from '../../core/validation/index.js'
import { readFileSync } from 'node:fs'
import app from '@adonisjs/core/services/app'
import { Abort, authProps, type Ctx, type Handler, type Reply, userOf } from '../../settings/http.js'
import { featureMap, loadShop } from '../../settings/business.js'
import { parseStr as normalQuery } from '../../settings/php.js'
import { amendSession } from '../../settings/session.js'
import { translations } from '../../t5/lang.js'
import { tableFor } from '../../t4/route_groups.js'
import { localeFor } from '../../controllers/t4_controller.js'
import type { Visit } from '../../website/front/session.js'
import type { HttpContext } from '@adonisjs/core/http'
import { row } from '../../website/base.js'
import { toJs } from './runtime/core.js'
import { withCtx } from './runtime/ctx.js'
import { Page, Redirect, ValidationException } from './runtime/ext.js'
import { HttpException, Response, View } from './runtime/facades.js'
import { json_encode } from './runtime/lib.js'
import { answer, bind, context, injected, reqOf } from './serve.js'
import { classOf } from './runtime/eloquent.js'
import { K } from '../../website/constants.js'

/** كُتب الردُّ (صفحةُ HTML) على ctx.response: لا شيءَ يُرسَل بعده */
export class Sent extends Error {}
/** ما كتبه الطلبُ من جداول: مديرُ المنصّة لا متجرَ له، فختمُه بها لا بـ‎c.wrote‎ */
export const wrote = new WeakMap<object, Set<string>>()
const QUIET = new Set(K.LiveStamp.QUIET as string[])
export const generated = (cls: string, method: string, params: string[] = []): Handler => async (c: Ctx, request) => {
  const http = c.http
  const req = await reqOf(http, request, http.route!.name!)
  const x = context(http, req, { locale: c.locale, user: await row('select * from users where id = $1', [c.user.id]), session: c.session })
  try {
    return await withCtx(x, async (): Promise<Reply> => {
      const r = await new (classOf(cls))()[method](...injected(cls, method, req, await bind(cls, method, params.map((p) => http.params[p]))))
      if (r instanceof Page) return { page: r.page, props: JSON.parse(json_encode(r.props)) }
      if (r instanceof Redirect) {
        const flash = Object.fromEntries([...r.flash].map(([k, v]) => [k, toJs(v)]))
        const errors = r.errors ? Object.fromEntries([...r.errors].map(([k, v]) => [String(k), [toJs(v)].flat()])) : undefined
        return r.isBack ? { back: true, flash, ...(errors ? { errors, ...(r.input ? {} : { input: false as const }) } : {}) } : { to: r.getTargetUrl(), flash: { ...flash, ...(errors ? { errors: { default: { format: ':message', messages: errors } } } : {}) } }
      }
      if (r instanceof Response && !(r.body instanceof View) && !r.stream && /json/.test(String(r.headers.get('content-type')))) return { json: JSON.parse(String(r.body)), status: r.status }
      await answer(http, null, r)
      throw new Sent()
    })
  } catch (e: any) {
    if (e instanceof ValidationException) throw new Invalid(e.bag.b, x.locale)
    if (e instanceof HttpException) throw new Abort(e.status, e.message)
    if (e?.kind === 'Illuminate\\Database\\Eloquent\\ModelNotFoundException') throw Object.assign(new Abort(404, 'Not Found'), { missing: e.message })
    throw e
  } finally {
    if ([...x.wrote!].some((t) => !QUIET.has(t))) c.wrote = true
    wrote.set(c, x.wrote!)
  }
}

// ───── صفحةُ Inertia في بابٍ عامّ (ربطُ العميل) — عن C10 shell/web.ts › render
const ziggyFn = readFileSync(app.makePath('resources/vendor-ziggy/route.umd.js'), 'utf8')
const GUEST = { auth: null, context: null, posCashier: null, reportPages: null, notifications: null, supportBadge: 0, crmBadge: 0, crmLeadsBadge: 0, whatsappInboxBadge: 0, liveStamp: null }
const first = (bag: any) => Object.fromEntries(Object.entries(bag?.messages ?? {}).map(([k, v]) => [k, (v as string[])[0]]))
/** RouteGroups: مجلّدُ الصفحة، و`Auth` للزائر — ومديرُ المنصّة وجلسةُ الدعم يأخذان الجدولَ كلَّه */
export async function showPage(ctx: HttpContext, v: Visit | null, r: Page): Promise<unknown> {
  const session = v?.session ?? {}
  const row = v?.user ?? null
  const locale = await localeFor(row, session)
  const shop = row ? await loadShop(row.business_id === null ? null : Number(row.business_id)) : null
  const user = row ? userOf({ ...row, business: shop?.business ?? null } as any, shop) : null
  const supporting = Object.hasOwn(session, 'impersonator_id')
  const group = user?.role === 'super_admin' || supporting ? 'all' : 'guest'
  const base = `${ctx.request.protocol()}://${ctx.request.host()}`
  const bags = session.errors ?? {}
  const errorBag = ctx.request.header('x-inertia-error-bag')
  // ‎fullUrl()‎ كما يعيد Symfony كتابتَه: المفاتيحُ مرتّبةٌ ومرمَّزة
  const [path, qs] = [ctx.request.url(), normalQuery((ctx.request.request.url ?? '').split('?').slice(1).join('?'))]
  const url = qs ? `${path}?${qs}` : path
  ;(ctx.request as any).url = (full?: boolean) => (full ? url : path)
  ;(ctx as any).t4 = {
    ...(user && { auth: { ...authProps(user, supporting, locale), impersonationLimit: null, planFeatures: featureMap(shop ?? null) } }),
    translations: translations(locale),
    flash: {
      toast: session.toast ?? null, status: session.status ?? null, password: session.issued_password ?? null, uploaded: session.uploaded ?? null, uploaded_meta: session.uploaded_meta ?? null,
      websiteConfirmed: session.website_confirmed ?? null, paymentLink: session.paymentLink ?? null, whatsappClientLink: session.whatsappClientLink ?? null, paymentLinkIssued: Boolean(session.paymentLinkIssued),
    },
    csrf: session._token ?? null,
    errors: bags.default ? (errorBag ? { [errorBag]: first(bags.default) } : first(bags.default)) : Object.fromEntries(Object.entries(bags).map(([k, b]) => [k, first(b)])),
    locale, dir: locale === 'en' ? 'ltr' : 'rtl',
  }
  for (const [k, x] of r.headers.h) ctx.response.header(k, String(x))
  ctx.response.header('X-Frame-Options', 'SAMEORIGIN')
  const inertia = session.inertia ?? {}
  if (v && inertia.clear_history) { // كما في سلسلة C4: مرّةً بعد الدخول
    const { clear_history: _, ...rest } = inertia
    ctx.inertia.clearHistory()
    await amendSession(v.sid, { put: { inertia: Object.keys(rest).length ? rest : [] } })
  }
  const out = await ctx.inertia.render(r.page as any, { ...(user ? {} : GUEST), ...JSON.parse(json_encode(r.props)) } as any, { locale, csrfToken: session._token ?? '', routeGroup: group, ziggyJson: JSON.stringify(tableFor(group, base)), ziggyFn })
  if (typeof out === 'object') ctx.response.header('content-type', 'application/json') // Laravel بلا charset، وAdonis يزيدها
  return ctx.response.send(out as any)
}
