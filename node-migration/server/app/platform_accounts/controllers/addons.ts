/** C12 — AddonController: كتالوجُ الإضافات وطلباتُها واستحقاقاتُها والإطلاق (الكتابة) */
import type { HttpContext } from '@adonisjs/core/http'
import * as Rules from '../../core/validation/generated/super_admin_addon_controller.js'
import { K } from '../constants.js'
import { back, platform, type Reply, type Req } from '../http.js'
import * as Orders from '../support/addon_orders.js'
import { DomainException, int, invalid, num, retry, stamp, truthy, type Casts, type P, type Row } from '../support/ctx.js'
import * as Pricing from '../support/pricing.js'
const C = K.Catalog
const ADDON: Casts = { monthly_price: 'dec3', yearly_price: 'dec3', for_sale: 'bool', for_new_merchants: 'bool', sort: 'int' }
const money = (v: any): number | null => (v === null || v === undefined ? null : num(v))
/** ينفَّذ الفعل ويُقال جوابُه — وسببُ الرفض في الشريط وتحت الحقل */
async function act(work: () => Promise<unknown>, ok: string): Promise<Reply> {
  try { await work() } catch (e) { if (e instanceof DomainException) return back(e.message, 'danger', { addon: e.message }); throw e }
  return back(ok)
}
/** تعديلُ الكتالوج يُردّ كلُّه إن ترك الإطلاقَ المفتوحَ ناقصًا */
async function keepingTheLaunch(x: P, field: string, change: () => Promise<void>): Promise<Reply | null> {
  try {
    await x.tx(async () => {
      await change()
      const b = (await Pricing.enabled(x)) ? await Pricing.blockers(x) : []
      if (b.length) throw new DomainException(x.__('الإطلاق مفتوح وهذا التعديل يتركه ناقصًا: :list — أطفئ الإطلاق أوّلًا إن أردته.', { list: b.join(' · ') }))
    })
    return null
  } catch (e) { if (e instanceof DomainException) return back(e.message, 'danger', { [field]: e.message }); throw e }
}
async function validated(x: P, r: Req, addon: Row | null): Promise<Row> {
  const d = await r.validateSet(Rules.validated({ context: addon ? 'update' : 'create', id: addon?.id ?? null } as any))
  if ((d.capability ?? null) === C.BRANCHES && d.unit !== C.UNIT_BRANCH) throw invalid(x, { unit: x.__('الفروع الإضافيّة تُباع بالفرع.') })
  if (d.pricing !== C.PAID) { d.monthly_price = null; d.yearly_price = null }
  d.sort = int(d.sort)
  for (const k of ['for_sale', 'for_new_merchants']) if (k in d && d[k] !== null) d[k] = truthy(d[k])
  if (addon === null) d.for_sale = truthy(d.for_sale)
  return d
}
export default class AddonsController {
  store(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const d = await validated(x, r, null)
      const addon = await retry(x, async () => x.create('subscription_addons', { code: await Pricing.newCode(x), ...d }), 3)
      await x.log('created', 'أضاف إضافة اشتراك: ' + addon.name + ' (' + addon.code + ')', { business_id: null, subject_id: addon.id })
      return back(x.__('أُضيفت الإضافة'))
    })
  }
  update(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const addon = await x.findOrFail('subscription_addons', ctx.params.id), d = await validated(x, r, addon)
      if ((d.capability ?? null) !== addon.capability && ((await x.exists('select 1 from business_addons where subscription_addon_id = $1 limit 1', [addon.id])) || (await x.exists('select 1 from addon_orders where subscription_addon_id = $1 and status = any($2) limit 1', [addon.id, K.AddonOrders.OPEN]))))
        return { back: true, errors: { capability: x.__('لهذه الإضافة استحقاقاتٌ أو طلباتٌ مفتوحة — لا يتغيّر ما تفتحه. أنشئ إضافةً أخرى.') } }
      return (await keepingTheLaunch(x, 'addon', async () => {
        await x.save('subscription_addons', addon, d, ADDON)
        await x.log('updated', 'عدّل إضافة الاشتراك: ' + addon.name, { business_id: null, subject_id: addon.id })
      })) ?? back(x.__('حُفظت الإضافة — الطلبات والفواتير الصادرة بأسعارها'))
    })
  }
  plans(ctx: HttpContext) {
    return platform(ctx, async (x, r) => {
      const addon = await x.findOrFail('subscription_addons', ctx.params.id), d = await r.validateSet(Rules.plans())
      const wanted = new Map<number, string>()
      for (const [id, mode] of Object.entries(d.plans ?? {})) if (truthy(mode)) wanted.set(int(id), String(mode))
      const known = wanted.size ? await x.column('select id from plans where id = any($1)', [[...wanted.keys()]]) : []
      if (known.length !== wanted.size) return { back: true, errors: { plans: x.__('باقةٌ غير موجودة.') } }
      const current = await x.q('select * from subscription_addon_plans where subscription_addon_id = $1', [addon.id])
      for (const c of current) if (c.mode === C.INCLUDED && wanted.get(Number(c.plan_id)) !== C.INCLUDED && (await x.exists('select 1 from businesses where plan_id = $1 and pricing_policy = $2 limit 1', [c.plan_id, K.PricingPolicy.ADDONS])))
        return { back: true, errors: { plans: x.__('«:n» مشمولةٌ في باقةٍ عليها متاجرُ السياسة الجديدة — لا يُسحب شمولُها.', { n: addon.name }) } }
      return (await keepingTheLaunch(x, 'plans', async () => {
        // BelongsToMany::sync: يُفكّ ما غاب ثمّ يُضاف الجديد ويُحدَّث ما تبدّل
        const gone = current.filter((c) => !wanted.has(Number(c.plan_id))).map((c) => c.plan_id)
        if (gone.length) await x.exec('delete from subscription_addon_plans where subscription_addon_id = $1 and plan_id = any($2)', [addon.id, gone])
        for (const [plan, mode] of wanted) {
          const was = current.find((c) => Number(c.plan_id) === plan)
          if (!was) await x.create('subscription_addon_plans', { subscription_addon_id: addon.id, plan_id: plan, mode })
          else await x.exec('update subscription_addon_plans set mode = $1, updated_at = $2 where id = $3', [mode, stamp(), was.id])
        }
        await x.log('updated', 'عدّل باقات إضافة الاشتراك: ' + addon.name, { business_id: null, subject_id: addon.id })
      })) ?? back(x.__('حُفظت باقات الإضافة'))
    })
  }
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
  planPrice(ctx: HttpContext) {
    return platform(ctx, async (x, r) => { const d = await r.validateSet(Rules.planPrice()); return act(async () => Pricing.setPlanPrice(x, await x.findOrFail('plans', ctx.params.id), num(d.monthly), num(d.yearly)), x.__('اعتُمد سعر الباقة في سياسة الإضافات')) })
  }
}
