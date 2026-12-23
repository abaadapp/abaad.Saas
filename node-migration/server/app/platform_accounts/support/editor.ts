/** C12 — app/Support/Agreements/{Agreement::resolve,validate, AgreementEditor, NewCompanyAgreement}.php */
import { agreedFeature, agreedLimit, featureAllowed, limitCap, limitUsed, planGives as shopPlanGives, type LimitKey, type Shop } from '../../settings/business.js'
import { K } from '../constants.js'
import { pendingRenewal, price } from './billing.js'
import { DomainException, int, invalid, J, json, mbLen, mbSub, now, num, stamp, trim, truthy, type Casts, type P, type Row } from './ctx.js'
import { round3 } from './money.js'
import { allowedBy, extraBranches, forNewMerchant, includedIn, isAddons, planPriceFor, shopOf } from './pricing.js'
const A = K.Agreement, C = K.Catalog, PF = K.PlanFeatures, ED = K.AgreementEditor, KEYS: LimitKey[] = A.LIMIT_KEYS
const COLUMN: Record<string, string> = { branches: 'max_branches', employees: 'max_employees', products: 'max_products' }
export const AGREEMENT: Casts = { features: 'json', limits: 'json', terms: 'json', version: 'int', strict_integrations: 'bool', plan_price: 'dec3', discount_value: 'dec3', setup_fee: 'dec3', agreed_total: 'dec3', renewal_price: 'dec3' }
export const customizable: string[] = [...new Set([...Object.keys(PF.CAPABILITIES), C.POS])]
type Change = Record<string, any>
type Input = { features?: Record<string, any>; limits?: Record<string, any>; renewal_price?: any }

/** Agreement::planGives — ما تفتحه الباقةُ نفسُها بهذه السياسة */
export async function planGives(x: P, plan: Row | null, key: string, policy: string, included?: string[]): Promise<boolean> {
  const inc = included ?? (await includedIn(x, plan)), addons = policy === K.PricingPolicy.ADDONS
  if (key === C.POS) return plan === null || plan.code === K.Plan.CODE_BASIC ? false : addons ? inc.includes(C.POS) : true
  return addons && C.FEATURE_KEYS.includes(key) ? inc.includes(key) : allowedBy(plan, key)
}
const planLimit = (cap: any) => (truthy(cap) ? { mode: A.CUSTOM, value: Number(cap) } : { mode: A.UNLIMITED })
export type Resolved = { features: Record<string, boolean>; sources: Record<string, string>; limits: Record<string, any>; limit_sources: Record<string, string> }
export async function resolve(x: P, plan: Row | null, policy: string, features: Record<string, any> = {}, limits: Record<string, any> = {}): Promise<Resolved> {
  const out: Resolved = { features: {}, sources: {}, limits: {}, limit_sources: {} }, inc = await includedIn(x, plan)
  for (const key of customizable) {
    const own = Object.hasOwn(features, key) && typeof features[key] === 'boolean'
    out.features[key] = own ? features[key] : await planGives(x, plan, key, policy, inc)
    out.sources[key] = own ? A.CUSTOM : A.PLAN
  }
  for (const key of KEYS) {
    const row = limits[key] ?? null, mode = row !== null && typeof row === 'object' ? (row.mode ?? A.PLAN) : A.PLAN
    out.limits[key] = mode === A.UNLIMITED ? { mode } : mode === A.CUSTOM ? { mode, value: int(row.value) } : planLimit(plan?.[COLUMN[key]])
    out.limit_sources[key] = mode === A.UNLIMITED || mode === A.CUSTOM ? A.CUSTOM : A.PLAN
  }
  return out
}
/** Agreement::validate — أخطاؤها بأسماء حقولها */
export function agreementErrors(x: P, features: Record<string, any>, limits: Record<string, any>, field = 'agreement'): Record<string, string> {
  const e: Record<string, string> = {}
  for (const [key, v] of Object.entries(features)) {
    if (!customizable.includes(key)) e[`${field}.features.${key}`] = x.__('«:k» ليست ميزةً قابلةً للتخصيص.', { k: key })
    else if (typeof v !== 'boolean') e[`${field}.features.${key}`] = x.__('قيمةُ الميزة نعم أو لا.')
  }
  for (const [key, row] of Object.entries(limits)) {
    if (!A.LIMIT_KEYS.includes(key)) { e[`${field}.limits.${key}`] = x.__('حدٌّ غيرُ معروف.'); continue }
    const mode = row !== null && typeof row === 'object' ? (row.mode ?? null) : null
    if (![A.PLAN, A.CUSTOM, A.UNLIMITED].includes(mode)) e[`${field}.limits.${key}`] = x.__('اختر: حسب الباقة أو مخصّص أو غير محدود.')
    else if (mode === A.CUSTOM && !(Number.isInteger(row.value) && row.value >= 0 && row.value <= 1000000)) e[`${field}.limits.${key}`] = x.__('اكتب عددًا صحيحًا من صفرٍ فأكثر.')
  }
  const b = limits.branches ?? null, single = b !== null && typeof b === 'object' && b.mode === A.CUSTOM && (b.value ?? 2) <= 1
  for (const key of PF.ENTERPRISE) if (single && features[key] === true) e[`${field}.features.${key}`] = x.__('هذه الميزةُ تحتاج أكثر من فرعٍ واحد — ارفع حدّ الفروع أو أغلقها.')
  return e
}

