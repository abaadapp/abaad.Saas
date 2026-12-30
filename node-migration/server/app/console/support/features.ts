/** C3 — PlanFeatures::allows كاملةً: اتّفاقُ الشركة ثمّ سياسةُ الإضافات ثمّ الباقة ثمّ الإضافةُ المشتراة (نسخةُ t5/plan.ts تردّ NotPorted لغير السياسة السابقة) */
import type { Ctx, Row } from '../ctx.js'
import { day, now } from '../clock.js'

const FEATURE_KEYS = ['pos', 'website', 'marketing_tools', 'loyalty', 'whatsapp']
const ENTERPRISE = ['enterprise_transfers', 'enterprise_replenishment', 'enterprise_branch_analytics', 'enterprise_weekly_report', 'enterprise_alerts']
const json = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v)

function allowedBy(plan: Row | null, key: string): boolean {
  const granted = json(plan?.capabilities ?? null)
  const list = granted !== null && typeof granted === 'object' ? Object.values(granted) : null
  if (ENTERPRISE.includes(key)) return list !== null && list.includes(key)
  return plan === null || list === null ? true : list.includes(key)
}
/** Entitlements::active — إضافةٌ سارية اليوم تحمل هذه القدرة */
const active = async (x: Ctx, bid: number, key: string) => (await x.one(`select 1 from business_addons b join subscription_addons a on a.id = b.subscription_addon_id
  where b.business_id = $1 and a.capability = $2 and b.cancelled_at is null and b.starts_at <= $3 and (b.ends_at is null or b.ends_at >= $3) limit 1`, [bid, key, day(now())])) !== null
/** Entitlements::included — مشمولةٌ في الباقة نفسها */
const included = async (x: Ctx, plan: Row | null, key: string) => plan !== null && (await x.one(`select 1 from subscription_addon_plans p join subscription_addons a on a.id = p.subscription_addon_id where p.plan_id = $1 and p.mode = 'included' and a.capability = $2 limit 1`, [plan.id, key])) !== null

export async function allows(x: Ctx, business: Row | null, key: string): Promise<boolean> {
  const sold = FEATURE_KEYS.includes(key)
  const plan = business?.plan_id ? await x.one('select * from plans where id = $1', [business.plan_id]) : null
  if (business === null) return key === 'pos' ? true : allowedBy(null, key)
  const bid = Number(business.id), addons = business.pricing_policy === 'addons_v1'
  // Agreement::feature
  const row = await x.one('select * from subscription_agreements where business_id = $1 limit 1', [bid])
  const features = json(row?.features ?? null)
  if (row && features !== null && typeof features === 'object' && typeof features[key] === 'boolean') {
    let agreed: boolean = features[key]
    const source = json(row.terms ?? null)?.sources?.[key] ?? 'custom'
    if (source === 'plan' && Number(row.reference_plan_id ?? 0) !== Number(business.plan_id ?? 0)) {
      agreed = key === 'pos' ? (plan === null || ['basic', 'ecommerce_basic'].includes(plan.code) ? false : addons ? await included(x, plan, 'pos') : true)
        : addons && sold ? await included(x, plan, key) : allowedBy(plan, key)
    }
    return agreed || (sold && (await active(x, bid, key)))
  }
  if (sold && addons) return (await included(x, plan, key)) || (await active(x, bid, key))
  if (key === 'pos') return true
  return allowedBy(plan, key) || (sold && (await active(x, bid, key)))
}
