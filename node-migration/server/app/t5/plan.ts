/**
 * T5-0 — جانب القراءة من PlanFeatures وPlanLimits. صارت الدوالّ تفوّض إلى نسخة C4 الكاملة (settings/business.ts) التي تغطّي الاتفاق
 * والإضافات وسياسة addons_v1؛ فلا 501 لمتجرٍ له إضافة أو اتفاق (الموجودة ٣٤ من ١٦٠ صفحة GET تحت /admin).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, pocRoot } from '../t4/env.js'
import * as Shop from '../settings/business.js'

const C = JSON.parse(readFileSync(resolve(pocRoot, 't5/data/constants.json'), 'utf8')).PLAN as { KEYS: string[]; ENTERPRISE: string[]; POS: string }

/** PlanFeatures::allowedBy — الباقة الخالية من capabilities تفتح كلّ شيءٍ ما عدا ميزات المؤسّسات (تحتاج منحًا صريحًا) */
export function allowedBy(plan: { capabilities: any } | null, key: string): boolean {
  const granted = plan?.capabilities
  const list = Array.isArray(granted) ? granted : null
  if (C.ENTERPRISE.includes(key)) return list !== null && list.includes(key)
  if (plan === null || list === null) return true
  return list.includes(key)
}

/** PlanFeatures::map — مفتاح لكلّ قدرة ثمّ pos */
export async function featureMap(business: any): Promise<Record<string, boolean>> {
  return Shop.featureMap(await Shop.loadShop(business?.id ?? null))
}

/** PlanFeatures::allows لقدرةٍ واحدة */
export async function allows(business: any, key: string): Promise<boolean> {
  return (await featureMap(business))[key] ?? false
}

/** PlanLimits::cap؛ null = بلا سقف */
export async function cap(business: any, key: 'branches' | 'employees' | 'products'): Promise<number | null> {
  return Shop.limitCap(await Shop.loadShop(business?.id ?? null), key)
}

/** PlanLimits::used */
export async function used(bid: number, key: 'branches' | 'employees' | 'products'): Promise<number> {
  return Shop.limitUsed(db, bid, key)
}

/** PlanLimits::reached */
export async function reached(business: any, key: 'branches' | 'employees' | 'products'): Promise<boolean> {
  return Shop.limitReached(db, await Shop.loadShop(business?.id ?? null), key)
}
