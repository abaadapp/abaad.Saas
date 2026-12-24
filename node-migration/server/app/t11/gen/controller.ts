/** C16 — متحكّمُ مسارات واتساب وإنستقرام (start/routes_c16.ts): كلُّ مسارٍ يناديه متحكّمُه المولَّد من Laravel، خلف سلسلته كما في المانيفست */
import type { HttpContext } from '@adonisjs/core/http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Abort, merchant, routeUrl, type Handler } from '../../settings/http.js'
import * as P from '../../settings/permissions.js'
import { resolveLaravelAuth } from '../../t4/session.js'
import { touchAndAge } from '../../t4/session_write.js'
import { pocRoot } from '../../t4/env.js'
import { planned } from '../../website/base.js'
import { throttled } from '../../website/throttle.js'
import { generated, Sent } from './admin.js'
import { injected, secure, serve } from './serve.js'

type Entry = { method: string; name: string; action: string; middleware_resolved: string[]; parameters: { name: string }[] }
const byName = new Map((JSON.parse(readFileSync(resolve(pocRoot, 'manifest/routes.json'), 'utf8')).routes as Entry[]).filter((e) => e.name).map((e) => [e.name, e]))
const of = (ctx: HttpContext) => { const e = byName.get(ctx.route!.name!)!; const [cls, method] = e.action.split('@'); return { e, cls, method, params: e.parameters.map((p) => p.name) } }

/**
 * ‎CheckAbility‎ لمسارات الصندوق: صلاحيّتُها فعلٌ (‎Permissions::routeAction‎) لا قسم، و‎refusal()‎ في C4 لا تعرف إلّا القسم.
 * فتُطلب السلسلةُ حتى ‎auth‎ ويُستكمل ما بعدها هنا بترتيب Laravel: business ← panel ← ability.
 */
const entering = (handler: Handler): Handler => async (c, request) => {
  if (!c.user.business_id) {
    if (c.user.role !== 'super_admin') throw new Abort(403, c.t('حسابك غير مرتبط بأي متجر.'))
    return { to: routeUrl('super-admin.dashboard'), flash: { toast: { msg: c.t('لوحة النشاط تخصّ متجرًا بعينه — ادخل إليه من صفحة الشركات.'), type: 'info' } } }
  }
  if (!P.entersPanel(c.user)) throw new Abort(403, c.t('ليس لديك صلاحية الوصول إلى هذه الصفحة.'))
  if (!P.may(c.user, P.routeAction(c.http.route!.name!)!)) throw new Abort(403, c.t('ليس لديك صلاحية لهذا الإجراء.'))
  return handler(c, request)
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
  const f = session._flash ?? {}
  const url = `${ctx.request.protocol()}://${ctx.request.host()}${ctx.request.url(true)}`
  await touchAndAge(sid, (f.old ?? []).length > 0 || (f.new ?? []).length > 0, ctx.request.method() === 'GET' && !ctx.request.ajax() ? { url, route: ctx.route!.name! } : null)
}

/** نوعُ المحتوى كما يكتبه Laravel: JSON بلا charset، والتحويلُ صفحةُ HTML — السلسلةُ المشتركة تتركهما لـAdonis */
function typedAs(ctx: HttpContext, out: unknown) {
  if (ctx.response.getHeader('content-type')) return
  const body = ctx.response.content?.[0] ?? out, status = ctx.response.getStatus()
  if (status >= 300 && status < 400) ctx.response.header('content-type', 'text/html; charset=utf-8')
  else if (body && typeof body === 'object' && !(body instanceof Uint8Array)) ctx.response.header('content-type', 'application/json')
}

export default class C16Controller {
  /** مسارُ تاجر: throttle ← السلسلة ← الباقة و`may:` ← المتحكّم */
  async panel(ctx: HttpContext) {
    const { e, cls, method, params } = of(ctx)
    const mays = e.middleware_resolved.filter((m) => m.startsWith('may:')).map((m) => m.slice(4))
    const go = planned(allowed(mays, generated(cls, method, params)))
    secure(ctx) // السلسلةُ المشتركة لا تكتب ترويساتِ الأمان (PROGRESS §7)
    ctx.response.header('X-Frame-Options', 'SAMEORIGIN').header('Cache-Control', 'no-cache, private')
    let ran = false
    const out = await throttled(ctx, () => {
      ran = true
      return (P.routeAction(e.name) === null ? merchant(ctx, go) : merchant(ctx, entering(go), 'auth')).catch((err) => { if (!(err instanceof Sent)) throw err })
    })
    if (!ran) await limited(ctx)
    typedAs(ctx, out)
    // الضيفُ يردّه Authenticate قبل أن يبلغ الردُّ وسيطَ الأمان: بلا ترويساته
    if ([302, 401].includes(ctx.response.getStatus()) && !(await resolveLaravelAuth(ctx.request.header('cookie'))).user) for (const h of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Vary', 'Strict-Transport-Security']) ctx.response.removeHeader(h)
    return out
  }
  /** بابٌ عامّ: إشعاراتُ Meta وصفحاتُ الزائر */
  async open(ctx: HttpContext) {
    const { e, cls, method, params } = of(ctx)
    return serve(ctx, { cls, method, route: e.name, middleware: e.middleware_resolved, args: (r) => injected(cls, method, r, params.map((p) => ctx.params[p])) })
  }
}
