/** C12 — PlanController · SubscriptionController · BillingController · InvoiceCorrectionsSwitchController */
import type { HttpContext } from '@adonisjs/core/http'
import * as SubRules from '../../core/validation/generated/super_admin_subscription_controller.js'
import * as BillRules from '../../core/validation/generated/super_admin_billing_controller.js'
import * as SwitchRules from '../../core/validation/generated/super_admin_invoice_corrections_switch_controller.js'
import { K } from '../constants.js'
import { back, platform, type Reply } from '../http.js'
import * as Billing from '../support/billing.js'
import { castDate, DomainException, invalid, truthy, type P, type Row } from '../support/ctx.js'
import { assertPlanFits, authorizeGrant, exceededBy } from '../support/pricing.js'
import { setCorrections } from '../support/switches.js'
const B = K.Billing
/** يُنفَّذ الفعل، وسببُ رفضه (DomainException) يُقال في شريط */
async function refused(work: () => Promise<Reply>, type = 'warning'): Promise<Reply> {
  try { return await work() } catch (e) { if (e instanceof DomainException) return back(e.message, type); throw e }
}
const over = (x: P, plan: Row, list: string[]) => x.__('المتجر يتجاوز باقة «:plan»: :over. أنقص الزائد قبل التنزيل.', { plan: plan.name, over: list.join('، ') })

export default class PlansController {

  updateSubscription(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const s = await x.findOrFail('subscriptions', ctx.params.id)
      if (s.status === B.SUB_PENDING) return back(x.__('هذا تجديدٌ بانتظار السداد: سجّل سداد فاتورته أو ألغِها، ولا يُعدَّل يدويًّا.'), 'warning')
      if (s.status === B.SUB_CANCELLED) return back(x.__('هذا تجديدٌ أُلغيت فاتورته، فلا يُعدَّل.'), 'warning')
      const { grant_reason: reason = null, ...d } = await r.validateSet(SubRules.update())
      await x.tx(async () => {
        await x.save('subscriptions', s, { ...d, starts_at: castDate(d.starts_at), ends_at: castDate(d.ends_at) }, Billing.SUB)
        await syncBusiness(x, s, reason)
      })
      await x.log('updated', 'عدّل اشتراك: ' + ((await x.find('businesses', s.business_id))?.name ?? '—'), { business_id: null, subject_id: s.id })
      return back(x.__('حُفظ الاشتراك'))
    })
  }
  destroySubscription(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const s = await x.findOrFail('subscriptions', ctx.params.id)
      if (s.status === B.SUB_PENDING) return back(x.__('هذا تجديدٌ بانتظار السداد: ألغِ فاتورته بدل حذفه.'), 'warning')
      const business = await x.find('businesses', s.business_id)
      await x.tx(async () => {
        await x.exec('delete from subscriptions where id = $1', [s.id])
        if (business) await Billing.saveBusiness(x, business, { ends_at: (await Billing.latestGranted(x, business.id))?.ends_at ?? null })
      })
      await x.log('deleted', 'حذف اشتراك: ' + (business?.name ?? '—'), { business_id: null })
      return back(x.__('حُذف الاشتراك'), 'warning')
    })
  }

  renew(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(BillRules.renew()), business = await x.findOrFail('businesses', ctx.params.id)
      if (!truthy(business.plan_id)) return back(x.__('اختر باقةً للمتجر قبل التجديد.'), 'warning')
      return refused(async () => back(x.__('تم إصدار فاتورة التجديد :n. لن يتم تمديد الاشتراك إلا بعد تسجيل السداد.', { n: (await Billing.renew(x, business, d.cycle)).invoice.number })))
    })
  }
  upgrade(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(BillRules.upgrade()), business = await x.findOrFail('businesses', ctx.params.id), target = await x.findOrFail('plans', d.plan_id)
      await assertPlanFits(x, business.sector_id, target.id)
      const list = await exceededBy(x, business, target)
      if (list.length) return back(x.__('المتجر يتجاوز الباقة المختارة.'), 'warning', { plan_id: over(x, target, list) })
      return refused(async () => back(x.__('صدرت فاتورة الترقية :n. يبقى المتجر على باقته حتى يُسجَّل سدادها، ثمّ ينتقل إلى «:p».', { n: (await Billing.upgrade(x, business, target, d.cycle)).invoice.number, p: target.name })))
    })
  }
  pay(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const invoice = await x.findOrFail('invoices', ctx.params.id)
      return refused(async () => {
        await Billing.markPaid(x, invoice)
        const renewal = await x.one('select ends_at from subscriptions where invoice_id = $1 and status = $2 limit 1', [invoice.id, B.SUB_ACTIVE])
        return back(renewal?.ends_at ? x.__('تم تسجيل السداد وتفعيل تجديد الاشتراك بنجاح حتى :date.', { date: renewal.ends_at }) : x.__('سُجّل سداد :n', { n: invoice.number }))
      }, 'danger')
    })
  }
  cancelInvoice(ctx: HttpContext) {
    return platform(ctx, async (x) => {
      const invoice = await x.findOrFail('invoices', ctx.params.id)
      return refused(async () => { await Billing.cancelRenewal(x, invoice); return back(x.__('أُلغيت فاتورة التجديد :n، والاشتراك كما كان.', { n: invoice.number }), 'warning') })
    })
  }
  corrections(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(SwitchRules.update()), s = await setCorrections(x, truthy(d.enabled))
      return back(!s.changed ? x.__('تعديل فواتير العملاء كما هو — لم يتغيّر شيء.') : s.now ? x.__('شُغّل تعديل فواتير العملاء وتصحيحها. يسري من الطلب التالي.')
        : x.__('أُوقف تعديل فواتير العملاء وتصحيحها. لا يصدر مستند تصحيح جديد، وما صدر يُقرأ كما هو.'), s.changed ? 'success' : 'info')
    })
  }
}
/** المتجر يتبع أحدث دورةٍ له — وما يفتح بلا سداد يحتاج منحةً بسببها */
async function syncBusiness(x: P, s: Row, reason: string | null): Promise<void> {
  const business = await x.find('businesses', s.business_id)
  if (!business) return
  const latest = await Billing.latestGranted(x, business.id)
  if (!latest || Number(latest.id) !== Number(s.id)) return
  const target = await x.find('plans', s.plan_id)
  await assertPlanFits(x, business.sector_id, target?.id ?? null)
  if (target && Number(target.id) !== Number(business.plan_id ?? 0)) {
    const list = await exceededBy(x, business, target)
    if (list.length) throw invalid(x, { plan_id: over(x, target, list) })
  }
  const after = { plan_id: truthy(s.plan_id) ? s.plan_id : business.plan_id, starts_at: s.starts_at, ends_at: s.ends_at }
  await authorizeGrant(x, business, after, reason)
  await Billing.saveBusiness(x, business, after)
}
