/**
 * C15 — مساراتُ الورق: حارسُ التاجر المشترك (reports/http.ts ← t4)، ثمّ فعلُ المتحكّم المولَّد كما هو في سياقه، ثمّ المحرّك.
 * الكتابةُ الوحيدة ما يكتبه الفعلُ نفسُه في Laravel (سجلُّ النشاط ورمزُ الرابط العامّ)، وبعدها ختمُ المتجر الحيّ إن كُتب شيء.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { localeFor } from '../controllers/t4_controller.js'
import { abortPage, platformGuard, type Kind } from '../t12/guard.js'
import { appKey, db, laravelBase } from '../t4/env.js'
import { decryptLaravelCookie } from '../t4/laravel_cookie.js'
import { resolveLaravelAuth } from '../t4/session.js'
import { enforce, open, queryOf, type Entered } from '../reports/http.js'
import { Abort } from '../reports/php.js'
import { stampLive } from '../settings/activity.js'
import './generated/models.js'
import { CheckPlanFeature } from './generated/classes/CheckPlanFeature.js'
import { TenantExportGuard } from './generated/classes/TenantExportGuard.js'
import { User } from './generated/classes/User.js'
import { EngineBusy, PdfEngine } from './engine/engine.js'
import { mergePdf } from './engine/merge.js'
import { setEngine } from './native/pdf.js'
import { LiveStamp } from './generated/classes/LiveStamp.js'
import { throttled } from './throttle.js'
import { fromJs, PhpError, s } from './runtime/core.js'
import { ctx, withCtx, type Ctx } from './runtime/ctx.js'
import { HttpException, View } from './runtime/facades.js'
import { Req } from './runtime/request.js'

let engine: PdfEngine | null = null
export const pdfEngine = () =>
  (engine ??= new PdfEngine({
    parallel: Number(process.env.ABAAD_PDF_PARALLEL ?? 2),
    queue: Number(process.env.ABAAD_PDF_QUEUE ?? 20),
    // متصفّحٌ لا يُطبع به يُغلق فتعود ذاكرتُه؛ والورقةُ التالية تدفع إقلاعَه (0 = يبقى)
    idleMs: Number(process.env.ABAAD_PDF_IDLE_MS ?? 0),
    args: process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [],
  }))
setEngine((job) => pdfEngine().render(job), mergePdf)

const wantsJson = (http: HttpContext) => /\/(?:[^,;]*\+)?json/i.test((http.request.header('accept') ?? '').split(',')[0])
/** أخطاءُ PHP ← رموزُ HTTP كما في معالج استثناءات Laravel */
function asAbort(http: HttpContext, e: unknown): unknown {
  if (e instanceof HttpException) return new Abort(e.status, e.message)
  if (e instanceof PhpError && e.kind.endsWith('ModelNotFoundException')) return new Abort(404, wantsJson(http) ? e.message : '')
  if (e instanceof EngineBusy) return new Abort(503, 'الطباعة مزدحمة الآن، أعد المحاولة بعد لحظات.')
  return e
}
export type Args = (ctx: HttpContext, req: Req) => any[]
/** يشغّل فعلًا مولَّدًا ويرسل ردَّه */
/** من يقرأ: المستخدم (أو زائر)، وجلستُه، ومتجرُه (0 = بلا متجر)، ولغتُه */
export type Reader = { user: Record<string, any> | null; session: Record<string, any>; query: Entered['query']; c: { bid: number; locale: string }; cookies?: Record<string, string> }
export async function perform(http: HttpContext, e: Reader, controller: () => Promise<any>, method: string, args: Args) {
  const req = new Req(fromJs(e.query), e.cookies ?? {}, http.request.url(), http.request.ip(), http.params, http.route?.name ?? null, http.request.headers())
  // نظيرُ LiveStamp::observe (DB::listen): جدولٌ هادئٌ لا يحرّك الختم، وبلا متجرٍ لا يحرّكه إلّا ما يمسّ رقمًا
  let wrote = false
  const watch = (on: { query: (...a: any[]) => any }) => (q: any, ...r: any[]) => {
    const table = LiveStamp.writtenTable(typeof q === 'string' ? q : q.text)
    if (table && !LiveStamp.QUIET.vals().includes(table) && (e.c.bid || LiveStamp.GLOBAL_LOUD.vals().includes(table))) wrote = true
    return on.query(q, ...r)
  }
  const spy = {
    query: watch(db as any),
    connect: async () => {
      const client = await db.connect()
      return { query: watch(client as any), release: () => client.release() }
    },
  }
  const c: Ctx = { db: spy as any, locale: e.c.locale, baseUrl: `${http.request.protocol()}://${http.request.host()}`, request: req, session: new Map(Object.entries(e.session).map(([k, v]) => [k, fromJs(v)])) }
  try {
    const res = await withCtx(c, async () => {
      ctx().user = c.user = e.user ? await User.query().find(e.user.id) : null
      const C = await controller()
      return new C()[method](...args(http, req))
    })
    const out = http.response.status(res.getStatusCode())
    for (const [k, v] of res.headers.h) out.header(k, s(v))
    let body = res.getContent()
    if (body instanceof View) body = await withCtx(c, () => body.render())
    return out.send(Buffer.isBuffer(body) ? body : Buffer.from(s(body)))
  } catch (err) {
    throw asAbort(http, err)
  } finally {
    if (wrote) await stampLive(db, e.c.bid)
  }
}
/** مسارٌ في لوحة التاجر. رقمُ النشاط في الرابط: شرطٌ في ملفّات القوائم، ويُفحص إن حُمل في المستندات (TenantExportGuard::policyFor) */
export const admin = (name: string, controller: () => Promise<any>, method: string, args: Args = () => []) => async (http: HttpContext) => {
  const policy = TenantExportGuard.policyFor(name)
  const raw = http.request.qs().expected_business_id
  const guarded = policy === 'required' || (policy === 'documents' && raw !== undefined && raw !== null && raw !== '')
  return open(http, name, { export: guarded }, async (e) => {
    const feature = await withCtx({ db, locale: e.c.locale, baseUrl: laravelBase }, async () => {
      const f = CheckPlanFeature.featureFor(name)
      return f !== null && !CheckPlanFeature.isOpenExport(name, http.params.report ?? null) ? s(f) : null
    })
    if (feature) await enforce(e, feature)
    return perform(http, e, controller, method, args)
  })
}

