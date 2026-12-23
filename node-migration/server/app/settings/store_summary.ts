/**
 * C4 — ما تقرؤه صفحةُ الإعدادات من المتجر الإلكترونيّ: Storefront وCheckoutFields وStorePage وStoreReadiness وPaymobSettings::summary،
 * وMarketingSettings::group. قراءةٌ وحدها؛ والموقعُ نفسه لمساره.
 */
import { trim } from '../core/validation/php.js'
import { env } from '../console/ctx.js'
import { round3 } from '../t3/money.js'
import { C } from './constants.js'
import type { Ctx } from './http.js'
import { all, exists, first } from './rows.js'

type Row = Record<string, any>
type Site = Record<string, string>
const S = C.STORE

/** ‎MarketingSettings::group‎: المحفوظُ فوق الافتراض، وnull كأنّه لم يُحفظ */
export async function siteSettings(bid: number): Promise<Site> {
  const rows = await all(
    'select key, value from settings where business_id = $1 and key = any($2) order by id',
    [bid, Object.keys(S.WEBSITE)]
  )
  const saved = new Map(rows.map((r) => [r.key, r.value]))
  return Object.fromEntries(Object.entries(S.WEBSITE).map(([k, dflt]) => [k, saved.get(k) ?? dflt]))
}
const listOf = (raw: string) => raw.split(',').map(trim)

// ───── حقول إتمام الطلب ─────
export function fieldState(site: Site, field: string): string {
  if (site[S.SCHEDULE_ON] === '1' && (field === 'date' || field === 'slot')) return 'required'
  const raw = trim(site[`store_field_${field}`])
  if (S.FIELD_STATES.includes(raw)) return raw
  // ما كان قبل أن تُضبط الحقول
  if (field === 'area') return trim(site.store_delivery_areas) === '' ? 'optional' : 'required'
  return field === 'address' || field === 'date' ? 'required' : 'optional'
}
export const fieldStates = (site: Site) =>
  Object.fromEntries(S.FIELDS.map((f: string) => [f, fieldState(site, f)]))
export function fulfilments(site: Site): string[] {
  const asked = listOf(site.store_fulfil)
  const picked = S.FULFILMENTS.filter((f: string) => asked.includes(f))
  return picked.length ? picked : S.FULFILMENTS
}
/** ترتيبُ أقسام الصفحة */
export function pageOrder(bid: number, site: Site): string[] {
  const known = S.PICKS_BUSINESSES.includes(bid) ? S.SECTIONS : S.DEFAULT_ORDER
  const picked = [...new Set(listOf(site.store_sections))].filter((s) => known.includes(s))
  return picked.length ? picked : S.DEFAULT_ORDER
}

// ───── العنوان ─────
/** ‎Storefront::slug‎ */
export function slug(input: string): string | null {
  const v = trim(input)
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
  return v.length < S.SLUG_MIN || v.length > S.SLUG_MAX || S.RESERVED.includes(v) ? null : v
}
export function addressPath(shop: Row, site: Site): string {
  if (S.PATHS.includes(site.site_path)) return site.site_path
  if (shop.site_slug) return 'sub'
  return trim(site.site_domain) === '' ? '' : 'own'
}
const money = (key: string): number => {
  const n = Number(env(key, '0') || 0)
  return Number.isFinite(n) && n > 0 ? round3(n) : 0
}
const isPublished = (shop: Row, site: Site) => shop.site_slug !== null && site.store_on === '1'
export const themeOf = (shop: Row): string | null =>
  S.STORE_THEMES.includes(shop.storefront_theme) ? shop.storefront_theme : null

/** ما يُخدم على العنوان اليوم. ‎`serving`‎: المتجرُ نشطٌ واشتراكُه قائم وباقتُه تفتح الموقع */
export async function serves(c: Ctx, site: Site, serving: boolean): Promise<string> {
  const shop = c.shop.business
  if (!serving) return 'none'
  if (themeOf(shop)) return isPublished(shop, site) ? 'theme' : 'none'
  if (
    await exists(
      'select 1 from websites where business_id = $1 and published_version_id is not null limit 1',
      [c.bid]
    )
  )
    return 'built'
  return isPublished(shop, site) ? 'simple' : 'none'
}
export const pricing = () => {
  const [monthly, yearly] = [
    money('STOREFRONT_SUBDOMAIN_MONTHLY'),
    money('STOREFRONT_SUBDOMAIN_YEARLY'),
  ]
  return { currency: S.CURRENCY, subdomain: { monthly, yearly, free: monthly <= 0 && yearly <= 0 } }
}

