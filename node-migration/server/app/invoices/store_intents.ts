/**
 * C6 — إشعارُ Paymob لدفعة متجرٍ إلكترونيّ: ‎Store\PaymobController::callback‎ حين يحمل مرجعَ نيّة (‎StorePaymentIntent‎). ما بعد ثبوت المال (إنشاءُ الطلب وحجزُ الكوبون) من نقل C9 (`website/front/generated`).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { strLimit } from '../console/support/str.js'
import { LaravelRequest } from '../core/validation/index.js'
import { context, reqOf, stamp } from '../website/front/serve.js'
import { CouponLimits } from '../website/front/generated/classes/CouponLimits.js'
import { IntentRefunds } from '../website/front/generated/classes/IntentRefunds.js'
import { PaidIntents } from '../website/front/generated/classes/PaidIntents.js'
import { Paymob } from '../website/front/generated/classes/Paymob.js'
import { StorePaymentIntent as Intent } from '../website/front/generated/classes/StorePaymentIntent.js'
import { withCtx } from '../website/front/runtime/ctx.js'
import { DB, R, F } from '../website/front/runtime/index.js'
import { num } from './kit.js'
import { flag, get, text, verified, type Obj } from './paymob_notice.js'

const MILLS = 1000
/** أعُرفت النيّةُ فأُجيب عنها؟ وأيُّها، وهل صحّ توقيعُ إشعارها */
export async function storeNotice(ctx: HttpContext, request: LaravelRequest, o: Obj, hmac: unknown): Promise<{ id: number; bid: number; signed: boolean } | false> {
  const reference = String(get(o, 'order.merchant_order_id') ?? '')
  if (reference === '') return false
  const x = context(ctx, await reqOf(ctx, request, 'webhooks.paymob'), { locale: 'ar', session: {} })
  try {
    return await withCtx(x, async () => {
      const intent = await Intent.query().where('reference', reference).first()
      if (!intent) return false
      const gateway = await Paymob.gateway(R.int(intent.getAttribute('business_id')))
      const signed = Boolean(gateway) && verified(o, hmac, R.s(gateway.getAttribute('hmac_secret')))
      if (signed) await settled(intent, o)
      return { id: R.int(intent.getKey()), bid: R.int(intent.getAttribute('business_id')), signed }
    })
  } finally {
    await stamp(x.wrote!, 0)
  }
}
async function refused(intent: any, why: string): Promise<void> {
  await intent.fill(R.m(['error', why])).save()
}
async function settled(intent: any, o: Obj): Promise<void> {
  const wanted = Math.round(num(intent.getAttribute('amount')) * MILLS), got = Math.trunc(num(get(o, 'amount_cents')))
  // عمليّةٌ لها أصلٌ وليست التقاطًا: ردٌّ لا دفعة — ولو لم تُسجَّل الدفعةُ هنا بعد
  const known = intent.getAttribute('provider_transaction_id')
  if (flag(o, 'has_parent_transaction') && !flag(o, 'is_capture') && (known === null || text(o, 'id') !== R.s(known)))
    return IntentRefunds.record(intent, R.fromJs(o), (k: string) => flag(o, k))
  const [success, pending, voided, back] = ['success', 'pending', 'is_voided', 'is_refunded'].map((k) => flag(o, k))
  if (!success || pending || voided || back) {
    if (pending && success) return // معلَّقةٌ بانتظار التأكيد
    await refused(intent, strLimit(voided ? 'أُلغيت الدفعةُ قبل تسويتها' : back ? 'استُرجعت الدفعةُ إلى الزبون' : String(get(o, 'data.message') ?? 'رُدّت الدفعة'), 500))
    if (back || voided) return IntentRefunds.mark(intent, R.fromJs(o), back)
    return CouponLimits.releaseReservation(intent)
  }
  if (got !== wanted || text(o, 'currency').toUpperCase() !== R.s(intent.getAttribute('currency')).toUpperCase()) {
    await refused(intent, 'المبلغُ أو العملةُ لا يطابقان ما طُلب')
    return CouponLimits.releaseReservation(intent)
  }
  const transaction = String(get(o, 'id') ?? '')
  // المالُ يُختم مرّةً: من سبق إلى رقم العمليّة ينشئ الطلب؛ وإشعارٌ معادٌ بالرقم نفسه يعيد المحاولةَ وحدها إن سقطت
  const claimed = await DB.transaction(async () => {
    await IntentRefunds.before(intent, String(get(o, 'created_at') ?? ''))
    return Intent.query()
      .where('id', intent.getKey())
      .whereNull('provider_transaction_id')
      .update(R.m(['provider_transaction_id', transaction], ['status', Intent.PAID], ['paid_at', F.now()]))
  }).catch(async (e: any) => {
    if (!(await Intent.query().where('provider_transaction_id', transaction).exists())) throw e
    return null
  })
  if (claimed === null) return
  if (claimed === 0) {
    await intent.refresh()
    if (intent.getAttribute('provider_transaction_id') !== transaction || !R.t(await PaidIntents.isRetryable(intent))) return
  }
  await PaidIntents.fulfil(intent)
}
