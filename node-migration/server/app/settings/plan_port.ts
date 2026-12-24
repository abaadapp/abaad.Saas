/**
 * C4 — توقيعاتُ t5/plan.ts نفسُها فوق PlanFeatures وPlanLimits الكاملتين (business.ts): الاتفاقُ الموقَّع والإضافاتُ المشتراة وaddons_v1 تُحسب ولا تردّ 501.
 * لصاحب t5/plan.ts ‏(L-T5B): يكفي أن يصير ملفُّه ‎`export * from '../settings/plan_port.js'`‎ (PROGRESS-C4 §7).
 */
import { db } from '../t4/env.js'
import {
  allowedBy,
  featureMap as mapOf,
  limitCap,
  limitReached,
  limitUsed,
  loadShop,
  type LimitKey,
} from './business.js'

type Business = { id: number | string } | null | undefined
const shopOf = (b: Business) => loadShop(b ? Number(b.id) : null)

export { allowedBy }
export const featureMap = async (b: Business): Promise<Record<string, boolean>> =>
  mapOf(await shopOf(b))
export async function allows(b: Business, key: string): Promise<boolean> {
  const map = await featureMap(b)
  return map[key] ?? false
}
export const cap = async (b: Business, key: LimitKey): Promise<number | null> =>
  limitCap(await shopOf(b), key)
export const used = (bid: number, key: LimitKey): Promise<number> => limitUsed(db, bid, key)
export const reached = async (b: Business, key: LimitKey): Promise<boolean> =>
  limitReached(db, await shopOf(b), key)
