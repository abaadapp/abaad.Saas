/**
 * T11 — نسخة قراءةٍ من PlanFeatures + Agreement + Entitlements + PricingPolicy + WhatsAppFeature (الاستحقاق).
 * تُكرَّر هنا لا تُعاد صياغتها: الثوابت (مفاتيح الكتالوج، السياسات) من Laravel عبر t11/oracle.php؛ والمنطق سطرًا بسطر.
 * الاستعلام يُجرى بكلّ طلب (لا ذاكرة) فلا حاجة لمحاكاة flush().
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, pocRoot, K } from '../t4/env.js'
import { allowedBy } from '../t5/plan.js'

const C = JSON.parse(readFileSync(resolve(pocRoot, 't11/data/constants.json'), 'utf8')) as {
  CATALOG: { FEATURE_KEYS: string[]; POS: string; OWN_NUMBER: string; WA_API: string; WA_BUSINESS_APP: string; INCLUDED: string }
  POLICIES: string[]; AGREEMENT: { PLAN: string }
}
const T5 = JSON.parse(readFileSync(resolve(pocRoot, 't5/data/constants.json'), 'utf8')).PLAN as { KEYS: string[] }
type R = Record<string, any>
const ADDONS = 'addons_v1', LEGACY = 'legacy'
const policyOf = (b: R | null) => (b && C.POLICIES.includes(b.pricing_policy) ? b.pricing_policy : LEGACY)
export const isAddons = (b: R | null) => policyOf(b) === ADDONS
const planOf = async (b: R | null): Promise<R | null> => (b?.plan_id ? (await db.query('select * from plans where id = $1', [b.plan_id])).rows[0] ?? null : null)

async function agreementOf(b: R | null): Promise<R | null> {
  if (!b?.id) return null
  return (await db.query('select * from subscription_agreements where business_id = $1 limit 1', [b.id])).rows[0] ?? null
}
export async function strictIntegrations(b: R | null) { return Boolean((await agreementOf(b))?.strict_integrations) }

/** Entitlements::included — إضافات الباقة بوضع included */
async function included(plan: R | null, cap: string): Promise<boolean> {
  if (!plan) return false
  const r = await db.query(
    `select 1 from subscription_addon_plans p join subscription_addons a on a.id = p.subscription_addon_id
      where p.plan_id = $1 and p.mode = $2 and a.capability = $3 limit 1`, [plan.id, C.CATALOG.INCLUDED, cap])
  return r.rowCount! > 0
}
/** Entitlements::active — صفٌّ ساريّ اليوم (BusinessAddon::active) لإضافةٍ بهذه القدرة */
async function active(b: R, cap: string): Promise<boolean> {
  const today = `(now() at time zone '${K.APP_TZ}')::date`
  const r = await db.query(
    `select 1 from business_addons ba join subscription_addons a on a.id = ba.subscription_addon_id
      where ba.business_id = $1 and a.capability = $2 and ba.cancelled_at is null and ba.starts_at::date <= ${today}
        and (ba.ends_at is null or ba.ends_at::date >= ${today}) limit 1`, [b.id, cap])
  return r.rowCount! > 0
}
async function has(b: R, cap: string): Promise<boolean> {
  if (isAddons(b) && (await included(await planOf(b), cap))) return true
  return active(b, cap)
}
/** Agreement::planGives (لقدرةٍ غير POS) */
async function planGives(plan: R | null, key: string, policy: string): Promise<boolean> {
  if (key === C.CATALOG.POS) {
    if (plan === null || plan.code === 'basic') return false
    return policy === ADDONS ? included(plan, C.CATALOG.POS) : true
  }
  if (policy === ADDONS && C.CATALOG.FEATURE_KEYS.includes(key)) return included(plan, key)
  return allowedBy(plan as any, key)
}
const asObj = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v)
/** Agreement::feature */
async function agreementFeature(b: R, key: string): Promise<boolean | null> {
  const row = await agreementOf(b)
  const features = asObj(row?.features)
  if (!features || typeof features !== 'object' || Array.isArray(features) || !Object.hasOwn(features, key) || typeof features[key] !== 'boolean') return null
  const terms = asObj(row!.terms)
  const src = terms?.sources?.[key] === C.AGREEMENT.PLAN ? C.AGREEMENT.PLAN : 'custom'
  if (src === C.AGREEMENT.PLAN && Number(row!.reference_plan_id) !== Number(b.plan_id)) return planGives(await planOf(b), key, policyOf(b))
  return features[key]
}
/** PlanFeatures::allows */
export async function allows(b: R | null, key: string): Promise<boolean> {
  const sold = C.CATALOG.FEATURE_KEYS.includes(key)
  if (b) {
    const agreed = await agreementFeature(b, key)
    if (agreed !== null) return agreed || (sold && (await active(b, key)))
  }
  if (sold && b && isAddons(b)) return has(b, key)
  if (key === C.CATALOG.POS) return true
  return allowedBy((await planOf(b)) as any, key) || (sold && b !== null && (await active(b, key)))
}
/** PlanFeatures::map */
export async function featureMap(b: R | null): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {}
  for (const k of T5.KEYS) out[k] = await allows(b, k)
  out[C.CATALOG.POS] = await allows(b, C.CATALOG.POS)
  return out
}
export function isSoldFeature(key: string) { return C.CATALOG.FEATURE_KEYS.includes(key) }

// ───── WhatsAppFeature ─────
export async function servicePurchased(b: R): Promise<boolean> {
  if (await strictIntegrations(b)) return (await apiPurchased(b)) || (await businessAppPurchased(b))
  return (await allows(b, 'whatsapp')) || (isAddons(b) && (await has(b, C.CATALOG.OWN_NUMBER)))
}
export async function canUseOwnNumber(b: R): Promise<boolean> {
  if (!b.whatsapp_own_allowed) return false
  if (await strictIntegrations(b)) return (await apiPurchased(b)) || (await businessAppPurchased(b))
  return !isAddons(b) || (await servicePurchased(b))
}
export async function businessAppPurchased(b: R): Promise<boolean> {
  if (!(await strictIntegrations(b))) return canUseOwnNumber(b)
  return Boolean(b.whatsapp_own_allowed) && ((await active(b, C.CATALOG.WA_BUSINESS_APP)) || (await active(b, C.CATALOG.OWN_NUMBER)))
}
export async function apiPurchased(b: R): Promise<boolean> {
  if (!(await strictIntegrations(b))) return canUseOwnNumber(b)
  return Boolean(b.whatsapp_own_allowed) && ((await active(b, C.CATALOG.WA_API)) || (await active(b, C.CATALOG.OWN_NUMBER)))
}
