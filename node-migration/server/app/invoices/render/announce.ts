/** C6 — رسالةُ واتساب التي يقرّرها سدادُ فاتورة: صفُّها في whatsapp_messages ومهمّتُها في jobs، من ‎WhatsAppAutomation‎ المولَّد وعلى اتّصال المنادي. لا إرسالَ من هنا */
import { env } from '../../console/ctx.js'
import { withCtx } from '../../pdf/runtime/ctx.js'
import { CustomerPaymentLink } from '../generated/classes/CustomerPaymentLink.js'
import { WhatsAppAutomation } from '../generated/classes/WhatsAppAutomation.js'
import type { Api } from '../kit.js'
import './bridge.js'

/** ‎jobs‎ وحده يُكتب هنا: على غيره (sync يرسل في الطلب نفسِه) يُردّ الطلبُ قبل المال لا بعده */
export const queues = (): boolean => env('QUEUE_CONNECTION', 'database') === 'database'
/** داخل معاملة المنادي وعلى اتّصال طلبه (‎opt.db‎): ما يكتبه المولَّد نقاطُ حفظٍ فيها */
const within = ({ x, c, request }: Api, work: () => Promise<unknown>): Promise<void> =>
  x.tx(async () => void (await withCtx({ db: request.opt.db as any, tx: true, locale: c.locale, baseUrl: '' }, work)))
/** ‎handlePaidLink‎ — في معاملة التحصيل نفسِها */
export const paidLink = (a: Api, linkId: number): Promise<void> => within(a, async () => WhatsAppAutomation.handlePaidLink(await CustomerPaymentLink.query().find(linkId)))
/** ‎handlePreparation‎ — بعد تثبيت ظهور المهمّة على اللوحة */
export const announce = (a: Api, bid: number, prepId: number, from: string | null, to: string): Promise<void> => within(a, () => WhatsAppAutomation.handlePreparation(bid, prepId, from, to))
