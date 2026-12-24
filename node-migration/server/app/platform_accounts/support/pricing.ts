/** C12 — app/Support/Addons/{Catalog,PricingPolicy,AdminGrants,Entitlements}.php وSectors.php وPlanLimits::exceededBy */
import { randomBytes } from 'node:crypto'
import { allowedBy as planAllows, limitUsed, loadShop, type LimitKey, type Shop } from '../../settings/business.js'
import { K } from '../constants.js'
import { carbon, DomainException, filled, invalid, json, mbLen, mbSub, now, num, parse, trim, truthy, type P, type Row } from './ctx.js'
import { numberFormat, round3 } from './money.js'
const C = K.Catalog, PP = K.PricingPolicy

// ───── Catalog ─────
export const unitPrice = (addon: Row, cycle: string): number =>
  cycle === 'yearly' ? num(addon.yearly_price) : cycle === 'semiannual' ? round3(num(addon.monthly_price) * 6) : num(addon.monthly_price)
export const cycleLabel = (cycle: string | null): string => (cycle === 'yearly' ? 'سنويًّا' : cycle === 'semiannual' ? 'نصف سنويًّا' : 'شهريًّا')
export function describe(x: P, addon: Row, en: boolean): string | null {
  const own = en && filled(addon.description_en) ? addon.description_en : addon.description
  if (filled(own)) return own
  const fallback = C.DESCRIPTIONS[addon.capability ?? ''] ?? null
  return fallback === null ? null : x.__(fallback)
}
export const counted = (unit: string): boolean => unit !== C.UNIT_STORE
export const capabilityOptions = (x: P) => Object.keys(C.CAPABILITIES).map((key) => ({ key, label: x.__(C.CAPABILITIES[key]) }))
/** Str::ulid — 48 بت للوقت و80 عشوائيّة بأبجديّة كروكفورد */
function ulid(): string {
  const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
  let t = Date.now(), head = ''
  for (let i = 0; i < 10; i++) { head = A[t % 32] + head; t = Math.floor(t / 32) }
  return head + [...randomBytes(16)].map((b) => A[b % 32]).join('')
}
export async function newCode(x: P): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = 'addon_' + ulid().toLowerCase()
    if (!(await x.exists('select 1 from subscription_addons where code = $1', [code]))) return code
  }
  throw new Error('subscription add-on code: no free code after 5 tries')
}