// ───── سجلُّ النسخ وختمُ الشركة الجديدة ─────
export async function record(x: P, row: Row, source: string, reason: string | null, changes: Change[], by: { id: number; name: string } | null): Promise<void> {
  const terms = json(row.terms) ?? {}
  await x.insert('subscription_agreement_versions', {
    business_id: row.business_id, agreement_id: row.id, version: Number(row.version) || 1,
    state: J({
      reference_plan_id: row.reference_plan_id, features: json(row.features) ?? {}, limits: json(row.limits) ?? {}, sources: terms.sources ?? {}, limit_sources: terms.limit_sources ?? {},
      renewal_price: money(row.renewal_price), cycle: row.cycle, agreed_total: money(row.agreed_total), strict_integrations: Boolean(row.strict_integrations),
    }),
    changes: J(changes), source, reason: reason !== null ? mbSub(trim(reason), 255) : null, changed_by: by?.id ?? null, changed_by_name: by?.name ?? null, created_at: stamp(),
  }, false)
}
const money = (v: any): number | null => (v === null || v === undefined ? null : num(v))
/** ما تُولد به كلُّ شركةٍ جديدة: ما تعطيه باقتُها اليوم مجمَّدًا، والتكاملاتُ الثلاث مفصولة */
export async function seal(x: P, business: Row, path: string, mode: string | null = null, by: { id: number; name: string } | null = null): Promise<Row> {
  const existing = await x.one('select * from subscription_agreements where business_id = $1 limit 1', [business.id])
  if (existing) return existing
  const policy = K.PricingPolicy.POLICIES.includes(business.pricing_policy) ? business.pricing_policy : await forNewMerchant(x)
  const r = await resolve(x, await x.find('plans', business.plan_id), policy)
  const row = await x.create('subscription_agreements', {
    business_id: business.id, reference_plan_id: business.plan_id, features: r.features, limits: r.limits, strict_integrations: true, created_by: by?.id ?? null, version: 1,
    terms: { sources: r.sources, limit_sources: r.limit_sources, policy, custom: false, mode, path, document: null, quote: null },
  }, AGREEMENT)
  await record(x, row, 'signup', null, [], by)
  return row
}

// ───── الحالُ كما تعرضها الشاشة ─────
const label = (x: P, key: string) => x.__(PF.CAPABILITIES[key]?.label ?? C.CAPABILITIES[key] ?? key)
const frozen = (a: Row | null): boolean => a !== null && Boolean(a.terms?.frozen ?? a.signup_request_id !== null)
const sourceOf = (a: Row | null, map: 'sources' | 'limit_sources', key: string): string => (a?.terms?.[map]?.[key] === A.PLAN ? A.PLAN : A.CUSTOM)
/** ما تعطيه الباقةُ وحدها للشركة */
function planAlone(s: Shop, key: string): boolean {
  if (frozen(s.agreement)) return shopPlanGives(s, key)
  if (isAddons(s.business) && C.FEATURE_KEYS.includes(key)) return s.included.includes(key)
  return key === C.POS ? true : allowedBy(s.plan, key)
}
const planCap = (plan: Row | null, key: string): number | null => (truthy(plan?.[COLUMN[key]]) ? Number(plan![COLUMN[key]]) : null)
const quiet = async (work: () => Promise<number>): Promise<number | null> => { try { return await work() } catch (e) { if (e instanceof DomainException) return null; throw e } }
const day = (): string => now().toFormat('yyyy-MM-dd')
export const heldAddons = (x: P, businessId: any): Promise<Row[]> => x.q(`select b.*, a.name as addon_name, a.name_en as addon_name_en, a.capability, a.code, a.unit from business_addons b left join subscription_addons a on a.id = b.subscription_addon_id
  where b.business_id = $1 and b.cancelled_at is null and b.starts_at <= $2 and (b.ends_at is null or b.ends_at >= $2) order by b.id`, [businessId, day()])
