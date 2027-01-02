/**
 * التجربةُ المفتوحة (قرارُ المالك 2027-01-01): من سجّل بنفسه من الموقع يرى النظامَ كلَّه أربعةَ عشر يومًا، والتكاملاتُ منه.
 *
 * تُكتب في ما تقرؤه نسخُ القاعدة كلُّها أصلًا — اتفاقُ المتجر، ومِنَحُ الإضافات، ومفاتيحُ صفّه — فلا تُبدَّل واحدةٌ منها.
 * والانتهاءُ ليس هنا: من لم يدفع يُقفل حسابُه كلُّه بنهاية يومه الأخير (Tenancy::isUnpaidSelfSignup).
 *
 * وما فُتح للتجربة يُغلق ساعةَ يُدفع أوّلُ اشتراك، فيبقى ما في الباقة المشتراة: closeTrial عند كلّ بابٍ يُسدَّد منه، ومعها
 * subscriptions:expire كلَّ ليلةٍ لبابٍ نُسي. وما ضبطه مديرُ المنصّة بيده أثناءها (مصدرُه غيرُ `trial`) يبقى كما ضبطه.
 */
import { jsonEncode } from '../core/validation/php.js'
import { NOW } from './activity.js'
import { loadShop, planGives, type Queryable, type Shop } from './business.js'
import { C } from './constants.js'

type Row = Record<string, any>
const { PLAN, CUSTOM, UNLIMITED } = C.AGREEMENT
/** مصدرُ ما فتحته التجربة: كلُّ قارئٍ يراه ضبطًا خاصًّا، ونحن نعرف به ما نُغلق */
const TRIAL = 'trial'
export const TRIAL_REASON = 'التجربة المفتوحة'
const LIMITS = { branches: 'max_branches', employees: 'max_employees', products: 'max_products' } as const
/** سقوفُ التجربة: فرعٌ واحدٌ وأربعةُ موظّفين غيرُ صاحب المتجر (المالك، 2027-01-02) ولو كانت الباقةُ أوسع، والمنتجاتُ اختيارُنا. والسقفُ يعدّ صاحبَ المتجر، فهو خمسة */
const ROOM: Record<keyof typeof LIMITS, number> = { branches: 1, employees: 5, products: 2000 }
/**
 * ما يفتحه مديرُ المنصّة لمتجرٍ من صفحته، واحدًا واحدًا. و`boutique_components_enabled` ليس منها: إطفاؤه بعد أن تُربط به باقةٌ
 * يُسقط حصّةَ البوتيك من بيعها، وفتحُه ينتظر اعتمادَ معالجته الضريبيّة (businesses.ts › assertComponentsMayOpen)
 */
const FLAGS = [
  'boutiques_enabled',
  'gift_orders_enabled',
  'order_notes_and_edits_enabled',
  'thermal_delivery_note_enabled',
  'customer_invoice_preparation_enabled',
]
/** ما يفتحه الاتفاقُ بالميزات لا بالإضافات؛ والفروعُ الزائدةُ سقفُها أعلاه */
const NOT_GRANTED: string[] = [...C.CATALOG.FEATURE_KEYS, C.CATALOG.BRANCHES]

/** ما تعطيه الباقةُ وحدَها، وبـopen ما تعطيه التجربة */
export function sealed(shop: Shop, keys: string[], open = false) {
  const features: Row = {}
  const sources: Row = {}
  for (const key of keys) {
    features[key] = open || planGives(shop, key)
    sources[key] = open ? TRIAL : PLAN
  }
  const limits: Row = {}
  const limitSources: Row = {}
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const cap = Number(shop.plan?.[LIMITS[key]] ?? 0)
    limits[key] = open ? { mode: CUSTOM, value: ROOM[key] } : cap ? { mode: CUSTOM, value: cap } : { mode: UNLIMITED }
    limitSources[key] = open ? TRIAL : PLAN
  }
  return { features, sources, limits, limitSources }
}

/** الإضافاتُ والمفاتيح؛ والميزاتُ يكتبها sealAgreement بـopen في المعاملة نفسِها */
export async function openTrial(q: Queryable, businessId: number): Promise<void> {
  // تنتهي بنهاية المتجر: من أُقفل حسابُه لا يبقى ردُّه الآليُّ يعمل في واتساب، وذلك البابُ يسأل الإضافةَ لا الحساب
  await q.query(
    `insert into business_addons (business_id, subscription_addon_id, quantity, source, cycle, unit_price, starts_at, ends_at, renews, reason, created_at, updated_at)
     select $1, a.id, 1, 'grant', null, 0, (now() at time zone '${C.APP_TZ}')::date, b.ends_at, false, $2, ${NOW}, ${NOW}
       from subscription_addons a join businesses b on b.id = $1 where a.capability is not null and not (a.capability = any($3)) order by a.id`,
    [businessId, TRIAL_REASON, NOT_GRANTED]
  )
  await q.query(
    `update businesses set ${FLAGS.map((f) => `${f} = true`).join(', ')}, customer_invoice_preparation_enabled_at = ${NOW} where id = $1`,
    [businessId]
  )
}

