/**
 * C4 — ما يُفتح للمتجر وما يُسقَّف: PlanFeatures وPlanLimits، ومعهما ما يقرآنه من Agreement وEntitlements وPricingPolicy وWhatsAppFeature.
 * تُقرأ صفوف المتجر مرّةً (`loadShop`) ثمّ تُسأل دوالُّ نقيّة. والحدودُ تُعدّ وقتَ السؤال لأنّها تتبدّل بالكتابة.
 */
import { BIO, bioOpen } from '../bio/launch.js'
import { ValidationException } from '../core/validation/index.js'
import { trans } from '../core/validation/translator.js'
import { db as pool } from '../t4/env.js'
import { C } from './constants.js'
import type { Flags } from './permissions.js'
import { scalar } from './rows.js'

type Row = Record<string, any>
export type Queryable = {
  query: (sql: string, params?: any[]) => Promise<{ rows: any[]; rowCount: number | null }>
}
export type Shop = {
  business: Row
  plan: Row | null
  agreement: Row | null
  /** الإضافاتُ السارية اليوم: قدرتُها وعددُها */
  addons: { capability: string | null; quantity: number }[]
  /** قدراتُ الإضافات المشمولة في الباقة (‎mode = included‎) */
  included: string[]
  boutiquesHold: boolean
  stockScreenOpen: boolean
}
const CAT = C.CATALOG
const FEATURE_KEYS: string[] = CAT.FEATURE_KEYS
const CAPABILITIES = C.PLAN_FEATURES.CAPABILITIES as Record<string, { label: string; hint: string }>
export const CAPABILITY_KEYS = Object.keys(CAPABILITIES)
const LIMITS = C.PLAN_LIMITS as Record<string, { column: string; label: string }>
export type LimitKey = 'branches' | 'employees' | 'products'

export async function loadShop(
  businessId: number | null,
  db: Queryable = pool
): Promise<Shop | null> {
  if (businessId === null) return null
  const today = `(now() at time zone '${C.APP_TZ}')::date`
  const { rows } = await db.query(
    `select to_jsonb(b) as business, to_jsonb(p) as plan,
            (select to_jsonb(a) from subscription_agreements a where a.business_id = b.id limit 1) as agreement,
            (select coalesce(jsonb_agg(jsonb_build_object('capability', s.capability, 'quantity', r.quantity) order by r.id), '[]')
               from business_addons r left join subscription_addons s on s.id = r.subscription_addon_id
              where r.business_id = b.id and r.cancelled_at is null and r.starts_at::date <= ${today}
                and (r.ends_at is null or r.ends_at::date >= ${today})) as addons,
            (select coalesce(jsonb_agg(s.capability), '[]')
               from subscription_addon_plans i join subscription_addons s on s.id = i.subscription_addon_id
              where i.plan_id = b.plan_id and i.mode = $2 and s.capability is not null) as included,
            (b.boutiques_enabled or exists (select 1 from boutiques q where q.business_id = b.id)) as boutiques_hold,
            (select value from settings where business_id is null and key = $3 order by id desc limit 1) as stock_kill
       from businesses b left join plans p on p.id = b.plan_id where b.id = $1`,
    [businessId, CAT.INCLUDED, C.INVOICE_STOCK.KILL]
  )
  const r = rows[0]
  if (!r) return null
  return {
    business: r.business,
    plan: r.plan,
    agreement: r.agreement,
    addons: r.addons,
    included: r.included,
    boutiquesHold: r.boutiques_hold,
    stockScreenOpen: C.INVOICE_STOCK.AVAILABLE && r.stock_kill !== '0',
  }
}

// ───── PricingPolicy / Entitlements ─────
export const policyOf = (s: Shop | null): string =>
  s && C.PRICING.POLICIES.includes(s.business.pricing_policy)
    ? s.business.pricing_policy
    : C.PRICING.LEGACY
export const isAddons = (s: Shop | null): boolean => policyOf(s) === C.PRICING.ADDONS
const active = (s: Shop, capability: string) => s.addons.some((a) => a.capability === capability)
/** Entitlements::has */
const has = (s: Shop, capability: string) =>
  (isAddons(s) && s.included.includes(capability)) || active(s, capability)

/** عمودُ JSON كما يراه cast ‎`array`‎: كائنٌ أو مصفوفة، وإلّا لا شيء */
const assoc = (v: unknown): Row | null => (v !== null && typeof v === 'object' ? (v as Row) : null)
const listed = (v: unknown): unknown[] | null => {
  const a = assoc(v)
  return a === null ? null : Object.values(a)
}

