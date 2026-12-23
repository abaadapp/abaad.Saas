/** C7 — القسطُ الثابت: FixedAsset::monthlyDepreciation وdueThrough */
import { round3 } from '../../t3/money.js'

export const LIVE = 'نشط'
export const monthlyDepreciation = (cost: number, salvage: number, life: number) => (life > 0 ? round3((cost - salvage) / life) : 0)
export type Asset = { status: string; life_months: number; cost: number; salvage_value: number; accumulated: number; purchased_at: string; depreciated_through: string | null }
/** FixedAsset::dueThrough — الأشهرُ كاملةً من شهر الشراء (أو ما بعد آخر شهرٍ أُهلك) حتّى شهر ‎$through‎، ولا يتجاوز الباقي */
export function dueThrough(a: Asset, through: string): number {
  if (a.status !== LIVE || a.life_months <= 0) return 0
  const month = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7))
  const from = a.depreciated_through ? month(a.depreciated_through) + 1 : month(a.purchased_at)
  const months = Math.max(0, month(through) - from + (from <= month(through) ? 1 : 0))
  const remaining = Math.max(0, a.cost - a.salvage_value - a.accumulated)
  return round3(Math.min(months * monthlyDepreciation(a.cost, a.salvage_value, a.life_months), remaining))
}