/** مُدّت التجربةُ أو قُصّرت: ما فُتح لها يتبعها. ومن لا تجربةَ مفتوحةً له لا صفَّ له هنا */
export async function followTrial(q: Queryable, businessId: number): Promise<void> {
  await q.query(
    `update business_addons e set ends_at = b.ends_at, updated_at = ${NOW} from businesses b
      where b.id = e.business_id and e.business_id = $1 and e.source = 'grant' and e.reason = $2 and e.cancelled_at is null and e.ends_at is distinct from b.ends_at`,
    [businessId, TRIAL_REASON]
  )
}
/** يُغلق ما فتحته التجربةُ ويبقى ما في الباقة. false: لا تجربةَ مفتوحةً هنا، ولم يُمسّ شيء */
export async function closeTrial(q: Queryable, businessId: number): Promise<boolean> {
  const held = (
    await q.query(
      `select a.*, a.terms::jsonb as terms from subscription_agreements a where a.business_id = $1 for update`,
      [businessId]
    )
  ).rows[0]
  const terms: Row = held?.terms ?? {}
  if (!terms.open_trial) return false
  await q.query(
    `update business_addons set cancelled_at = ${NOW}, renews = false, updated_at = ${NOW} where business_id = $1 and source = 'grant' and reason = $2 and cancelled_at is null`,
    [businessId, TRIAL_REASON]
  )
  // بوتيكٌ أُنشئ في التجربة يبقى يُدار ويُسوّى: قسمُه يبقى لمن عنده بوتيك ولو أُطفئ المفتاح
  await q.query(`update businesses set ${FLAGS.map((f) => `${f} = false`).join(', ')} where id = $1`, [
    businessId,
  ])
  // وأوراقُ التجهيز المنتظرة لا صندوقَ يأخذها بعد الآن (businesses.ts › cancelPendingPrints)
  await q.query(`update print_jobs set status = 'cancelled', cancelled_at = ${NOW}, updated_at = ${NOW} where business_id = $1 and status = 'pending'`, [businessId])
  const shop = (await loadShop(businessId, q))!
  const now = sealed(shop, Object.keys(shop.agreement!.features ?? {}))
  const features: Row = { ...shop.agreement!.features }
  const limits: Row = { ...shop.agreement!.limits }
  const sources: Row = { ...terms.sources }
  const limitSources: Row = { ...terms.limit_sources }
  for (const key of Object.keys(sources))
    if (sources[key] === TRIAL) [features[key], sources[key]] = [now.features[key], PLAN]
  for (const key of Object.keys(limitSources))
    if (limitSources[key] === TRIAL) [limits[key], limitSources[key]] = [now.limits[key as keyof typeof LIMITS], PLAN]
  const { open_trial: _, ...rest } = terms
  const plan = shop.business.plan_id
  const version = Number(held.version) + 1
  await q.query(
    `update subscription_agreements set reference_plan_id = $2, features = $3, limits = $4, terms = $5, version = $6, updated_at = ${NOW} where id = $1`,
    [held.id, plan, jsonEncode(features), jsonEncode(limits), jsonEncode({ ...rest, sources, limit_sources: limitSources }), version]
  )
  const state = {
    reference_plan_id: plan,
    features,
    limits,
    sources,
    limit_sources: limitSources,
    renewal_price: held.renewal_price,
    cycle: held.cycle,
    agreed_total: held.agreed_total,
    strict_integrations: held.strict_integrations,
  }
  await q.query(
    `insert into subscription_agreement_versions (business_id, agreement_id, version, state, changes, source, reason, changed_by, changed_by_name, created_at)
     values ($1, $2, $3, $4, '[]', 'edit', $5, null, null, ${NOW})`,
    [businessId, held.id, version, jsonEncode(state), 'انتهت التجربة المفتوحة بأوّل اشتراكٍ مدفوع: بقي ما في الباقة']
  )
  return true
}
/** من دُفع اشتراكُه وبقيت تجربتُه مفتوحة */
export const LEFT_OPEN = `select a.business_id from subscription_agreements a
  where a.terms::jsonb ? 'open_trial' and exists (select 1 from invoices i where i.business_id = a.business_id and i.status = 'مدفوعة' and i.kind = 'اشتراك')`
/** انتهت تجربةُ من سجّل بنفسه ولم يدفع: شرطُ SQL على صفّ `businesses` باسم b (Tenancy::locked لهذا الصنف وحدَه). لا دخولَ له ولا أتمتة */
export const TRIAL_OVER = `(b.registration_source = 'self_signup' and not coalesce(b.is_demo, false) and b.ends_at is not null and b.ends_at < (now() at time zone '${C.APP_TZ}')::date
  and not exists (select 1 from invoices i where i.business_id = b.id and i.status = 'مدفوعة' and i.kind = 'اشتراك'))`