// ───── PricingPolicy ─────
export const enabled = async (x: P): Promise<boolean> => String(await x.platform(PP.SWITCH, '0')) === '1'
export const policyOf = (b: Row | null): string => (b && PP.POLICIES.includes(b.pricing_policy) ? b.pricing_policy : PP.LEGACY)
export const isAddons = (b: Row | null): boolean => policyOf(b) === PP.ADDONS
export type Check = { key: string; label: string; ok: boolean; problems: string[] }
export async function checks(x: P): Promise<Check[]> {
  const check = (key: string, label: string, problems: string[]): Check => ({ key, label: x.__(label), ok: problems.length === 0, problems })
  const basic = await x.one('select * from plans where code = $1 limit 1', [K.Plan.CODE_BASIC])
  if (!basic) return [check('basic_plan', 'الباقة الأساسيّة موجودة', [x.__('لا باقة أساسيّة برمز basic.')])]
  const priced = (await policyPrice(x, basic.id, PP.ADDONS)) ? [] : [x.__('سعر الباقة الأساسيّة في السياسة الجديدة لم يُعتمد.')]
  const caps = json(basic.capabilities)
  const capabilities = caps !== null && typeof caps === 'object' ? [] : [x.__('قدرات الباقة الأساسيّة غير محدّدة — حدّدها في شاشة الباقات.')]
  const pos = await x.one('select * from subscription_addons where capability = $1 limit 1', [C.POS])
  const mode = pos ? await x.value('select mode from subscription_addon_plans where subscription_addon_id = $1 and plan_id = $2 limit 1', [pos.id, basic.id]) : null
  const separate = mode === C.INCLUDED ? [x.__('نقطة البيع مشمولةٌ في الباقة الأساسيّة — والسياسة الجديدة تفصلها عنها. اجعلها «تُشترى» في الأساسيّة قبل الإطلاق.')]
    : mode !== C.ELIGIBLE ? [x.__('نقطة البيع ليست إضافةً تُشترى في الباقة الأساسيّة.')]
    : !pos!.for_sale || !pos!.for_new_merchants ? [x.__('نقطة البيع لا تُعرض للبيع للمتاجر الجديدة — اعرضها قبل الإطلاق.')] : []
  const unpriced = (await x.column(`select name from subscription_addons where for_sale = true and for_new_merchants = true and pricing = $1
    and (monthly_price is null or yearly_price is null or monthly_price <= 0 or yearly_price <= 0)`, [C.PAID])).map((n) => x.__('الإضافة المدفوعة «:n» بلا سعرٍ شهريّ وسنويّ.', { n }))
  return [
    check('basic_price', 'سعر الباقة الأساسيّة الجديدة معتمد', priced),
    check('basic_capabilities', 'قدرات الباقة الأساسيّة محدّدة', capabilities),
    check('pos_separate', 'نقطة البيع منفصلة عن الأساسيّة الجديدة ومعروضة للبيع', separate),
    check('catalog_priced', 'كل إضافة مدفوعة معروضة لها سعر شهري وسنوي', unpriced),
  ]
}
export const blockers = async (x: P, given?: Check[]): Promise<string[]> => (given ?? (await checks(x))).flatMap((c) => c.problems)
/** سياسةُ متجرٍ جديد */
export async function forNewMerchant(x: P): Promise<string> {
  try {
    if (!(await enabled(x))) return PP.LEGACY
    const b = await blockers(x)
    if (b.length) { x.note('warning', 'pricing policy: الإطلاق مفتوح وشرطُه ناقص — أُنشئ المتجر على السياسة السابقة', { blockers: b }); return PP.LEGACY }
    return PP.ADDONS
  } catch { return PP.LEGACY }
}
export async function setEnabled(x: P, on: boolean): Promise<void> {
  if (on) { const b = await blockers(x); if (b.length) throw new DomainException(x.__('لا يُفتح الإطلاق قبل اكتماله: :list', { list: b.join(' · ') })) }
  await x.putPlatform(PP.SWITCH, on ? '1' : '0')
  await x.log('updated', on ? 'فتح إطلاق سياسة الإضافات للمتاجر الجديدة' : 'أطفأ إطلاق سياسة الإضافات — المتاجر الجديدة على السياسة السابقة، ولا يُمسّ من خُتمت سياسته', { business_id: null })
}
export const policyPrice = (x: P, planId: any, policy: string) => x.one('select * from plan_policy_prices where plan_id = $1 and policy = $2 limit 1', [planId, policy])
export async function setPlanPrice(x: P, plan: Row, monthly: number, yearly: number): Promise<void> {
  if (monthly <= 0 || yearly <= 0) throw new DomainException(x.__('السعر الشهريّ والسنويّ أكبر من صفر.'))
  const row = await policyPrice(x, plan.id, PP.ADDONS), set = { monthly_price: round3(monthly), yearly_price: round3(yearly) }
  if (row) await x.save('plan_policy_prices', row, set, { monthly_price: 'dec3', yearly_price: 'dec3' })
  else await x.create('plan_policy_prices', { plan_id: plan.id, policy: PP.ADDONS, ...set })
  await x.log('updated', 'اعتمد سعر «' + plan.name + '» في سياسة الإضافات: ' + numberFormat(monthly, 3) + ' شهريًّا — ' + numberFormat(yearly, 3) + ' سنويًّا', { business_id: null, subject_id: plan.id })
}
export async function planPriceFor(x: P, business: Row, plan: Row | null, cycle: string): Promise<number> {
  if (!plan) return 0
  let monthly = num(plan.monthly_price), yearly = num(plan.yearly_price)
  if (isAddons(business)) {
    const row = await policyPrice(x, plan.id, PP.ADDONS)
    if (row) { monthly = num(row.monthly_price); yearly = num(row.yearly_price) }
    else if (plan.code === K.Plan.CODE_BASIC) throw new DomainException(x.__('سعر الباقة الأساسيّة في السياسة الجديدة لم يُعتمد — لا تُصدر فاتورة قبل اعتماده.'))
  }
  return cycle === 'yearly' ? yearly : cycle === 'semiannual' ? round3(monthly * 6) : monthly
}

// ───── Sectors ─────
export async function retail(x: P): Promise<Row> {
  return (await x.one('select * from sectors where code = $1 limit 1', [K.Sector.CODE_RETAIL]))
    ?? x.create('sectors', { code: K.Sector.CODE_RETAIL, name: 'التجارة والتجزئة', name_en: 'Retail & Commerce', icon: 'store', sort: 1, active: true, system: 'abaad' })
}
export const activeSectors = (x: P) => x.q('select * from sectors where active = true order by sort asc, id asc')
export async function onlySector(x: P): Promise<Row | null> {
  const active = await activeSectors(x)
  if (!active.length && !(await x.exists('select 1 from sectors'))) return retail(x)
  return active.length === 1 ? active[0] : null
}
export async function sectorForNew(x: P, planId: any): Promise<number> {
  const from = filled(planId) ? await x.value('select sector_id from plans where id = $1', [planId]) : null
  return Number(truthy(from) ? from : (await retail(x)).id)
}
export async function sectorFits(x: P, sectorId: any, planId: any): Promise<boolean> {
  if (!filled(sectorId) || !filled(planId)) return true
  const s = await x.value('select sector_id from plans where id = $1', [planId])
  return s === null || Number(s) === Number(sectorId)
}
export const sectorRefusal = (x: P) => x.__('هذه الباقة ليست من قطاع الشركة — اختر من باقات قطاعها.')
export async function assertPlanFits(x: P, sectorId: any, planId: any, field = 'plan_id'): Promise<void> {
  if (!(await sectorFits(x, sectorId, planId))) throw invalid(x, { [field]: sectorRefusal(x) })
}

