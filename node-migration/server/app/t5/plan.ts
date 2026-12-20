/**
 * T5-0 — جانب القراءة من PlanFeatures وPlanLimits. ما يُنقل: مسار السياسة السابقة (legacy) بلا اتفاق شركة ولا إضافات مشتراة؛
 * ما عداه (صفّ في subscription_agreements، أو pricing_policy = addons_v1، أو صفّ في business_addons) يرمي NotPorted فتُردّ الصفحة 501 بلا كتابة.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { db, pocRoot } from '../t4/env.js'
import { NotPorted } from '../t3/sale.js'

const C = JSON.parse(readFileSync(resolve(pocRoot, 't5/data/constants.json'), 'utf8')).PLAN as { KEYS: string[]; ENTERPRISE: string[]; POS: string }

/** PlanFeatures::allowedBy — الباقة الخالية من capabilities تفتح كلّ شيءٍ ما عدا ميزات المؤسّسات (تحتاج منحًا صريحًا) */
export function allowedBy(plan: { capabilities: any } | null, key: string): boolean {
  const granted = plan?.capabilities
  const list = Array.isArray(granted) ? granted : null
  if (C.ENTERPRISE.includes(key)) return list !== null && list.includes(key)
  if (plan === null || list === null) return true
  return list.includes(key)
}

/** نموذج الاتفاق والإضافات والسياسة: غير منقول — يُكشف فقط حين يوجد ما يلزم قراءته */
async function assertLegacy(bid: number, business: any) {
  if (business?.pricing_policy === 'addons_v1') throw new NotPorted('pricing policy addons_v1')
  if ((await db.query('select 1 from subscription_agreements where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('subscription agreement')
  if ((await db.query('select 1 from business_addons where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('business addons')
}

/** PlanFeatures::map — مفتاح لكلّ قدرة ثمّ pos (مفتوحة دائمًا في هذه السياسة) */
export async function featureMap(business: any): Promise<Record<string, boolean>> {
  const bid = Number(business?.id)
  await assertLegacy(bid, business)
  const plan = business?.plan_id ? (await db.query('select id, name, capabilities, max_branches, max_employees, max_products from plans where id = $1', [business.plan_id])).rows[0] ?? null : null
  const out: Record<string, boolean> = {}
  for (const k of C.KEYS) out[k] = allowedBy(plan, k)
  out[C.POS] = true
  return out
}

/** PlanFeatures::allows لقدرةٍ واحدة */
export async function allows(business: any, key: string): Promise<boolean> {
  return (await featureMap(business))[key] ?? false
}

/** PlanLimits::cap — سقف الباقة لمورد (بلا اتفاق ولا فروع إضافيّة مشتراة)؛ null = بلا سقف */
export async function cap(business: any, key: 'branches' | 'employees' | 'products'): Promise<number | null> {
  await assertLegacy(Number(business?.id), business)
  if (key === 'branches' && (await db.query("select 1 from business_addons where business_id = $1 limit 1", [business.id])).rowCount) throw new NotPorted('extra branches')
  const col = { branches: 'max_branches', employees: 'max_employees', products: 'max_products' }[key]
  const plan = business?.plan_id ? (await db.query(`select ${col} as v from plans where id = $1`, [business.plan_id])).rows[0] : null
  return plan?.v ? Number(plan.v) : null
}

/** PlanLimits::used */
export async function used(bid: number, key: 'branches' | 'employees' | 'products'): Promise<number> {
  const sql = {
    branches: 'select count(*) c from branches where business_id = $1 and deleted_at is null',
    employees: "select count(*) c from users where business_id = $1 and status = 'نشط' and deleted_at is null",
    products: 'select count(*) c from products where business_id = $1 and deleted_at is null',
  }[key]
  return Number((await db.query(sql, [bid])).rows[0].c)
}

/** PlanLimits::reached */
export async function reached(business: any, key: 'branches' | 'employees' | 'products'): Promise<boolean> {
  const c = await cap(business, key)
  return c !== null && (await used(Number(business.id), key)) >= c
}
