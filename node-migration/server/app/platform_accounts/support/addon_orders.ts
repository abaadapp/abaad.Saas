/** C12 — app/Support/Addons/AddonOrders.php: الطلبُ فالاعتمادُ فالفاتورةُ فالسدادُ فالاستحقاق */
import type { Shop } from '../../settings/business.js'
import { K } from '../constants.js'
import * as Agreements from './agreements.js'
import { extend, nextNumber } from './cycle.js'
import { carbon, DomainException, filled, mbLen, mbSub, now, num, parse, stamp, trim, truthy, type Casts, type P, type Row } from './ctx.js'
import { paperLanguage } from './design.js'
import { numberFormat, round3 } from './money.js'
import { freeze, worded, type Line } from './paper.js'
import { counted, cycleLabel, isAddons, shopOf, unitPrice } from './pricing.js'
const O = K.AddonOrders, C = K.Catalog, B = K.Billing, BA = K.BusinessAddon
const ORDER: Casts = { unit_price: 'dec3', amount: 'dec3', decided_at: 'datetime', quantity: 'int' }
const ENTITLEMENT: Casts = { starts_at: 'date', ends_at: 'date', cancelled_at: 'datetime', unit_price: 'dec3', renews: 'bool' }
type By = { id: number; name: string }
const day = () => now().toFormat('yyyy-MM-dd')

export async function modeFor(x: P, business: Row, addon: Row): Promise<string | null> {
  return business.plan_id === null ? null : x.value('select mode from subscription_addon_plans where subscription_addon_id = $1 and plan_id = $2 limit 1', [addon.id, business.plan_id])
}
const strict = (s: Shop | null) => Boolean(s?.agreement?.strict_integrations)
export function offeredTo(shop: Shop | null, addon: Row): boolean {
  return C.INTEGRATIONS.includes(addon.capability) ? strict(shop) : addon.capability === C.OWN_NUMBER ? !strict(shop) : true
}
/** يستدعيها shell/addons.ts (C10) */
export const quoteOnly = (shop: Shop | null, addon: Row): boolean => addon.pricing === C.QUOTE && separateIntegration(shop, addon)
export const separateIntegration = (shop: Shop | null, addon: Row): boolean => C.INTEGRATIONS.includes(addon.capability) && strict(shop)
export const activeFor = (x: P, businessId: any, addonId: any): Promise<Row | null> => x.one(`select * from business_addons where business_id = $1 and subscription_addon_id = $2 and cancelled_at is null
  and starts_at <= $3 and (ends_at is null or ends_at >= $3) order by ends_at desc limit 1`, [businessId, addonId, day()])
const findOpen = (x: P, key: string) => x.one('select * from addon_orders where open_key = $1 limit 1', [key])
const range = (x: P) => new DomainException(x.__('العدد بين 1 و:max.', { max: C.MAX_QUANTITY }))
const badCycle = (x: P) => new DomainException(x.__('اختر دورةً شهريّةً أو نصف سنويّةٍ أو سنويّة.'))
const addonOf = (x: P, o: Row) => x.findOrFail('subscription_addons', o.subscription_addon_id)

