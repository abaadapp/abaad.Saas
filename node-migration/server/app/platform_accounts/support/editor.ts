/** C12 — NewCompanyAgreement::seal وما يلزمه من Agreement::resolve. والمحرّرُ نفسُه من متحكّمه المولَّد */
import { type LimitKey } from '../../settings/business.js'
import { K } from '../constants.js'
import { int, J, json, mbSub, num, stamp, trim, truthy, type Casts, type P, type Row } from './ctx.js'
import { allowedBy, forNewMerchant, includedIn } from './pricing.js'
const A = K.Agreement, C = K.Catalog, PF = K.PlanFeatures, KEYS: LimitKey[] = A.LIMIT_KEYS
const COLUMN: Record<string, string> = { branches: 'max_branches', employees: 'max_employees', products: 'max_products' }
const AGREEMENT: Casts = { features: 'json', limits: 'json', terms: 'json', version: 'int', strict_integrations: 'bool', plan_price: 'dec3', discount_value: 'dec3', setup_fee: 'dec3', agreed_total: 'dec3', renewal_price: 'dec3' }
const customizable: string[] = [...new Set([...Object.keys(PF.CAPABILITIES), C.POS])]
type Change = Record<string, any>

/** Agreement::planGives — ما تفتحه الباقةُ نفسُها بهذه السياسة */
async function planGives(x: P, plan: Row | null, key: string, policy: string, included?: string[]): Promise<boolean> {
  const inc = included ?? (await includedIn(x, plan)), addons = policy === K.PricingPolicy.ADDONS
  if (key === C.POS) return plan === null || K.Plan.BASIC_CODES.includes(plan.code) ? false : addons ? inc.includes(C.POS) : true
  return addons && C.FEATURE_KEYS.includes(key) ? inc.includes(key) : allowedBy(plan, key)
}
const planLimit = (cap: any) => (truthy(cap) ? { mode: A.CUSTOM, value: Number(cap) } : { mode: A.UNLIMITED })
type Resolved = { features: Record<string, boolean>; sources: Record<string, string>; limits: Record<string, any>; limit_sources: Record<string, string> }
async function resolve(x: P, plan: Row | null, policy: string, features: Record<string, any> = {}, limits: Record<string, any> = {}): Promise<Resolved> {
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

// ───── سجلُّ النسخ وختمُ الشركة الجديدة ─────
async function record(x: P, row: Row, source: string, reason: string | null, changes: Change[], by: { id: number; name: string } | null): Promise<void> {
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
