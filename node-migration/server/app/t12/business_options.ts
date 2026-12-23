/**
 * T12 — خيارات نماذج الشركة (إنشاء/تعديل): PageController::businessOptions وSubscriptionController::planOptions وSectors::active وNewMerchantSubscription::options.
 * سياسة التسعير «الإضافات» (addons_v1) غير منقولة: تُردّ 501 مسمّاة حين يكون مفتاح الإطلاق مفتوحًا — لا تُختلق.
 */
import { db } from '../t4/env.js'
import { roundN } from '../t5/round.js'
import { NotPortedData } from './panel_props.js'
import { BUSINESS_TYPES, STATUSES } from './businesses.js'

const num = (v: any) => Number(v)
export const CITIES = ['مسقط', 'صلالة', 'صحار', 'نزوى', 'صور']

/** Tenancy::platform */
async function platformSetting(key: string, fallback: string): Promise<string> {
  const v = (await db.query('select value from settings where business_id is null and key = $1 limit 1', [key])).rows[0]?.value
  return v === null || v === undefined || v === '' ? fallback : String(v)
}

/** SubscriptionController::planOptions */
export async function planOptions() {
  const rows = (await db.query('select * from plans order by id')).rows
  return rows.map((p: any) => ({
    label: p.name, value: num(p.id), monthly: num(p.monthly_price), semiannual: roundN(num(p.monthly_price) * 6, 3), yearly: num(p.yearly_price),
    features: Array.isArray(p.features) ? Object.values(p.features) : [], max_branches: p.max_branches, max_employees: p.max_employees, max_products: p.max_products,
    sector_id: p.sector_id === null ? null : num(p.sector_id),
  }))
}

/** Sectors::active */
export async function activeSectors() {
  return (await db.query('select id, name, name_en, icon from sectors where active = true order by sort, id')).rows.map((s: any) => ({ id: num(s.id), name: s.name, name_en: s.name_en, icon: s.icon }))
}

/** NewMerchantSubscription::options — السياسة القديمة وحدها */
export async function subscriptionOptions() {
  if ((await platformSetting('new_merchant_addon_pricing_enabled', '0')) === '1') throw new NotPortedData('NewMerchantSubscription::options — سياسة التسعير addons_v1 مفتوحة (PricingPolicy::blockers وكتالوج الإضافات)')
  const plans = (await db.query('select * from plans order by monthly_price')).rows
  const trial = Math.max(1, Number.parseInt(await platformSetting('trial_days', '14'), 10) || 0)
  const basic = (await db.query("select id from plans where code = 'basic' limit 1")).rows[0]?.id ?? null
  return {
    policy: 'legacy', trial_days: trial, basic_plan_id: basic === null ? null : num(basic),
    cycles: [{ value: 'monthly', label: 'شهري' }, { value: 'semiannual', label: 'نصف سنوي' }, { value: 'yearly', label: 'سنوي' }],
    plans: plans.map((p: any) => ({
      id: num(p.id), name: p.name, prices: { monthly: num(p.monthly_price), semiannual: roundN(num(p.monthly_price) * 6, 3), yearly: num(p.yearly_price) }, included: [], eligible: [],
    })),
  }
}

/** PageController::businessOptions */
export async function businessOptions() {
  return { types: BUSINESS_TYPES, cities: CITIES, statuses: STATUSES, plans: await planOptions(), sectors: await activeSectors(), subscription: await subscriptionOptions() }
}
