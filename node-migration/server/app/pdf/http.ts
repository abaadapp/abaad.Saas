/**
 * C15 — مساراتُ الورق: حارسُ التاجر المشترك (reports/http.ts ← t4)، ثمّ فعلُ المتحكّم المولَّد كما هو في سياقه، ثمّ المحرّك.
 * الكتابةُ الوحيدة ما يكتبه الفعلُ نفسُه في Laravel (سجلُّ النشاط ورمزُ الرابط العامّ)، وبعدها ختمُ المتجر الحيّ إن كُتب شيء.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, laravelBase } from '../t4/env.js'
import { enforce, open, type Entered } from '../reports/http.js'
import { Abort } from '../reports/php.js'
import { stampLive } from '../settings/activity.js'
import './generated/models.js'
import { CheckPlanFeature } from './generated/classes/CheckPlanFeature.js'
import { TenantExportGuard } from './generated/classes/TenantExportGuard.js'
import { User } from './generated/classes/User.js'
import { EngineBusy, PdfEngine } from './engine/engine.js'
import { mergePdf } from './engine/merge.js'
import { setEngine } from './native/pdf.js'
import { fromJs, PhpError, s } from './runtime/core.js'
import { ctx, withCtx, type Ctx } from './runtime/ctx.js'
import { HttpException, View } from './runtime/facades.js'
import { Req } from './runtime/request.js'

let engine: PdfEngine | null = null
export const pdfEngine = () =>
  (engine ??= new PdfEngine({
    parallel: Number(process.env.ABAAD_PDF_PARALLEL ?? 2),
    queue: Number(process.env.ABAAD_PDF_QUEUE ?? 20),
    args: process.env.ABAAD_PDF_NO_SANDBOX === '1' ? ['--no-sandbox'] : [],
  }))
setEngine((job) => pdfEngine().render(job), mergePdf)

/** أخطاءُ PHP ← رموزُ HTTP كما في معالج استثناءات Laravel */
function asAbort(e: unknown): unknown {
  if (e instanceof HttpException) return new Abort(e.status, e.message)
  if (e instanceof PhpError && e.kind.endsWith('ModelNotFoundException')) return new Abort(404)
  if (e instanceof EngineBusy) return new Abort(503, 'الطباعة مزدحمة الآن، أعد المحاولة بعد لحظات.')
  return e
}
export type Args = (ctx: HttpContext, req: Req) => any[]
/** يشغّل فعلًا مولَّدًا ويرسل ردَّه */
export async function perform(http: HttpContext, e: Entered, controller: () => Promise<any>, method: string, args: Args) {
  const req = new Req(fromJs(e.query), {}, http.request.url(), http.request.ip(), http.params, http.route?.name ?? null, http.request.headers())
  // تسجيلُ كتابةٍ: مستمعُ DB::listen في Laravel، وهنا على الوصلة نفسها
  let wrote = false
  const watch = (on: { query: (...a: any[]) => any }) => (q: any, ...r: any[]) => {
    if (/^\s*(insert|update|delete)\b/i.test(typeof q === 'string' ? q : q.text)) wrote = true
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
      ctx().user = c.user = await User.query().find(e.user.id)
      const C = await controller()
      return new C()[method](...args(http, req))
    })
    const out = http.response.status(res.getStatusCode())
    for (const [k, v] of res.headers.h) out.header(k, s(v))
    let body = res.getContent()
    if (body instanceof View) body = await withCtx(c, () => body.render())
    return out.send(Buffer.isBuffer(body) ? body : Buffer.from(s(body)))
  } catch (err) {
    throw asAbort(err)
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
