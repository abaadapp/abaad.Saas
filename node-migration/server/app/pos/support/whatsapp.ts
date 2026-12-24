/**
 * C5 — رسالةُ «استلمنا طلبك» لبيعةٍ مجدولة: OrderObserver::created ← SendWhatsAppOnOrderStatus ← WhatsAppAutomation::handle (مولَّدةٌ في C16).
 * بعد تثبيت البيعة (DB::afterCommit) وعلى اتّصال الطلب: صفٌّ في whatsapp_messages ومهمّةٌ في jobs، ولا نداءَ يخرج من هنا.
 */
import { env } from '../../console/ctx.js'
import { NotPorted } from '../../t3/sale.js'
import { laravelBase } from '../../t4/env.js'
import type { Ctx } from '../http.js'
import type { Row, Work } from './work.js'

type Events = { forBusinessTransition(bid: number, from: string | null, to: string): string | null }
/** المحرّكُ المولَّد يُحمَّل مع أوّل طلبٍ مجدول لا مع الصندوق */
const engine = async () => {
  await import('../../t11/gen/jobs.js')
  const [{ withCtx }, { classOf }, { Req }] = await Promise.all([import('../../t11/gen/runtime/ctx.js'), import('../../t11/gen/runtime/eloquent.js'), import('../../t11/gen/runtime/request.js')])
  return { withCtx, classOf, Req }
}
/** على غير طابور القاعدة ترسل Laravel في الطلب نفسه: يُردّ قبل أن يُكتب مال */
export function assertQueues(c: Ctx): void {
  if (c.shop.business.whatsapp_enabled && env('QUEUE_CONNECTION', 'database') !== 'database') throw new NotPorted('WhatsAppAutomation::handle: طلبٌ مجدولٌ على طابورٍ غير database')
}
/** لا تُسقط بيعةً كُتبت: ما يتعطّل هنا يُسجَّل (‎WhatsAppAutomation::handle‎ يلتقط كلَّ شيءٍ ويُبلّغ) */
export async function announce(x: Work, c: Ctx, order: Row): Promise<void> {
  const { withCtx, classOf, Req } = await engine()
  const after: (() => any)[] = [], base = { db: x.conn, locale: c.locale, user: null, request: new Req(), baseUrl: laravelBase.replace(/\/+$/, ''), wrote: new Set<string>(), session: new Map() }
  try {
    // ما يكتبه المولَّد نقاطُ حفظٍ في معاملةٍ واحدة على اتّصال الطلب: معاملتُه هو تأخذ اتّصالًا ثانيًا من المجمع
    await x.tx(() => withCtx({ ...base, tx: true, after }, async () => {
      const event = (classOf('App\\Support\\WhatsAppEvent') as unknown as Events).forBusinessTransition(c.bid, null, order.status)
      if (event !== null) await (classOf('App\\Support\\WhatsAppAutomation') as any).handle(await (classOf('App\\Models\\Order') as any).query().find(order.id), event)
    }))
    await withCtx({ ...base, tx: false, after: [] }, async () => { for (const f of after) await f() })
  } catch (e) { x.report(e, { order: order.id }) }
}