// ───── Agreement ─────
const sourceOf = (row: Row, map: 'sources' | 'limit_sources', key: string): string =>
  assoc(assoc(row.terms)?.[map])?.[key] === C.AGREEMENT.PLAN ? C.AGREEMENT.PLAN : C.AGREEMENT.CUSTOM
/** ما أُخذ من باقةٍ ثمّ تبدّلت الباقةُ بعده */
const fromAnotherPlan = (s: Shop, map: 'sources' | 'limit_sources', key: string): boolean =>
  sourceOf(s.agreement!, map, key) === C.AGREEMENT.PLAN &&
  Number(s.agreement!.reference_plan_id) !== Number(s.business.plan_id)
export function planGives(s: Shop, key: string): boolean {
  if (key === CAT.POS) {
    if (s.plan === null || C.PLAN_BASIC_CODES.includes(s.plan.code)) return false
    return isAddons(s) ? s.included.includes(CAT.POS) : true
  }
  return isAddons(s) && FEATURE_KEYS.includes(key)
    ? s.included.includes(key)
    : allowedBy(s.plan, key)
}
export function agreedFeature(s: Shop, key: string): boolean | null {
  const value = assoc(s.agreement?.features)?.[key]
  if (typeof value !== 'boolean') return null
  return fromAnotherPlan(s, 'sources', key) ? planGives(s, key) : value
}
export function agreedLimit(
  s: Shop,
  key: string
): { unlimited: boolean; cap: number | null } | null {
  if (s.agreement === null || fromAnotherPlan(s, 'limit_sources', key)) return null
  const row = assoc(assoc(s.agreement.limits)?.[key])
  if (row?.mode === C.AGREEMENT.UNLIMITED) return { unlimited: true, cap: null }
  return row?.mode === C.AGREEMENT.CUSTOM && Number.isInteger(row.value) && row.value >= 0
    ? { unlimited: false, cap: row.value }
    : null
}

// ───── PlanFeatures ─────
export function allowedBy(plan: Row | null, key: string): boolean {
  const granted = listed(plan?.capabilities)
  if ((C.PLAN_FEATURES.ENTERPRISE as string[]).includes(key))
    return granted !== null && granted.includes(key)
  return granted === null || granted.includes(key)
}
export function featureAllowed(s: Shop | null, key: string): boolean {
  const sold = FEATURE_KEYS.includes(key)
  if (s) {
    const agreed = agreedFeature(s, key)
    if (agreed !== null) return agreed || (sold && active(s, key))
    if (sold && isAddons(s)) return has(s, key)
  }
  return (
    key === CAT.POS || allowedBy(s?.plan ?? null, key) || (sold && s !== null && active(s, key))
  )
}
/** PlanFeatures::map — وواتساب تفتحه إضافتُه أيضًا، كما يفتحه حارسُ المسارات */
export const featureMap = (s: Shop | null): Record<string, boolean> => {
  const out = Object.fromEntries(
    [...CAPABILITY_KEYS, CAT.POS].map((k) => [k, featureAllowed(s, k)])
  )
  return { ...out, whatsapp: out.whatsapp || openedByAddon(s) }
}
export function featureRefusal(locale: string, s: Shop | null, key: string): string {
  const feature = trans(
    locale,
    CAPABILITIES[key]?.label ?? (CAT.CAPABILITIES as Record<string, string>)[key] ?? key
  )
  if (isAddons(s) && FEATURE_KEYS.includes(key))
    return trans(locale, '«:feature» ليست ضمن اشتراكك. تواصل مع أبعاد لإضافتها.', { feature })
  return trans(locale, '«:feature» ليست في باقة «:plan». رقِّ الباقة لفتحها.', {
    feature,
    plan: s?.plan?.name ?? trans(locale, 'الحالية'),
  })
}

// ───── WhatsAppFeature / WhatsAppInbox::available ─────
/** إضافةُ واتساب مستقلّة (اتفاقٌ صارم): API أو تطبيق الأعمال أو القديمةُ التي تفتحهما */
const integrationPurchased = (s: Shop): boolean =>
  Boolean(s.business.whatsapp_own_allowed) &&
  [CAT.WA_API, CAT.WA_BUSINESS_APP, CAT.OWN_NUMBER].some((k) => active(s, k))