export async function request(x: P, business: Row, addon: Row, cycle: string, given = 1, by: By | null = null): Promise<{ order: Row; created: boolean }> {
  const shop = await shopOf(x, business.id)
  if (!isAddons(business) && !separateIntegration(shop, addon)) throw new DomainException(x.__('متجرك على سياسة الاشتراك السابقة — ميزاتُه كما هي، والإضافاتُ للمتاجر الجديدة. تواصل مع أبعاد لأيّ تعديل.'))
  if (!addon.for_sale || !addon.for_new_merchants || !offeredTo(shop, addon)) throw new DomainException(x.__('هذه الإضافة لا تُباع الآن.'))
  const mode = await modeFor(x, business, addon)
  if (mode === C.INCLUDED) throw new DomainException(x.__('«:n» مشمولةٌ في باقتك — لا تُشترى مرّتين.', { n: addon.name }))
  if (mode !== C.ELIGIBLE) throw new DomainException(x.__('«:n» لا تُباع في باقتك.', { n: addon.name }))
  if (!C.CYCLES.includes(cycle)) throw badCycle(x)
  const quantity = counted(addon.unit) ? given : 1
  if (quantity < 1 || quantity > C.MAX_QUANTITY) throw range(x)
  const active = counted(addon.unit) ? null : await activeFor(x, business.id, addon.id)
  if (active) throw new DomainException(x.__('«:n» مفعّلةٌ لمتجرك:until.', { n: addon.name, until: active.ends_at ? ' ' + x.__('حتى :d', { d: active.ends_at }) : '' }))
  const unit = addon.pricing === C.QUOTE ? null : addon.pricing === C.FREE ? 0 : unitPrice(addon, cycle)
  if (addon.pricing === C.PAID && !(unit! > 0)) throw new DomainException(x.__('«:n» لم تُسعَّر بعد — تواصل مع أبعاد.', { n: addon.name }))
  const key = `new:${business.id}:${addon.id}`
  try {
    return await x.tx(async () => {
      await x.lock('businesses', business.id)
      const open = await findOpen(x, key)
      if (open) return { order: open, created: false }
      const order = await x.create('addon_orders', {
        business_id: business.id, subscription_addon_id: addon.id, kind: O.KIND_NEW, cycle, pricing: addon.pricing, quantity, unit_price: unit, amount: unit === null ? null : round3(unit * quantity),
        status: O.REQUESTED, open_key: key, requested_by: by?.id ?? null, requested_by_name: by?.name ?? null,
      })
      await x.log('created', 'طلب إضافة الاشتراك «' + addon.name + '»' + (quantity > 1 ? ' × ' + quantity : '') + ' — ' + cycleLabel(cycle), { business_id: business.id, subject_id: order.id, subject_type: 'addon_order' })
      return { order, created: true }
    })
  } catch (e: any) {
    const open = e?.code ? await findOpen(x, key) : null
    if (open) return { order: open, created: false }
    throw e
  }
}

/** السعرُ المعتمد: المثبَّت، أو ما كتبه المدير بسببه، ولا «حسب الطلب» بلا سعر */
function agreedUnit(x: P, order: Row, price: number | null, note: string | null): number {
  let unit = order.unit_price === null ? null : num(order.unit_price)
  if (price !== null && (unit === null || Math.abs(price - unit) > 0.0005)) {
    if (price < 0) throw new DomainException(x.__('السعر لا يكون سالبًا.'))
    if (unit !== null && mbLen(trim(note)) < 5) throw new DomainException(x.__('اكتب سبب تغيير السعر المثبَّت.'))
    unit = round3(price)
  }
  if (unit === null) throw new DomainException(x.__('«حسب الطلب» تحتاج سعرًا معتمدًا قبل إصدار فاتورتها.'))
  return unit
}
const noteOf = (note: any, was: any) => (filled(note) ? mbSub(trim(note), 500) : was)
export async function approve(x: P, given: Row, price: number | null = null, note: string | null = null): Promise<Row> {
  return x.tx(async () => {
    const order = (await x.lock('addon_orders', given.id))!
    if (order.status !== O.REQUESTED) throw new DomainException(x.__('هذا الطلب ليس بانتظار الاعتماد.'))
    const unit = agreedUnit(x, order, price, note), amount = round3(unit * Number(order.quantity))
    await x.save('addon_orders', order, { unit_price: unit, amount, note: noteOf(note, order.note) }, ORDER)
    if (amount <= 0) await activate(x, order)
    else {
      const invoice = await issueInvoice(x, order, amount)
      await x.save('addon_orders', order, { status: O.INVOICED, invoice_id: invoice.id }, ORDER)
      await Agreements.prepareAddendum(x, invoice)
    }
    await x.log('updated', 'اعتمد طلب الإضافة «' + (await addonOf(x, order)).name + '» بمبلغ ' + numberFormat(amount, 3), { business_id: null, subject_id: order.business_id, subject_type: 'business' })
    return (await x.find('addon_orders', order.id))!
  })
}
const alreadyOpen = (x: P, addon: Row) => new DomainException(x.__('لـ«:n» طلبٌ مفتوحٌ لهذا المتجر — اعتمده أو ألغِه من قائمة الطلبات.', { n: addon.name }))
export const orderFor = (x: P, business: Row, addon: Row, cycle: string, quantity: number, by: By, price: number | null = null, note: string | null = null): Promise<Row> =>
  x.tx(async () => {
    const { order, created } = await request(x, business, addon, cycle, quantity, by)
    if (!created) throw alreadyOpen(x, addon)
    return approve(x, order, price, note)
  })
