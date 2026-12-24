/** C6 — ما للبوتيك في فاتورةٍ حُصّلت أو أُلغي تحصيلُها: ‎BoutiqueInvoiceDues::syncPayment‎ المولَّدة على اتّصال التحصيل وفي معاملته. لا تُنادى حيث لا قطعةَ */
import { ctx, withCtx } from '../../pdf/runtime/ctx.js'
import { holdsBoutique } from '../boutique.js'
import { BoutiqueInvoiceDues } from '../generated/classes/BoutiqueInvoiceDues.js'
import { CustomerPayment } from '../generated/classes/CustomerPayment.js'
import { User } from '../generated/classes/User.js'
import type { Api } from '../kit.js'
import { inputOf } from './bridge.js'

export async function syncDues({ x, c, request }: Api, paymentId: number, invoiceIds: number[]): Promise<void> {
  if (!invoiceIds.length || !(await holdsBoutique(x, invoiceIds))) return
  await x.tx(async () =>
    void (await withCtx({ db: request.opt.db as any, tx: true, locale: c.locale, baseUrl: '', request: inputOf(c.http, request) }, async () => {
      if (c.user.id !== null) ctx().user = await User.query().find(c.user.id)
      return BoutiqueInvoiceDues.syncPayment(await CustomerPayment.query().find(paymentId))
    })))
}