/** ‎expectsJson‎ يُردّ JSON، وغيرُه صفحةُ خطأ Laravel نفسُها */
const refused = (http: HttpContext, err: unknown) => {
  if (!(err instanceof Abort)) throw err
  if (wantsJson(http))
    return http.response.status(err.status).header('content-type', 'application/json').send(JSON.stringify({ message: err.message }))
  return abortPage(http, err.status, err.message)
}
/** مسارٌ في لوحة المنصّة: حارسُ T12 */
export const platform = (name: string, kind: Kind, controller: () => Promise<any>, method: string, args: Args = () => []) => async (http: HttpContext) => {
  const g: any = await platformGuard(http, name, kind)
  if ('stop' in g) return g.stop
  try {
    return await perform(http, { user: g.user, session: g.session, query: queryOf(http), c: { bid: Number(g.user.business_id ?? 0), locale: await localeFor(g.user, g.session) } }, controller, method, args)
  } catch (err) {
    return refused(http, err)
  }
}
/** رابطٌ عامّ برمز: لا دخول، وعدّادٌ لكلّ عنوان. ولا تُنشأ جلسةٌ لزائرٍ ينزّل ملفًّا */
export const shared = (max: number, prefix: string, controller: () => Promise<any>, method: string, args: Args, cookies: string[] = []) => async (http: HttpContext) => {
  const a = await resolveLaravelAuth(http.request.header('cookie'))
  if (await throttled(http, a.user?.id, max, prefix)) return
  const plain = Object.fromEntries(cookies.map((n) => [n, decryptLaravelCookie(n, a.cookies[n], appKey)]).filter(([, v]) => v !== null))
  try {
    return await perform(http, { user: a.user, session: a.session, query: queryOf(http), cookies: plain, c: { bid: Number(a.user?.business_id ?? 0), locale: await localeFor(a.user, a.session) } }, controller, method, args)
  } catch (err) {
    return refused(http, err)
  }
}
