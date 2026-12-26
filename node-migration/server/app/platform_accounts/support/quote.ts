/** C12 — app/Support/Signup/SignupQuote.php: عرضُ السعر بالبيسة — الباقةُ والإضافاتُ والتأسيسُ والبنودُ والخصمُ والضريبةُ والتجديد */
import { K } from '../constants.js'
import { roundN } from '../../t5/round.js'
import { modeFor } from './addon_orders.js'
import { DomainException, int, mbLen, mbSub, num, trim, truthy, type P, type Row } from './ctx.js'
import { phpBool, vatRate } from './design.js'
import { resolve, type Resolved } from './editor.js'
import { planName } from './paper.js'
import { counted, forNewMerchant, planPriceFor, unitPrice } from './pricing.js'
const C = K.Catalog, A = K.Agreement, Q = K.SignupQuote
/** ‎(int) round((float) $v * 1000)‎ */
const baisa = (v: any): number => roundN(num(v) * 1000, 0)
const omr = (b: number): number => roundN(b / 1000, 3)
export const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/
const isNumeric = (v: any) => typeof v === 'number' || (typeof v === 'string' && NUMERIC.test(v))
const given = (v: any): boolean => v !== undefined && v !== null && v !== ''
export const obj = (v: any): Record<string, any> => (v !== null && v !== undefined && typeof v === 'object' ? v : {})
export const rowsOf = (v: any): any[] => (v !== null && v !== undefined && typeof v === 'object' ? Object.values(v) : [])
const LIMIT_LABELS: Record<string, string> = { branches: 'الفروع', employees: 'المستخدمون', products: 'المنتجات' }