export async function state(x: P, business: Row): Promise<Record<string, any>> {
  const s = (await shopOf(x, business.id))!, a = s.agreement, held = await heldAddons(x, business.id), plan = await x.find('plans', business.plan_id)
  const features = customizable.map((key) => {
    const agreed = agreedFeature(s, key), mine = held.filter((h) => h.capability === key), open = featureAllowed(s, key), alone = planAlone(s, key), sources: string[] = []
    if (agreed === true) sources.push(sourceOf(a, 'sources', key))
    else if (agreed === null && ((!mine.length && open) || (mine.length && alone))) sources.push(A.PLAN)
    for (const h of mine) sources.push(h.source === K.BusinessAddon.GRANT ? 'grant' : 'purchased')
    return {
      key, label: label(x, key), hint: PF.CAPABILITIES[key]?.hint ? x.__(PF.CAPABILITIES[key].hint) : null, open, sources: [...new Set(sources)],
      setting: agreed === null || sourceOf(a, 'sources', key) === A.PLAN ? 'plan' : agreed ? 'on' : 'off', plan_gives: alone,
      paid_until: mine.reduce<string | null>((m, h) => (h.ends_at !== null && (m === null || h.ends_at > m) ? h.ends_at : m), null),
    }
  })
  const limits = []
  for (const key of KEYS) {
    const agreed = agreedLimit(s, key), custom = agreed !== null && sourceOf(a, 'limit_sources', key) === A.CUSTOM
    limits.push({
      key, label: x.__(ED.LIMIT_LABELS[key]), cap: limitCap(s, key), used: await limitUsed(x.plain, Number(business.id), key), mode: !custom ? A.PLAN : agreed!.unlimited ? A.UNLIMITED : A.CUSTOM,
      value: custom && !agreed!.unlimited ? agreed!.cap : null, plan_cap: planCap(s.plan, key), extra: key === 'branches' ? extraBranches(s) : 0, source: custom ? A.CUSTOM : A.PLAN,
    })
  }
  const cycle = truthy(a?.cycle) ? a!.cycle : 'monthly', pending = await pendingRenewal(x, business.id)
  const history = a === null ? [] : (await x.q('select * from subscription_agreement_versions where agreement_id = $1 order by version desc limit 50', [a.id])).map((v) => ({
    version: v.version, source: v.source, reason: v.reason, by: v.changed_by_name, at: v.created_at === null ? null : v.created_at.slice(0, 16), changes: json(v.changes) ?? [] }))
  return {
    exists: a !== null, version: Number(a?.version ?? 0), frozen: frozen(a), strict_integrations: Boolean(a?.strict_integrations), reference_plan: plan ? { id: plan.id, name: plan.name } : null, features, limits,
    renewal: {
      cycle, agreed: money(a?.renewal_price), catalog: await quiet(() => planPriceFor(x, business, plan, cycle)), next: await quiet(() => price(x, business, cycle)),
      addons: held.filter((h) => h.renews && num(h.unit_price) > 0).map((h) => ({ name: h.addon_name, amount: round3(num(h.unit_price) * Number(h.quantity)), ends_at: h.ends_at })), pending_invoice: pending?.invoice_number ?? null,
    },
    agreed: a ? { total: money(a.agreed_total), plan_price: money(a.plan_price), document: a.terms?.document ?? null, reason: a.reason, mode: a.terms?.mode ?? null, quote: a.terms?.quote ?? null } : null,
    history,
  }
}

