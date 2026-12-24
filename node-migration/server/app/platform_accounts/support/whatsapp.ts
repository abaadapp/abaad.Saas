/**
 * C12 ← C16 — واتساب كما تراه المنصّة، من أصناف C16 المولَّدة من Laravel: ‎WhatsAppController::businessView‎ لصفحة الشركة، و‎CrmWhatsApp::line‎ لرقم المبيعات.
 * لا نقلَ هنا؛ وتقرأ على وصلة الطلب نفسها (لا وصلةَ ثانيةً من المجمع).
 */
import { laravelBase } from '../../t4/env.js'
import type { HttpContext } from '@adonisjs/core/http'
import { ValidationException as Invalid } from '../../core/validation/index.js'
import { K as WEBSITE } from '../../website/constants.js'
import { stampLive } from '../../settings/activity.js'
import type { Reply, Req } from '../http.js'
import type { P } from './ctx.js'

const QUIET = new Set(WEBSITE.LiveStamp.QUIET as string[])
const LOUD = new Set(WEBSITE.LiveStamp.GLOBAL_LOUD as string[])
/** الأصنافُ ثقيلة: تُحمَّل عند أوّل حاجة */
async function inside<T>(x: P, work: () => Promise<T>, more: Record<string, any> = {}): Promise<T> {
  await import('../../t11/gen/runtime/index.js') // أوّلًا: دائرةُ conf ← config المولَّد ← index
  await import('../../t11/gen/generated/models.js')
  const [{ withCtx }, { Req }] = await Promise.all([import('../../t11/gen/runtime/ctx.js'), import('../../t11/gen/runtime/request.js')])
  return withCtx({ db: x.own, tx: x.inTx, locale: x.locale, user: null, request: new Req(), baseUrl: laravelBase, wrote: new Set(), after: [], session: new Map(), ...more }, work)
}
// باسمه في Laravel لا باسم ملفّه المولَّد: الاسمُ يتبدّل متى دخل المولَّدَ متحكّمٌ يشاركه الاسم
export const whatsappView = (x: P, businessId: any): Promise<any> => inside(x, async () => {
  const [{ classOf }, { toJs }] = await Promise.all([import('../../t11/gen/runtime/eloquent.js'), import('../../t11/gen/runtime/core.js')])
  const business = await (classOf('App\\Models\\Business') as any).query().find(businessId)
  return toJs(await (classOf('App\\Http\\Controllers\\SuperAdmin\\WhatsAppController') as any).businessView(business))
})
/** أللمنصّة رقمٌ تراسل منه؟ */
export const hasSalesLine = (x: P): Promise<boolean> => inside(x, async () => (await (await import('../../t11/gen/generated/classes/CrmWhatsApp.js')).CrmWhatsApp.line()) !== null)
const CONTROLLERS = {
  PageController: () => import('../../t11/gen/generated/classes/PageController.js').then((m) => m.PageController),
  ActivityController: () => import('../../t11/gen/generated/classes/ActivityController.js').then((m) => m.ActivityController),
  DemoController: () => import('../../t11/gen/generated/classes/DemoController.js').then((m) => m.DemoController),
}
/** فعلُ متحكّمٍ مولَّدٍ كما هو (الإعدادات، وسجلُّ المنصّة، والعرضُ التجريبيّ): صفحتُه بعملتها، أو عودتُه بوميضها وأخطائها */
export const act = (x: P, ctx: HttpContext, request: Req, cls: keyof typeof CONTROLLERS, method: string, ...params: any[]): Promise<Reply> => inside(x, async () => {
  const [{ reqOf }, { withCtx, ctx: now }, { json_encode }, { toJs }, { Page, Redirect, ValidationException }, { User }, C] = await Promise.all([import('../../t11/gen/serve.js'), import('../../t11/gen/runtime/ctx.js'), import('../../t11/gen/runtime/lib.js'), import('../../t11/gen/runtime/core.js'), import('../../t11/gen/runtime/ext.js'), import('../../t11/gen/generated/classes/User.js'), CONTROLLERS[cls]()])
  const req = await reqOf(ctx, request, ctx.route!.name!), user = await User.query().find(x.user!.id), shops = new Set<number>()
  // ‎LiveStamp::observe‎: الختمُ لمتجر القارئ ساعةَ الكتابة (بذرُ السنة يكتب باسم صاحب المتجر)، وللمنصّة إن كان الجدولُ يراه الجميع
  const wrote = new (class extends Set<string> {
    override add(table: string) {
      const shop = Number(now().user?.getAttribute('business_id') ?? 0)
      if (shop && !QUIET.has(table)) shops.add(shop)
      else if (!shop && LOUD.has(table)) x.heard()
      return super.add(table)
    }
  })()
  try {
    const r = await withCtx({ ...now(), request: req, user, wrote } as any, async () => (new (C as any)())[method](...((C as any).sig[method].includes('*request') ? [req] : []), ...params))
    if (r instanceof Page) return { page: r.page, props: JSON.parse(json_encode(r.props)), currency: false }
    if (!(r instanceof Redirect) || !r.isBack) throw new Error(`${cls}::${method}: unexpected reply`)
    return { back: true, flash: Object.fromEntries([...r.flash].map(([k, v]) => [k, toJs(v)])), ...(r.errors ? { errors: Object.fromEntries([...r.errors].map(([k, v]) => [String(k), [toJs(v)].flat()])) as Record<string, string[]> } : {}) }
  } catch (e) {
    if (e instanceof ValidationException) throw new Invalid(e.bag.b, x.locale)
    throw e
  } finally {
    for (const shop of shops) await stampLive(x.plain, shop)
  }
})