// ───── بوّابة الدفع ─────
const filled = (v: unknown) => trim(String(v ?? '')) !== ''
export async function gateway(bid: number, checkout: boolean) {
  const row = await first(
    "select * from payment_gateways where business_id = $1 and provider = 'paymob' order by id limit 1",
    [bid]
  )
  const keys = row ? [row.public_key, row.secret_key, row.hmac_secret, row.card_integration_id] : []
  const ready = row !== null && row.active && keys.every(filled)
  const touched =
    row !== null &&
    (row.active ||
      [...keys, row.api_key, row.omannet_integration_id, row.apple_pay_integration_id].some(filled))
  return {
    state: ready ? 'ready' : touched ? 'partial' : 'off',
    card_ready: ready,
    apple_pay: filled(row?.apple_pay_integration_id),
    checkout,
    online: ready && checkout,
  }
}

// ───── جاهزيّة المتجر ─────
/** [المفتاح، التسمية، لماذا، ألازم، قسمُ الإعدادات] — من StoreReadiness::steps */
const READINESS: [string, string, string, boolean, string][] = [
  ['slug', 'عنوان متجرك', 'بلا عنوانٍ لا يُفتح متجرك من أيّ رابط.', true, 'website'],
  [
    'products',
    'صنفٌ معروضٌ واحد على الأقل',
    'متجرٌ بلا بضاعةٍ يفتحه زبونك فيجده خاليًا — ولا يعود إليه.',
    true,
    'website',
  ],
  [
    'fulfil',
    'طريقة استلامٍ واحدة',
    'توصيلٌ أو استلامٌ من المحلّ — بلا إحداهما لا يُتمّ أحدٌ طلبًا.',
    true,
    'website',
  ],
  [
    'pay',
    'طريقة دفعٍ واحدة',
    'بلا طريقةِ دفعٍ مفتوحة يتوقّف متجرك عن قبول الطلبات — ولا شيءَ في الصفحة يقول ذلك لزبونك.',
    true,
    'website',
  ],
  [
    'phone',
    'رقمٌ يُتّصل به',
    'يظهر في تذييل متجرك — وهو ما يفتحه زبونٌ حين يسأل عن طلبه.',
    true,
    'business',
  ],
  ['published', 'نشر المتجر', 'آخرُ خطوة — وقبلها لا يفتحه أحدٌ سواك.', true, 'website'],
  [
    'category',
    'فئةٌ فيها بضاعة',
    'بلا فئةٍ لا يُرسم قسم «تسوّق حسب الفئة» ولا زرُّ الاستكشاف في الواجهة.',
    false,
    'website',
  ],
  [
    'hero',
    'صورة الواجهة',
    'أوّلُ ما تقع عليه العين — وبلا اختيارك تُؤخذ من أوّل صنفٍ مبيعًا، أيًّا كان.',
    false,
    'website',
  ],
  [
    'about',
    'نبذة «عنّا»',
    'بلا نبذةٍ لا يُرسم قسم «عنّا» أصلًا — ولا يعرف زبونك من يشتري منه.',
    false,
    'website',
  ],
  [
    'hours',
    'ساعات العمل',
    'يقرؤها زبونك قبل أن يطلب توصيلًا في وقتٍ أنت مغلقٌ فيه.',
    false,
    'website',
  ],
  [
    'areas',
    'مناطق التوصيل',
    'بلا مناطقَ معدودة يكتب زبونك ما يشاء — وقد يكون خارج ما توصّل إليه.',
    false,
    'website',
  ],
  [
    'bank',
    'بيانات الحساب البنكي',
    'فتحتَ التحويل البنكي — وبلا بياناتٍ لا يعرف زبونك إلى أين يحوّل.',
    true,
    'website',
  ],
]
/** ما ينقص المتجرَ ليُفتح، ولصاحب الواجهة الخاصّة وحده */
export async function readiness(c: Ctx, site: Site, cardReady: boolean) {
  const shop = c.shop.business
  const SHOWN = 'business_id = $1 and active and published and deleted_at is null'
  const has = (key: string) => trim(site[key]) !== ''
  const transfers = site.store_pay_transfer === '1'
  const done: Record<string, boolean> = {
    slug: filled(shop.site_slug),
    products: await exists(`select 1 from products where ${SHOWN} limit 1`, [c.bid]),
    fulfil: true,
    pay: site.store_pay_cod === '1' || transfers || cardReady,
    phone: filled(shop.phone),
    published: site.store_on === '1',
    category: await exists(
      `select 1 from categories where business_id = $1 and id in (select category_id from products where ${SHOWN}) limit 1`,
      [c.bid]
    ),
    hero: has('store_hero_image'),
    about: has('store_about'),
    hours: has('store_hours'),
    areas: has('store_delivery_areas'),
    bank: has('store_bank'),
  }
  // المناطقُ لمن يوصل، والحسابُ لمن يقبل التحويل
  const skip = [fulfilments(site).includes(S.DELIVERY) ? '' : 'areas', transfers ? '' : 'bank']
  return READINESS.filter(([key]) => !skip.includes(key)).map(
    ([key, label, why, required, section]) => ({
      key,
      label: c.t(label),
      why: c.t(why),
      done: done[key],
      required,
      section,
    })
  )
}
