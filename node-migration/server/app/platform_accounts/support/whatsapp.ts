/**
 * C12 ← C16 — واتساب كما تراه المنصّة، من أصناف C16 المولَّدة من Laravel: ‎WhatsAppController::businessView‎ لصفحة الشركة، و‎CrmWhatsApp::line‎ لرقم المبيعات.
 * لا نقلَ هنا؛ وتقرأ على وصلة الطلب نفسها (لا وصلةَ ثانيةً من المجمع).
 */
import { laravelBase } from '../../t4/env.js'
import type { HttpContext } from '@adonisjs/core/http'
import type { Reply, Req } from '../http.js'
import type { P } from './ctx.js'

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
/** صفحةٌ يبنيها متحكّمُ Laravel المولَّد كما هو (الإعدادات، وسجلُّ المنصّة): خصائصُها ومعها عملتُها إن وضعها */
export const pageOf = (x: P, ctx: HttpContext, request: Req, cls: 'PageController' | 'ActivityController', method: string): Promise<Reply> => inside(x, async () => {
  const [{ reqOf }, { withCtx, ctx: now }, { json_encode }, C] = await Promise.all([import('../../t11/gen/serve.js'), import('../../t11/gen/runtime/ctx.js'), import('../../t11/gen/runtime/lib.js'), cls === 'PageController' ? import('../../t11/gen/generated/classes/PageController.js').then((m) => m.PageController) : import('../../t11/gen/generated/classes/ActivityController.js').then((m) => m.ActivityController)])
  const req = await reqOf(ctx, request, ctx.route!.name!), user = await (await import('../../t11/gen/generated/classes/User.js')).User.query().find(x.user!.id)
  const page = await withCtx({ ...now(), request: req, user } as any, async () => (new (C as any)())[method](req))
  return { page: page.page, props: JSON.parse(json_encode(page.props)), currency: false }
})
