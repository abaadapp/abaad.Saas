/** C12 — ما يسأله البيعُ عن القطاع والتطبيق: `Addons\IntegrationApps` و`Sectors::{of,plansFor,trialPlan}` و`Plan::cyclePrices`. وشاشاتُهما من متحكّمات Laravel المولَّدة (routes_c12.ts) */
import { K } from '../constants.js'
import { DomainException, now, num, parse, truthy, type P, type Row } from './ctx.js'
import { round3 } from './money.js'
const A = K.IntegrationApps, C = K.Catalog, B = K.Billing

type Prices = { monthly: number; semiannual: number; yearly: number }
/** ‎Plan::cyclePrices‎: نصفُ السنة بلا سعرٍ خاصٍّ ستّةُ أشهرٍ بسعر الشهر */
export const cyclePrices = (r: Row): Prices => ({ monthly: num(r.monthly_price), semiannual: (r.semiannual_price ?? null) === null ? round3(num(r.monthly_price) * 6) : num(r.semiannual_price), yearly: num(r.yearly_price) })
export const ofCycle = (p: Prices, cycle: string): number => (cycle === 'yearly' ? p.yearly : cycle === 'semiannual' ? p.semiannual : p.monthly)
const isBasic = (plan: Row | null): boolean => plan !== null && K.Plan.BASIC_CODES.includes(plan.code)

const technical = (a: Row): string => ((a.capability ?? null) !== null ? A.LIVE : a.code === A.GATEWAYS ? A.OPEN : a.code === A.SHIPPING ? A.PLANNED : A.SERVICE)
const isIntegration = (a: Row): boolean => a.kind === C.KIND_INTEGRATION
export function assertSellable(x: P, a: Row): void {
  const t = technical(a)
  if (!isIntegration(a) || (a.app_status === A.AVAILABLE && ![A.PLANNED, A.OPEN].includes(t))) return
  throw new DomainException(t === A.PLANNED ? x.__('«:n» لم يُنفَّذ في النظام بعد — لا يُضاف إلى اشتراك.', { n: a.name }) : t === A.OPEN ? x.__('«:n» متاحةٌ لكلّ الباقات — لا تُشترى.', { n: a.name }) : x.__('«:n» موقوفٌ عن الاشتراك الجديد.', { n: a.name }))
}
/** ما لم يُبنَ وما هو لكلّ الباقات لا يُمنح */
export const assertGrantable = (x: P, a: Row): void => { if ([A.PLANNED, A.OPEN].includes(technical(a))) assertSellable(x, a) }
/** ‎Sectors::of‎ */
export async function sectorsOf(x: P, b: Row): Promise<number[]> {
  return [...new Set([Number(b.sector_id ?? 0), ...(await x.column('select sector_id from business_sectors where business_id = $1 order by id', [b.id])).map(Number)])].filter((id) => id)
}
export async function fitsSectors(x: P, a: Row, sectorIds: number[]): Promise<boolean> {
  const allowed = (await x.column('select sector_id from subscription_addon_sectors where subscription_addon_id = $1', [a.id])).map(Number)
  return !allowed.length || !sectorIds.length || allowed.some((id) => sectorIds.includes(id))
}
async function onTrial(x: P, b: Row): Promise<boolean> {
  if (await x.exists('select 1 from invoices where business_id = $1 and status = $2 and kind = $3 limit 1', [b.id, B.PAID, B.KIND_SUBSCRIPTION])) return false
  if (b.registration_source === K.Business.SOURCE_SELF_SIGNUP && !b.is_demo) return true
  return (await x.value(`select terms->>'mode' from subscription_agreements where business_id = $1 order by id asc limit 1`, [b.id])) === K.NewMerchantSubscription.TRIAL
}
/** تطبيقٌ مدفوعٌ لا يُباع وحدَه: يلزمه اشتراكٌ فعّالٌ في أبعاد */
export async function assertSubscribed(x: P, b: Row, a: Row): Promise<void> {
  if (!isIntegration(a)) return
  const stopped = ['معطل', 'معطّل', 'منتهي', K.Business.AWAITING_PAYMENT].includes(b.status) || (b.ends_at !== null && parse(b.ends_at).endOf('day') < now())
  if (stopped || (await onTrial(x, b))) throw new DomainException(x.__('«:n» يحتاج اشتراكًا فعّالًا في أبعاد — رقِّ التجربة أو جدّد الاشتراك أوّلًا.', { n: a.name }))
}
/** ‎Sectors::trialPlan‎ لقطاعٍ واحد (نموذجُ «إضافة شركة»): أساسيّةُ قطاعه؛ والتجزئةُ على الأساسيّة كما كانت */
export async function trialPlan(x: P, sectorId: number): Promise<number | null> {
  const basic = await x.one('select id, sector_id from plans where code = $1 limit 1', [K.Plan.CODE_BASIC])
  if (!sectorId || (basic && Number(basic.sector_id) === sectorId)) return basic?.id ?? null
  const plans = await x.q('select id, code from plans where for_new_subscriptions = true and sector_id = $1 order by monthly_price asc, id asc', [sectorId])
  return (plans.find((p) => isBasic(p)) ?? plans[0] ?? basic)?.id ?? null
}
/** ‎PricingPolicy::lockOf‎: سعرٌ ثُبّت لمشتركٍ قائمٍ حين تغيّر سعرُ باقته للجديد */
export async function lockOf(x: P, businessId: any, planId: any): Promise<Prices | null> {
  const row = truthy(businessId) ? await x.one('select * from plan_price_locks where business_id = $1 and plan_id = $2 limit 1', [businessId, planId]) : null
  return row && cyclePrices(row)
}