// ───── PlanLimits / Entitlements ─────
/** متجرُ C4 ومعه ترتيبُ مفاتيح الاتفاق كما كُتب (to_jsonb يعيد ترتيبها، وهو يُكتب ثانيةً عند الحفظ) */
export async function shopOf(x: P, businessId: any): Promise<Shop | null> {
  const s = await loadShop(businessId === null ? null : Number(businessId), x.plain)
  if (s?.agreement) { const raw = (await x.one('select features, limits, terms from subscription_agreements where id = $1', [s.agreement.id]))!; for (const k of ['features', 'limits', 'terms']) s.agreement[k] = json(raw[k]) }
  return s
}
export const extraBranches = (s: Shop | null): number => (s ? s.addons.filter((a) => a.capability === C.BRANCHES).reduce((n, a) => n + a.quantity, 0) : 0)
/** PlanLimits::exceededBy — ما يتجاوزه المتجر من سقوف باقةٍ مقصودة */
export async function exceededBy(x: P, business: Row, plan: Row): Promise<string[]> {
  const over: string[] = [], shop = await shopOf(x, business.id)
  for (const [key, meta] of Object.entries(K.PlanLimits.LIMITS as Record<string, { column: string; label: string }>)) {
    if (!truthy(plan[meta.column])) continue
    const cap = Number(plan[meta.column]) + (key === 'branches' ? extraBranches(shop) : 0)
    const used = await limitUsed(x.plain, Number(business.id), key as LimitKey)
    if (used > cap) over.push(x.__(':label :used من :cap', { label: x.__(meta.label), used, cap }))
  }
  return over
}

// ───── AdminGrants ─────
export const planRow = (p: Row | null): Row | null => (p ? { ...p, capabilities: json(p.capabilities) } : null)
/** Agreement::planGives / PlanFeatures::allowedBy على صفّ الباقة */
export const allowedBy = (p: Row | null, key: string): boolean => planAllows(planRow(p), key)
export const includedIn = (x: P, plan: Row | null): Promise<string[]> => plan === null ? Promise.resolve([]) : x.column(`select a.capability from subscription_addon_plans p join subscription_addons a on a.id = p.subscription_addon_id
  where p.plan_id = $1 and p.mode = $2 and a.capability is not null`, [plan.id, C.INCLUDED])
export async function planOpens(x: P, from: Row | null, to: Row): Promise<boolean> {
  const had = await includedIn(x, from)
  if ((await includedIn(x, to)).some((k) => !had.includes(k))) return true
  for (const key of [...Object.keys(K.PlanFeatures.CAPABILITIES), ...K.PlanFeatures.ENTERPRISE]) if (allowedBy(to, key) && !allowedBy(from, key)) return true
  for (const cap of K.AdminGrants.CAPS) {
    const was = Number(from?.[cap] ?? 0), is = Number(to[cap] ?? 0)
    if (from !== null && was > 0 && (is === 0 || is > was)) return true
  }
  return false
}
/** ‎$after‎: تواريخُه نصوصٌ (Y-m-d…) أو null */
export async function grantOpens(x: P, business: Row, after: Row): Promise<string[]> {
  const opens: string[] = [], awaiting = K.Business.AWAITING_PAYMENT
  if (business.status === awaiting && 'status' in after && after.status !== awaiting) opens.push(x.__('حساب بانتظار السداد'))
  if (!isAddons(business)) return opens
  if (truthy(after.plan_id) && Number(after.plan_id) !== Number(business.plan_id)) {
    const to = await x.find('plans', after.plan_id)
    if (to && (await planOpens(x, await x.find('plans', business.plan_id), to))) opens.push(x.__('باقة «:plan»', { plan: to.name }))
  }
  if ('ends_at' in after && business.ends_at !== null) {
    const until = truthy(after.ends_at) ? carbon(after.ends_at).startOf('day') : null
    if (until === null || until > parse(business.ends_at).startOf('day')) opens.push(until ? x.__('مدة حتى :date', { date: until.toFormat('yyyy-MM-dd') }) : x.__('مدة بلا تاريخ انتهاء'))
  }
  return opens
}
export async function authorizeGrant(x: P, business: Row, after: Row, why: string | null): Promise<void> {
  const opens = await grantOpens(x, business, after)
  if (!opens.length) return
  const reason = trim(why)
  if (reason === '') throw invalid(x, { grant_reason: x.__('هذا التعديل يفتح بلا سداد: :what. رقِّ الباقة أو جدّدها من صفحة المتجر بفاتورتها، أو اكتب سبب المنحة الإدارية.', { what: opens.join('، ') }) })
  const until = 'ends_at' in after ? after.ends_at : business.ends_at
  if (!truthy(until) || carbon(until).endOf('day') < now()) throw invalid(x, { ends_at: x.__('المنحة تحتاج تاريخ انتهاء لم يمضِ.') })
  await x.log('updated', 'منحة إدارية لـ«' + business.name + '» بلا سداد: ' + opens.join('، ') + ' — حتى ' + carbon(until).toFormat('yyyy-MM-dd') + ' — ' + mbSub(reason, 150), { business_id: null, subject_id: business.id, subject_type: 'business' })
}
export { mbLen }
