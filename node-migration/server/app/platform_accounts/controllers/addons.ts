/** C12 — AddonController: كتالوجُ الإضافات وطلباتُها واستحقاقاتُها والإطلاق (الكتابة) */
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../../core/validation/generated/super_admin_addon_controller.js'
import { back, platform, type Reply } from '../http.js'
import * as Orders from '../support/addon_orders.js'
import { DomainException, int, num, truthy } from '../support/ctx.js'
import * as Pricing from '../support/pricing.js'
const money = (v: any): number | null => (v === null || v === undefined ? null : num(v))
/** ينفَّذ الفعل ويُقال جوابُه — وسببُ الرفض في الشريط وتحت الحقل */
async function act(work: () => Promise<unknown>, ok: string): Promise<Reply> {
  try { await work() } catch (e) { if (e instanceof DomainException) return back(e.message, 'danger', { addon: e.message }); throw e }
  return back(ok)
}
export default class AddonsController {
  approve(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.approve()); return act(async () => Orders.approve(x, await x.findOrFail('addon_orders', ctx.params.id), money(d.unit_price), d.note ?? null), x.__('اعتُمد الطلب — وتسري الإضافة بتسجيل سداد فاتورتها')) })
  }
  order(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.order())
      return act(async () => Orders.orderFor(x, await x.findOrFail('businesses', ctx.params.id), await x.findOrFail('subscription_addons', d.addon_id), d.cycle, int(d.quantity ?? 1), x.user!, money(d.unit_price), d.note ?? null), x.__('صدر طلب الإضافة وفاتورته — وتسري الإضافة بتسجيل سدادها'))
    })
  }
  orderMany(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.orderMany())
      return act(async () => {
        const business = await x.findOrFail('businesses', ctx.params.id), items: Orders.Item[] = []
        for (const i of Object.values(d.items) as any[]) items.push({ addon: await x.findOrFail('subscription_addons', i.addon_id), cycle: i.cycle, quantity: int(i.quantity ?? 1), unit_price: money(i.unit_price), note: i.note ?? null })
        await Orders.orderManyFor(x, business, items, x.user!)
      }, x.__('صدرت فاتورةٌ واحدةٌ بالإضافات المختارة — وتسري بتسجيل سدادها'))
    })
  }
  cancelOrder(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.cancelOrder()); return act(async () => Orders.cancel(x, await x.findOrFail('addon_orders', ctx.params.id), d.note ?? null), x.__('أُلغي الطلب')) })
  }
  grant(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await r.validateSet(Rules.grant())
      return act(async () => Orders.grant(x, await x.findOrFail('businesses', ctx.params.id), await x.findOrFail('subscription_addons', d.addon_id), int(d.quantity ?? 1), d.ends_at ?? null, d.reason, x.user!), x.__('مُنحت الإضافة'))
    })
  }
  renew(ctx: HttpContext) {
    return platform(ctx, async (x) => act(async () => Orders.renew(x, await x.findOrFail('business_addons', ctx.params.id)), x.__('صدرت فاتورة التجديد — تُمدّ الإضافة بتسجيل سدادها')))
  }
  renews(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.renews()); return act(async () => Orders.setRenews(x, await x.findOrFail('business_addons', ctx.params.id), truthy(d.renews)), x.__('حُفظ')) })
  }
  end(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.end()); return act(async () => Orders.end(x, await x.findOrFail('business_addons', ctx.params.id), d.reason), x.__('أُنهيت الإضافة — ولم يُحذف شيءٌ من بيانات المتجر')) })
  }
  launch(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const on = truthy((await r.validateSet(Rules.launch())).enabled)
      return act(() => Pricing.setEnabled(x, on), on ? x.__('فُعّل نظام الإضافات للتسجيلات الجديدة — المتاجر القائمة كما هي') : x.__('أُوقف نظام الإضافات للتسجيلات الجديدة — ولم يُمسّ متجرٌ قائم ولا استحقاقه'))
    })
  }
}