export function servicePurchased(s: Shop): boolean {
  if (s.agreement?.strict_integrations) return integrationPurchased(s)
  return featureAllowed(s, 'whatsapp') || (isAddons(s) && has(s, CAT.OWN_NUMBER))
}
/** WhatsAppFeature::openedByAddon — إضافةُ واتساب مشتراةٌ على باقةٍ لا تسمّيه: لمن فُصلت له التكاملاتُ باتفاقه وحدَه */
export const openedByAddon = (s: Shop | null): boolean =>
  s !== null && Boolean(s.agreement?.strict_integrations) && servicePurchased(s)
const INSTAGRAM = 'admin.integrations.instagram'
/** CheckPlanFeature::HELD_INSTAGRAM — من بقي حسابُه مربوطًا يراه ويفصله */
const HELD_INSTAGRAM = [INSTAGRAM, `${INSTAGRAM}.disconnect`]
/** CheckPlanFeature::handle: أتُفتح للمتجر قدرةُ هذا المسار؟ — بباقته، أو بإضافة واتساب، أو بإضافة إنستقرام لمساراته وحدَها */
export async function planOpens(
  q: Queryable,
  s: Shop | null,
  key: string,
  route: string
): Promise<boolean> {
  if (featureAllowed(s, key) || (key === 'whatsapp' && openedByAddon(s))) return true
  if (s === null || !route.startsWith(INSTAGRAM)) return false
  if (featureAllowed(s, 'integrations') || active(s, CAT.INSTAGRAM)) return true
  if (!HELD_INSTAGRAM.includes(route)) return false
  const held =
    "select count(*)::int as n from instagram_connections where business_id = $1 and status <> 'revoked'"
  return (await scalar(held, [Number(s.business.id)], q)) > 0
}
export const inboxAvailable = (s: Shop | null): boolean =>
  s !== null && s.business.whatsapp_enabled && servicePurchased(s)
export const flagsOf = (s: Shop | null): Flags => ({
  inboxAvailable: inboxAvailable(s),
  boutiquesHold: s?.boutiquesHold ?? false,
  closed: [
    ...closedSections(s?.agreement?.features),
    ...(bioOpen(s?.business.id ?? null) ? [] : [BIO]),
  ],
})

/** ‎Addons\Modules::closes‎: أقسامٌ أغلقها اتفاقُ الشركة على كلّ من فيها — وبلا سطرٍ مفتوحة */
export const closedSections = (features: unknown): string[] =>
  Object.entries(C.MODULES as Record<string, string[]>)
    .filter(([key]) => assoc(features)?.[key] === false)
    .flatMap(([, sections]) => sections)

// ───── PlanLimits ─────
const COUNTS: Record<LimitKey, string> = {
  branches: 'select count(*)::int as n from branches where business_id = $1 and deleted_at is null',
  employees:
    "select count(*)::int as n from users where business_id = $1 and deleted_at is null and status = 'نشط'",
  products: 'select count(*)::int as n from products where business_id = $1 and deleted_at is null',
}
export const limitUsed = async (
  db: Queryable,
  businessId: number,
  key: LimitKey
): Promise<number> => await scalar(COUNTS[key], [businessId], db)
export function limitCap(s: Shop | null, key: LimitKey): number | null {
  if (s === null) return null
  const extra = () =>
    key === 'branches'
      ? s.addons.filter((a) => a.capability === CAT.BRANCHES).reduce((n, a) => n + a.quantity, 0)
      : 0
  const agreed = agreedLimit(s, key)
  if (agreed) return agreed.unlimited ? null : agreed.cap! + extra()
  const cap = Number(s.plan?.[LIMITS[key].column] ?? 0)
  return cap ? cap + extra() : null
}
export async function limitReached(db: Queryable, s: Shop | null, key: LimitKey): Promise<boolean> {
  const cap = limitCap(s, key)
  return cap !== null && (await limitUsed(db, Number(s!.business.id), key)) >= cap
}
export async function enforceLimit(
  db: Queryable,
  locale: string,
  s: Shop | null,
  key: LimitKey,
  field = 'name'
): Promise<void> {
  if (!(await limitReached(db, s, key))) return
  throw ValidationException.withMessages(
    {
      [field]: trans(locale, 'بلغت حدّ باقة «:plan»: :cap من :label. رقِّ الباقة لإضافة المزيد.', {
        plan: s!.plan!.name,
        cap: limitCap(s, key),
        label: trans(locale, LIMITS[key].label),
      }),
    },
    locale
  )
}
