/**
 * C12 ← C16 — واتساب كما تراه المنصّة، من أصناف C16 المولَّدة من Laravel: ‎WhatsAppController::businessView‎ لصفحة الشركة، و‎CrmWhatsApp::line‎ لرقم المبيعات.
 * لا نقلَ هنا؛ وتقرأ على وصلة الطلب نفسها (لا وصلةَ ثانيةً من المجمع).
 */
import { laravelBase } from '../../t4/env.js'
import type { P } from './ctx.js'

/** الأصنافُ ثقيلة: تُحمَّل عند أوّل حاجة */
async function inside<T>(x: P, work: () => Promise<T>): Promise<T> {
  await import('../../t11/gen/runtime/index.js') // أوّلًا: دائرةُ conf ← config المولَّد ← index
  await import('../../t11/gen/generated/models.js')
  const [{ withCtx }, { Req }] = await Promise.all([import('../../t11/gen/runtime/ctx.js'), import('../../t11/gen/runtime/request.js')])
  return withCtx({ db: x.own, tx: x.inTx, locale: x.locale, user: null, request: new Req(), baseUrl: laravelBase, wrote: new Set(), after: [], session: new Map() }, work)
}
// باسمه في Laravel لا باسم ملفّه المولَّد: الاسمُ يتبدّل متى دخل المولَّدَ متحكّمٌ يشاركه الاسم
export const whatsappView = (x: P, businessId: any): Promise<any> => inside(x, async () => {
  const [{ classOf }, { toJs }] = await Promise.all([import('../../t11/gen/runtime/eloquent.js'), import('../../t11/gen/runtime/core.js')])
  const business = await (classOf('App\\Models\\Business') as any).query().find(businessId)
  return toJs(await (classOf('App\\Http\\Controllers\\SuperAdmin\\WhatsAppController') as any).businessView(business))
})
/** أللمنصّة رقمٌ تراسل منه؟ */
export const hasSalesLine = (x: P): Promise<boolean> => inside(x, async () => (await (await import('../../t11/gen/generated/classes/CrmWhatsApp.js')).CrmWhatsApp.line()) !== null)