export type Item = { addon: Row; cycle: string; quantity?: number; unit_price?: number | null; note?: string | null }
/** عدّةُ إضافاتٍ بفاتورةٍ واحدة وملحقٍ واحد */
export async function orderManyFor(x: P, business: Row, items: Item[], by: By): Promise<{ orders: Row[]; invoice: Row | null }> {
  if (!items.length || items.length > 20) throw new DomainException(x.__('اختر إضافةً واحدةً على الأقلّ.'))
  return x.tx(async () => {
    const orders: { row: Row; addon: Row }[] = []
    for (const item of items) {
      const made = await request(x, business, item.addon, item.cycle, item.quantity ?? 1, by)
      if (!made.created) throw alreadyOpen(x, item.addon)
      const order = (await x.lock('addon_orders', made.order.id))!, unit = agreedUnit(x, order, item.unit_price ?? null, item.note ?? null)
      await x.save('addon_orders', order, { unit_price: unit, amount: round3(unit * Number(order.quantity)), note: noteOf(item.note, order.note) }, ORDER)
      orders.push({ row: order, addon: item.addon })
    }
    const paid = orders.filter((o) => num(o.row.amount) > 0)
    for (const free of orders.filter((o) => num(o.row.amount) <= 0)) await activate(x, free.row)
    let invoice: Row | null = null
    if (paid.length) {
      const english = (await paperLanguage(x)) === 'en'
      invoice = await x.create('invoices', {
        number: await nextNumber(x, business.id), business_id: business.id, plan_id: null, amount: round3(paid.reduce((s, o) => s + num(o.row.amount), 0)), issued_at: stamp(), status: B.UNPAID, kind: B.KIND_ADDON,
        note: mbSub(paid.map((o) => o.addon.name + (Number(o.row.quantity) > 1 ? ' × ' + o.row.quantity : '')).join('، '), 160),
      })
      const cycles = [...new Set(paid.map((o) => o.row.cycle))], lines: Line[] = []
      for (const o of paid) lines.push(await paperLine(x, o.row, o.addon, english))
      await freeze(x, invoice, 'addon', lines, cycles.length === 1 ? cycles[0] : null)
      for (const o of paid) await x.save('addon_orders', o.row, { status: O.INVOICED, invoice_id: invoice.id }, ORDER)
      await Agreements.prepareAddendum(x, invoice, by)
      await x.log('created', 'أصدر فاتورةً واحدة ' + invoice.number + ' لـ' + paid.length + ' إضافة: ' + invoice.note, { business_id: null, subject_id: business.id, subject_type: 'business' })
    }
    return { orders: orders.map((o) => o.row), invoice }
  })
}
async function paperLine(x: P, order: Row, addon: Row, english: boolean): Promise<Line> {
  const name = english ? (truthy(addon.name_en) ? addon.name_en : addon.name) : addon.name
  return { type: 'addon', code: addon.code, capability: addon.capability, name: name + (order.kind === O.KIND_RENEWAL ? ' — ' + (await worded(x, 'تجديد الدورة')) : ''), quantity: Number(order.quantity), unit: num(order.unit_price) }
}
async function issueInvoice(x: P, order: Row, amount: number): Promise<Row> {
  const addon = await addonOf(x, order), renewal = order.kind === O.KIND_RENEWAL
  const invoice = await x.create('invoices', {
    number: await nextNumber(x, order.business_id), business_id: order.business_id, plan_id: null, amount, issued_at: stamp(), status: B.UNPAID, kind: B.KIND_ADDON,
    note: mbSub(addon.name + (Number(order.quantity) > 1 ? ' × ' + order.quantity : '') + ' — ' + cycleLabel(order.cycle) + (renewal ? ' (تجديد)' : ''), 160),
  })
  return freeze(x, invoice, renewal ? 'addon_renewal' : 'addon', [await paperLine(x, order, addon, (await paperLanguage(x)) === 'en')], order.cycle)
}
/** إضافةٌ على فاتورةٍ موجودة (فاتورة طلب التسجيل المجمَّعة) بسعر العرض لا الكتالوج */
export async function onInvoice(x: P, business: Row, addon: Row, cycle: string, given: number, price: number, invoice: Row, by: By | null = null, frozen: string | null = null): Promise<Row> {
  if (Number(invoice.business_id) !== Number(business.id)) throw new DomainException(x.__('فاتورةٌ لمتجرٍ آخر.'))
  if (!C.CYCLES.includes(cycle)) throw badCycle(x)
  if (frozen === null && (await modeFor(x, business, addon)) === C.INCLUDED) throw new DomainException(x.__('«:n» مشمولةٌ في باقتك — لا تُشترى مرّتين.', { n: addon.name }))
  const quantity = counted(addon.unit) ? given : 1
  if (quantity < 1 || quantity > C.MAX_QUANTITY || price < 0) throw range(x)
  return x.tx(async () => {
    const order = await x.create('addon_orders', {
      business_id: business.id, subscription_addon_id: addon.id, kind: O.KIND_NEW, cycle, pricing: C.PRICING.includes(frozen) ? frozen : addon.pricing, quantity, unit_price: round3(price), amount: round3(price * quantity),
      status: O.INVOICED, open_key: `new:${business.id}:${addon.id}`, invoice_id: invoice.id, requested_by: by?.id ?? null, requested_by_name: by?.name ?? null,
    })
    await x.log('created', 'أُضيفت إضافة «' + addon.name + '» إلى فاتورة طلب التسجيل ' + invoice.number, { business_id: business.id, subject_id: order.id, subject_type: 'addon_order' })
    return order
  })
}
export async function cancel(x: P, given: Row, why: string | null = null): Promise<Row> {
  return x.tx(async () => {
    const order = (await x.lock('addon_orders', given.id))!
    if (!O.OPEN.includes(order.status)) throw new DomainException(x.__('لا يُلغى إلّا طلبٌ لم يُسدَّد.'))
    if (order.invoice_id) {
      const invoice = await x.lock('invoices', order.invoice_id)
      if (invoice?.status === B.PAID) throw new DomainException(x.__('سُدّدت فاتورة هذا الطلب — لا يُلغى.'))
      if (invoice && truthy(invoice.signup_document_id)) throw new DomainException(x.__('هذه الإضافة على فاتورةٍ مجمَّعة لطلب تسجيل — تُلغى الفاتورة كلُّها لا إضافةٌ منها.'))
      if (invoice && (await x.exists('select 1 from addon_orders where invoice_id = $1 and id <> $2 and status = any($3) limit 1', [invoice.id, order.id, O.OPEN])))
        throw new DomainException(x.__('هذه الإضافة على فاتورةٍ واحدةٍ مع إضافاتٍ أخرى (:n) — ألغِ الطلبات كلَّها وأصدر فاتورةً بما بقي.', { n: invoice.number }))
      if (invoice) { await x.save('invoices', invoice, { status: B.CANCELLED }); await Agreements.supersedeForInvoice(x, invoice, [Number(order.id)]) }
    }
    await x.save('addon_orders', order, { status: O.CANCELLED, open_key: null, decided_at: stamp(), note: noteOf(why, order.note) }, ORDER)
    await x.log('deleted', 'أُلغي طلب الإضافة «' + (await addonOf(x, order)).name + '»', { business_id: null, subject_id: order.business_id, subject_type: 'business' })
    return order
  })
}
/** السدادُ يفعّل كلَّ طلبٍ على الفاتورة — تحت قفلها في markPaid */
export async function settle(x: P, invoice: Row): Promise<void> {
  for (const order of await x.q('select * from addon_orders where invoice_id = $1 and status = $2 for update', [invoice.id, O.INVOICED])) {
    if (Number(order.business_id) !== Number(invoice.business_id)) throw new DomainException(x.__('طلب هذه الفاتورة لمتجرٍ آخر، فلم يُسجَّل السداد.'))
    await activate(x, order)
  }
}
export async function renew(x: P, e: Row): Promise<Row> {
  if (e.cancelled_at !== null) throw new DomainException(x.__('أُلغيت هذه الإضافة — لا تُجدَّد.'))
  if (e.source !== BA.PURCHASE) throw new DomainException(x.__('المنحة لا تُجدَّد بفاتورة — امنحها ثانيةً بمدّتها.'))
  if (!truthy(e.cycle)) throw new DomainException(x.__('أُخذت هذه الإضافة مجّانًا بلا دورة — لا تُجدَّد بفاتورة.'))
  if (!e.renews) throw new DomainException(x.__('أوقف التاجر تجديد هذه الإضافة.'))
  const business = await x.findOrFail('businesses', e.business_id), addon = await addonOf(x, e)
  if (isAddons(business) && (await modeFor(x, business, addon)) === C.INCLUDED) throw new DomainException(x.__('«:n» صارت مشمولةً في باقة المتجر — لا تُجدَّد بفاتورة.', { n: addon.name }))
  const key = 'renew:' + e.id, waiting = () => new DomainException(x.__('لهذه الإضافة فاتورةُ تجديدٍ بانتظار السداد.'))
  try {
    return await x.tx(async () => {
      await x.lock('businesses', e.business_id)
      if (await findOpen(x, key)) throw waiting()
      const amount = round3(num(e.unit_price) * Number(e.quantity))
      const order = await x.create('addon_orders', {
        business_id: e.business_id, subscription_addon_id: e.subscription_addon_id, business_addon_id: e.id, kind: O.KIND_RENEWAL, cycle: e.cycle,
        pricing: (await x.value('select pricing from addon_orders where business_addon_id = $1 order by id asc limit 1', [e.id])) ?? C.PAID, quantity: e.quantity, unit_price: e.unit_price, amount, status: O.REQUESTED, open_key: key,
      })
      if (amount <= 0) await activate(x, order)
      else { const invoice = await issueInvoice(x, order, amount); await x.save('addon_orders', order, { status: O.INVOICED, invoice_id: invoice.id }, ORDER) }
      await x.log('created', 'أصدر فاتورة تجديد الإضافة «' + addon.name + '»', { business_id: null, subject_id: e.business_id, subject_type: 'business' })
      return order
    })
  } catch (err: any) { if (err?.code && (await findOpen(x, key))) throw waiting(); throw err }
}
export async function setRenews(x: P, e: Row, renews: boolean): Promise<void> {
  if (e.cancelled_at !== null) throw new DomainException(x.__('أُلغيت هذه الإضافة.'))
  await x.save('business_addons', e, { renews }, ENTITLEMENT)
  await x.log('updated', (renews ? 'أعاد تجديد' : 'أوقف تجديد') + ' الإضافة «' + (await addonOf(x, e)).name + '» — سارية حتى ' + (e.ends_at ?? '—'), { business_id: e.business_id, subject_id: e.id, subject_type: 'business_addon' })
}
export async function grant(x: P, business: Row, addon: Row, given: number, endsAt: any, why: string, by: By | null = null): Promise<void> {
  if (mbLen(trim(why)) < 5) throw new DomainException(x.__('اكتب سبب المنحة.'))
  const quantity = counted(addon.unit) ? given : 1
  if (quantity < 1 || quantity > C.MAX_QUANTITY) throw range(x)
  if (!filled(endsAt)) throw new DomainException(x.__('حدّد تاريخ نهاية المنحة.'))
  const ends = carbon(endsAt).startOf('day')
  if (ends < now().startOf('day')) throw new DomainException(x.__('نهاية المنحة لا تكون قبل اليوم.'))
  if (!counted(addon.unit) && (await activeFor(x, business.id, addon.id))) throw new DomainException(x.__('«:n» مفعّلةٌ لهذا المتجر — أنهِها أوّلًا أو انتظر انقضاءها.', { n: addon.name }))
  const until = ends.toFormat('yyyy-MM-dd')
  await x.create('business_addons', {
    business_id: business.id, subscription_addon_id: addon.id, quantity, source: BA.GRANT, cycle: null, unit_price: 0, starts_at: day(), ends_at: until, renews: false, reason: mbSub(trim(why), 255), created_by: by?.id ?? null,
  })
  await x.log('created', 'منح «' + business.name + '» إضافة «' + addon.name + '» حتى ' + until + ' — ' + mbSub(trim(why), 120), { business_id: null, subject_id: business.id, subject_type: 'business' })
}
export async function end(x: P, e: Row, why: string): Promise<void> {
  if (mbLen(trim(why)) < 5) throw new DomainException(x.__('اكتب سبب الإنهاء.'))
  if (e.cancelled_at !== null) return
  await x.save('business_addons', e, { cancelled_at: stamp(), renews: false, reason: mbSub(trim(why), 255) }, ENTITLEMENT)
  await x.log('deleted', 'أنهى إضافة «' + (await addonOf(x, e)).name + '» — ' + mbSub(trim(why), 120), { business_id: null, subject_id: e.business_id, subject_type: 'business' })
}
async function activate(x: P, order: Row): Promise<void> {
  if (!O.OPEN.includes(order.status)) throw new DomainException(x.__('حُسم هذا الطلب من قبل — لا يُفعَّل ثانيةً.'))
  if (num(order.amount) > 0 && (await x.value('select status from invoices where id = $1', [order.invoice_id ?? 0])) !== B.PAID) throw new DomainException(x.__('لا تُفعَّل إضافةٌ مدفوعةٌ قبل سداد فاتورتها.'))
  const today = now().startOf('day')
  let row: Row
  if (order.kind === O.KIND_RENEWAL && order.business_addon_id) {
    row = (await x.lock('business_addons', order.business_addon_id))!
    if (row.cancelled_at !== null) throw new DomainException(x.__('أُلغيت الإضافة قبل سداد تجديدها — لا تُمدّ.'))
    const from = row.ends_at && parse(row.ends_at) > now() ? parse(row.ends_at) : today
    await x.save('business_addons', row, { ends_at: extend(from, order.cycle).toFormat('yyyy-MM-dd'), unit_price: order.unit_price }, ENTITLEMENT)
  } else {
    const free = order.pricing === C.FREE
    row = await x.create('business_addons', {
      business_id: order.business_id, subscription_addon_id: order.subscription_addon_id, quantity: order.quantity, source: BA.PURCHASE, cycle: free ? null : order.cycle, unit_price: order.unit_price ?? 0,
      starts_at: today.toFormat('yyyy-MM-dd'), ends_at: free ? null : extend(today, order.cycle).toFormat('yyyy-MM-dd'), renews: !free, created_by: order.requested_by,
    })
  }
  await x.save('addon_orders', order, { status: O.PAID, open_key: null, decided_at: stamp(), business_addon_id: row.id }, ORDER)
  await x.log('updated', 'فُعّلت إضافة «' + (await addonOf(x, order)).name + '»' + (row.ends_at ? ' حتى ' + row.ends_at : ''), { business_id: null, subject_id: order.business_id, subject_type: 'business' })
}