// ───── التعديل: معاينةٌ ثمّ حفظٌ بسبب ─────
type Plan = Resolved & { renewal_price: number | null; renewal_touched: boolean; changes: Change[]; warnings: string[] }
async function compute(x: P, business: Row, input: Input): Promise<Plan> {
  const s = (await shopOf(x, business.id))!, a = s.agreement, isFrozen = a === null ? false : frozen(a), obj = (v: any): Record<string, any> => ({ ...(v ?? {}) })
  const features = obj(a?.features), sources = obj(a?.terms?.sources), limits = obj(a?.limits), limitSources = obj(a?.terms?.limit_sources), changes: Change[] = [], warnings: string[] = [], errors: Record<string, string> = {}
  if (a !== null && isFrozen && Number(a.reference_plan_id ?? 0) !== Number(business.plan_id ?? 0)) {
    for (const key of Object.keys(features)) if ((sources[key] ?? A.CUSTOM) === A.PLAN) features[key] = shopPlanGives(s, key)
    for (const key of KEYS) if ((limitSources[key] ?? A.CUSTOM) === A.PLAN) limits[key] = planLimit(planCap(s.plan, key))
  }
  for (const [key, want] of Object.entries(input.features ?? {})) {
    if (!customizable.includes(key) || !['on', 'off', 'plan'].includes(want)) { errors[`features.${key}`] = x.__('«:k» ليست ميزةً قابلةً للتخصيص.', { k: key }); continue }
    const before = featureAllowed(s, key), was = !Object.hasOwn(features, key) || (sources[key] ?? A.CUSTOM) === A.PLAN ? 'plan' : features[key] ? 'on' : 'off'
    if (want === was) continue
    let after = want === 'on'
    if (want === 'plan') {
      if (isFrozen) { features[key] = shopPlanGives(s, key); sources[key] = A.PLAN } else { delete features[key]; delete sources[key] }
      after = planAlone(s, key)
    } else { features[key] = want === 'on'; sources[key] = A.CUSTOM }
    if (!after && s.addons.some((h) => h.capability === key)) {
      warnings.push(x.__('«:f» ستبقى مفتوحة: للشركة استحقاقُ إضافةٍ ساري يفتحها — الحقُّ المدفوع أو الممنوح لا يُسحب من هنا.', { f: label(x, key) }))
      after = true
    }
    changes.push({ kind: 'feature', key, label: label(x, key), from: was, to: want, open_before: before, open_after: after })
  }
  for (const [key, want] of Object.entries(input.limits ?? {}) as [LimitKey, any][]) {
    if (!KEYS.includes(key) || want === null || typeof want !== 'object') { errors[`limits.${key}`] = x.__('حدٌّ غيرُ معروف.'); continue }
    const mode = want.mode ?? null, value = want.value !== undefined && want.value !== null && want.value !== '' ? int(want.value) : null
    if (![A.PLAN, A.CUSTOM, A.UNLIMITED].includes(mode)) { errors[`limits.${key}`] = x.__('اختر: حسب الباقة أو مخصّص أو غير محدود.'); continue }
    if (mode === A.CUSTOM && (value === null || value < 0 || value > 1000000)) { errors[`limits.${key}`] = x.__('اكتب عددًا صحيحًا من صفرٍ فأكثر.'); continue }
    const wasCustom = limits[key] !== undefined && limits[key] !== null && (limitSources[key] ?? A.CUSTOM) === A.CUSTOM, wasMode = wasCustom ? limits[key].mode : A.PLAN, wasValue = wasCustom && wasMode === A.CUSTOM ? int(limits[key].value) : null
    if (mode === wasMode && (mode !== A.CUSTOM || value === wasValue)) continue
    const from = limitCap(s, key), extra = key === 'branches' ? extraBranches(s) : 0
    let to: number | null = null
    if (mode === A.PLAN) {
      const cap = planCap(s.plan, key)
      if (isFrozen) { limits[key] = planLimit(cap); limitSources[key] = A.PLAN } else { delete limits[key]; delete limitSources[key] }
      to = cap ? cap + extra : null
    } else { limits[key] = mode === A.UNLIMITED ? { mode } : { mode, value }; limitSources[key] = A.CUSTOM; to = mode === A.UNLIMITED ? null : value! + extra }
    const used = await limitUsed(x.plain, Number(business.id), key)
    if (to !== null && used > to) warnings.push(x.__('«:l»: المستعمَلُ الآن :u يزيد عن الحدّ الجديد :c — لا يُحذف شيءٌ قائم، وتُمنع الإضافةُ الجديدة حتى ينزل العدد.', { l: x.__(ED.LIMIT_LABELS[key]), u: used, c: to }))
    changes.push({ kind: 'limit', key, label: x.__(ED.LIMIT_LABELS[key]), from, to, used })
  }
  let renewal = money(a?.renewal_price), touched = false
  if ('renewal_price' in input) {
    const raw = input.renewal_price, want = raw === null || raw === '' ? null : round3(num(raw))
    if (want !== null && (want < 0 || want > 1000000)) errors.renewal_price = x.__('السعر لا يكون سالبًا.')
    else if (want !== renewal) {
      const cycle = truthy(a?.cycle) ? a!.cycle : 'monthly', plan = await x.find('plans', business.plan_id), catalog = () => quiet(() => planPriceFor(x, business, plan, cycle))
      changes.push({ kind: 'renewal', key: 'renewal_price', label: x.__('سعر تجديد الباقة'), from: renewal ?? (await catalog()), to: want ?? (await catalog()), cycle })
      renewal = want; touched = true
      const pending = await pendingRenewal(x, business.id)
      if (pending) warnings.push(x.__('فاتورةُ التجديد :n صدرت بمبلغها ولا تتغيّر — السعرُ الجديد يسري على التجديد الذي بعدها.', { n: pending.invoice_number ?? '—' }))
    }
  }
  if (!Object.keys(errors).length) {
    const only = (o: Record<string, any>, f: (v: any) => boolean) => Object.fromEntries(Object.entries(o).filter(([, v]) => f(v)))
    for (const [k, m] of Object.entries(agreementErrors(x, only(features, (v) => typeof v === 'boolean'), only(limits, (r) => (r?.mode ?? null) !== A.PLAN)))) errors[k.replace(/^agreement\./, '')] = m
  }
  if (Object.keys(errors).length) throw invalid(x, errors)
  return { features, sources, limits, limit_sources: limitSources, renewal_price: renewal, renewal_touched: touched, changes, warnings }
}
export async function preview(x: P, business: Row, input: Input) {
  const a = (await shopOf(x, business.id))?.agreement ?? null, p = await compute(x, business, input)
  return { changes: p.changes, warnings: p.warnings, version: Number(a?.version ?? 0) }
}
export async function apply(x: P, given: Row, input: Input, reason: string, by: { id: number; name: string }, expected: number | null = null): Promise<void> {
  if (mbLen(trim(reason)) < 5) throw invalid(x, { reason: x.__('اكتب سبب التعديل.') })
  await x.tx(async () => {
    const business = (await x.lock('businesses', given.id))!
    let row = await x.one('select * from subscription_agreements where business_id = $1 limit 1 for update', [business.id])
    if (expected !== null && Number(row?.version ?? 0) !== expected) throw new DomainException(x.__('عُدِّل هذا الاتفاق للتوّ — أعد فتحه وعاين التعديل من جديد.'))
    const p = await compute(x, business, input)
    if (!p.changes.length) throw new DomainException(x.__('لا تعديلَ يُحفظ.'))
    const terms = { ...(json(row?.terms ?? null) ?? {}) }
    terms.sources = p.sources; terms.limit_sources = p.limit_sources; terms.frozen = row === null ? false : frozen({ ...row, terms: json(row.terms) })
    if (row === null) row = await x.create('subscription_agreements', {
      business_id: business.id, reference_plan_id: business.plan_id, features: p.features, limits: p.limits, strict_integrations: false, renewal_price: p.renewal_price, cycle: p.renewal_touched ? 'monthly' : null,
      reason: mbSub(trim(reason), 255), created_by: by.id, updated_by: by.id, version: 1, terms,
    }, AGREEMENT)
    else await x.save('subscription_agreements', row, {
      reference_plan_id: business.plan_id, features: p.features, limits: p.limits, renewal_price: p.renewal_price, cycle: truthy(row.cycle) ? row.cycle : p.renewal_touched ? 'monthly' : null, version: Number(row.version) + 1, updated_by: by.id, terms,
    }, AGREEMENT)
    await record(x, row, 'edit', reason, p.changes, by)
    await x.log('updated', 'عدّل اتفاق اشتراك «' + business.name + '» (نسخة ' + row.version + '): ' + p.changes.map((c) => c.label).join('، ') + ' — ' + mbSub(trim(reason), 150), { business_id: null, subject_id: business.id, subject_type: 'business' })
  })
}