function customLines(x: P, pricing: any): { name: string; quantity: number; unit: number }[] {
  const rows = pricing.custom_lines
  if (rows === undefined || rows === null || rows === '') return []
  if (!Array.isArray(rows)) throw new DomainException(x.__('البنود الماليّة المخصّصة غيرُ صالحة.'))
  if (rows.length > Q.MAX_CUSTOM_LINES) throw new DomainException(x.__('البنود الماليّة المخصّصة حتى :max بنود.', { max: Q.MAX_CUSTOM_LINES }))
  return rows.map((r) => {
    const row = obj(r), name = trim(row.name ?? ''), qty = row.quantity ?? 1, unit = row.unit ?? null
    if (mbLen(name) < 2 || mbLen(name) > 120) throw new DomainException(x.__('اسمُ البند الماليّ بين 2 و120 حرفًا.'))
    if (!isNumeric(qty) || num(qty) !== Math.floor(num(qty)) || int(qty) < 1 || int(qty) > 999) throw new DomainException(x.__('عددُ البند الماليّ عددٌ صحيحٌ بين 1 و999.'))
    if (!isNumeric(unit) || num(unit) < 0 || num(unit) > 1000000 || Math.abs(roundN(num(unit), 3) - num(unit)) > 1e-9) throw new DomainException(x.__('سعرُ وحدة البند الماليّ رقمٌ لا يقلّ عن 0 بثلاث منازلَ عشريّةٍ على الأكثر.'))
    if (phpBool(row.recurring ?? false)) throw new DomainException(x.__('البند الماليّ المخصّص لمرّةٍ واحدة — ما يتكرّر مع التجديد يُضاف إضافةً من الكتالوج.'))
    return { name, quantity: int(qty), unit: baisa(unit) }
  })
}
const negative = (x: P) => new DomainException(x.__('السعر لا يكون سالبًا.'))
export async function build(x: P, payload: any): Promise<Record<string, any>> {
  const sub = obj(payload.subscription), mode = sub.mode ?? 'trial', pricing = obj(payload.pricing), agreement = obj(payload.agreement), custom = truthy(agreement.custom), cycle = sub.cycle ?? null
  const plan = truthy(sub.plan_id) ? await x.find('plans', sub.plan_id) : null, policy = await forNewMerchant(x)
  const own = () => (custom ? ([obj(agreement.features), obj(agreement.limits)] as const) : ([{}, {}] as const))
  if (mode === 'trial' || mode === 'grant') {
    const effective = mode === 'trial' ? ((await x.one('select * from plans where code = $1 limit 1', [K.Plan.CODE_BASIC])) ?? plan) : plan, resolved = await resolve(x, effective, policy, ...own())
    return {
      mode, cycle, policy, plan: effective ? { id: effective.id, name: effective.name, code: effective.code } : null, lines: [], usage: [], subtotal: 0, discount: { type: null, value: null, amount: 0 }, tax: { rate: 0, amount: 0, applicable: false },
      total: 0, renewal: 0, plan_renewal: null, renewal_breakdown: null, currency: 'OMR', entitlements: resolved, limits: limitsOf(x, resolved), features: featuresOf(x, resolved, []),
    }
  }
  if (!plan) throw new DomainException(x.__('اختر الباقة.'))
  if (!C.CYCLES.includes(cycle)) throw new DomainException(x.__('اختر مدّة الاشتراك.'))
  let planPrice: number
  if (given(pricing.plan_price)) { planPrice = baisa(pricing.plan_price); if (planPrice < 0) throw negative(x) }
  else try { planPrice = baisa(await planPriceFor(x, { pricing_policy: policy }, plan, cycle)) } catch (e) { if (e instanceof DomainException) throw new DomainException(x.__('لم يُعتمد سعرُ هذه الباقة بعد — اكتب السعر المتَّفق عليه.')); throw e }
  const name = planName(plan, x.lang), lines: Row[] = [{ type: 'plan', code: 'plan:' + plan.id, name, cycle, quantity: 1, unit: omr(planPrice), total: omr(planPrice) }]
  const planRenewal = given(pricing.renewal_price) ? baisa(pricing.renewal_price) : planPrice
  if (planRenewal < 0) throw negative(x)
  let recurring = planRenewal, subtotal = planPrice, oneTime = 0
  const seen = new Set<number>(), usage: Row[] = [], renewalAddons: Row[] = [], setupLines: Row[] = []
  for (const row of rowsOf(payload.addons)) {
    const addon = await x.find('subscription_addons', row.addon_id ?? 0)
    if (!addon) throw new DomainException(x.__('إضافةٌ غيرُ متاحة.'))
    const explicit = given(row.unit_price), n = { n: addon.name }
    if (!addon.for_sale && !(addon.pricing === C.QUOTE && explicit)) throw new DomainException(addon.pricing === C.QUOTE ? x.__('«:n» لم يُعتمد سعرُها بعد — اكتب سعرَ العرض المتَّفق عليه.', n) : x.__('إضافةٌ غيرُ متاحة.'))
    if (seen.has(addon.id)) throw new DomainException(x.__('«:n» مكرَّرة — اكتب عددَها في سطرٍ واحد.', n))
    seen.add(addon.id)
    const where = await modeFor(x, { plan_id: plan.id }, addon)
    if (where === C.INCLUDED) throw new DomainException(x.__('«:n» مشمولةٌ في الباقة — لا تُفوتَر مرّتين.', n))
    if (where !== C.ELIGIBLE && !custom) throw new DomainException(x.__('«:n» لا تُباع في هذه الباقة — اختر «اشتراك مخصّص».', n))
    const qty = counted(addon.unit) ? Math.max(1, int(row.quantity ?? 1)) : 1
    if (qty > C.MAX_QUANTITY) throw new DomainException(x.__('العدد بين 1 و:max.', { max: C.MAX_QUANTITY }))
    let unit: number
    if (explicit) unit = baisa(row.unit_price)
    else {
      if (addon.pricing === C.QUOTE) throw new DomainException(x.__('«:n» حسب الطلب — اكتب سعرَها المتَّفق عليه.', n))
      unit = addon.pricing === C.FREE ? 0 : baisa(unitPrice(addon, cycle))
      if (addon.pricing === C.PAID && unit <= 0) throw new DomainException(x.__('«:n» لم تُسعَّر بعد — اكتب سعرَها المتَّفق عليه.', n))
    }
    if (unit < 0) throw negative(x)
    const total = unit * qty
    lines.push({ type: 'addon', code: addon.code, addon_id: addon.id, name: addon.name, capability: addon.capability, pricing: addon.pricing, unit_kind: addon.unit, cycle, quantity: qty, unit: omr(unit), total: omr(total), recurring: true })
    subtotal += total; recurring += total
    if (total > 0) renewalAddons.push({ addon_id: addon.id, name: addon.name, quantity: qty, unit: omr(unit), amount: omr(total) })
    const setup = baisa(row.setup_fee ?? 0)
    if (setup < 0) throw negative(x)
    if (setup > 0) {
      setupLines.push({ type: 'addon_setup', code: 'setup:' + addon.code, addon_id: addon.id, name: x.__('رسوم تأسيس «:n» (مرّة واحدة)', n), quantity: 1, unit: omr(setup), total: omr(setup), recurring: false })
      subtotal += setup; oneTime += setup
    }
    if (given(row.usage_fee)) {
      if (num(row.usage_fee) < 0) throw negative(x)
      const per = mbSub(trim(row.usage_unit ?? ''), 60)
      usage.push({ addon_id: addon.id, name: addon.name, rate: omr(baisa(row.usage_fee)), per: truthy(per) ? per : null })
    }
  }
  lines.push(...setupLines)
  const setup = baisa(pricing.setup_fee ?? 0)
  if (setup < 0) throw negative(x)
  if (setup > 0) { lines.push({ type: 'setup', code: 'setup', name: x.__('رسوم التأسيس (مرّة واحدة)'), quantity: 1, unit: omr(setup), total: omr(setup), recurring: false }); subtotal += setup; oneTime += setup }
  let customOneTime = 0
  customLines(x, pricing).forEach((c, i) => {
    const total = c.unit * c.quantity
    lines.push({ type: 'custom', code: 'custom:' + (i + 1), name: c.name, quantity: c.quantity, unit: omr(c.unit), total: omr(total), recurring: false })
    customOneTime += total; subtotal += total
  })
  let discount = 0, discountType: string | null = null, discountValue: number | null = null
  const d = obj(pricing.discount)
  if (given(pricing.final_price)) {
    const final = baisa(pricing.final_price)
    if (final < 0 || final > subtotal) throw new DomainException(x.__('السعر النهائي لا يتجاوز مجموع البنود — عدّل سعر الباقة أو الإضافة بدلًا من رفعه.'))
    discount = subtotal - final; discountType = 'agreed'; discountValue = omr(final)
  } else if (truthy(d.type)) {
    if (d.type === Q.PERCENT) {
      const pct = num(d.value ?? 0)
      if (pct < 0 || pct > 100) throw new DomainException(x.__('النسبة بين 0 و100.'))
      discount = roundN((subtotal * pct) / 100, 0)
    } else if (d.type === Q.FIXED) {
      discount = baisa(d.value ?? 0)
      if (discount < 0 || discount > subtotal) throw new DomainException(x.__('الخصم لا يتجاوز مجموع البنود.'))
    } else throw new DomainException(x.__('نوعُ الخصم ثابتٌ أو نسبة.'))
    discountType = d.type; discountValue = num(d.value ?? 0)
  }
  if (discount > 0) lines.push({ type: 'discount', code: 'discount', name: x.__('خصم'), quantity: 1, unit: -omr(discount), total: -omr(discount) })
  const net = subtotal - discount, rate = await vatRate(x), tax = roundN((net * rate) / 100, 0), total = net + tax, resolved = await resolve(x, plan, policy, ...own())
  return {
    mode, cycle, policy, plan: { id: plan.id, name, code: plan.code }, lines, usage, subtotal: omr(subtotal), discount: { type: discountType, value: discountValue, amount: omr(discount) }, tax: { rate, amount: omr(tax), applicable: rate > 0 },
    total: omr(total), renewal: omr(recurring), plan_renewal: omr(planRenewal),
    renewal_breakdown: {
      cycle, plan: omr(planRenewal), addons: renewalAddons, addons_total: omr(recurring - planRenewal), custom: [], custom_total: 0, total: omr(recurring), one_time: omr(oneTime), custom_one_time: omr(customOneTime), first_cycle_discount: omr(discount), tax_on_renewal: false,
    },
    currency: 'OMR', entitlements: resolved, limits: limitsOf(x, resolved), features: featuresOf(x, resolved, lines),
  }
}
const limitsOf = (x: P, r: Resolved) => A.LIMIT_KEYS.map((key: string) => { const row = r.limits[key], unlimited = row.mode === A.UNLIMITED; return { key, label: x.__(LIMIT_LABELS[key]), value: unlimited ? null : int(row.value), unlimited, source: r.limit_sources[key] } })
function featuresOf(x: P, r: Resolved, lines: Row[]) {
  const out: Row[] = Object.entries(r.features).filter(([, open]) => open).map(([key]) => ({ key, label: x.__(K.PlanFeatures.CAPABILITIES[key]?.label ?? C.CAPABILITIES[key] ?? key), source: r.sources[key] }))
  for (const l of lines) if (l.type === 'addon') out.push({ key: l.capability ?? l.code, label: l.name, source: 'addon' })
  return out
}
export { LIMIT_LABELS }
