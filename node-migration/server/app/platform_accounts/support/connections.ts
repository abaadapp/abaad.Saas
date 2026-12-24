/**
 * C12 — واتساب وGoogle كما تعرضهما صفحةُ الشركة: WhatsAppController::businessView وPageController::googleView.
 * منقولٌ لمتجرٍ لم يُربط له رقم. ومتجرٌ له خطٌّ (أو تبنٍّ أو رابطُ عميل) يحتاج قفلَ الفوترة وفحصَ الربط (L-T11) ⇒ 501 مسمّى، ولا يُعرض له «غير مربوط».
 */
import { inboxAvailable, servicePurchased, type Shop } from '../../settings/business.js'
import { NotPortedData } from '../../t12/panel_props.js'
import { K } from '../constants.js'
import { env } from '../../console/ctx.js'
import { filled, int, iso, now, num, parse, trim, type P, type Row } from './ctx.js'
import { decryptString } from './crypt.js'
import { isAddons, shopOf } from './pricing.js'
const M = K.WhatsAppMode, Q = K.WhatsAppQuota, PK = K.WhatsAppPacks, G = K.GoogleBusiness
const setting = (x: P, key: string): Promise<string | null> => x.value('select value from settings where business_id is null and key = $1 order by id desc limit 1', [key])
const flag = async (x: P, key: string, dflt: boolean): Promise<boolean> => { const v = await setting(x, key); return v === null || v === '' ? dflt : v !== '0' }

async function ownAppFor(x: P, id: number): Promise<boolean> {
  const saved = await setting(x, 'whatsapp_merchant_link'), wanted = ['own_app', 'abaad_app'].includes(saved!) ? saved : env('WHATSAPP_MERCHANT_LINK', 'own_app') === 'abaad_app' ? 'abaad_app' : 'own_app'
  if (wanted === 'abaad_app') throw new NotPortedData('WhatsAppBillingTrials::launched — ربطُ التجّار عبر تطبيق أبعاد (L-T11)')
  return !trim(await setting(x, 'whatsapp_merchant_link_pilot')).split(/[\s,،]+/).map((i) => int(i)).includes(id)
}
async function locked(x: P, b: Row): Promise<boolean> {
  if (b.ends_at === null || parse(b.ends_at).endOf('day') >= now()) return false
  if (b.registration_source === 'self_signup' && !b.is_demo && !(await x.exists('select 1 from invoices where business_id = $1 and status = $2 and kind = $3', [b.id, K.Billing.PAID, K.Billing.KIND_SUBSCRIPTION]))) return true
  if (String(await x.platform('auto_suspend', '1')) === '0') return false
  return parse(b.ends_at).endOf('day').plus({ days: Math.max(0, int(await x.platform('grace_days', 7))) }) < now()
}
/** WhatsAppFeature::canUseOwnNumber */
const ownNumber = (s: Shop, b: Row): boolean => Boolean(b.whatsapp_own_allowed) && (s.agreement?.strict_integrations || isAddons(b) ? servicePurchased(s) : true)
async function linkRefusal(x: P, s: Shop, b: Row): Promise<string | null> {
  if (await ownAppFor(x, Number(b.id))) return x.__('الرابط يعمل بعد نقل التجّار الجدد إلى تطبيق أبعاد، أو إضافة هذا المتجر إلى متاجر التجربة — من إعدادات المنصة، تبويب واتساب.')
  const config = trim(await setting(x, 'whatsapp_es_config_id')), set = (...keys: string[]) => keys.some((k) => filled(env(k, '')))
  if (!set('META_WHATSAPP_APP_ID', 'META_APP_ID') || !set('META_WHATSAPP_APP_SECRET', 'META_APP_SECRET') || !(/^[0-9]{5,25}$/.test(config) || set('META_WHATSAPP_CONFIG_ID', 'META_WHATSAPP_EMBEDDED_CONFIG_ID'))) return x.__('الربط بضغطة غير جاهز — أكمل إعداده من إعدادات المنصة، تبويب واتساب.')
  if (['معطل', 'معطّل', K.Business.AWAITING_PAYMENT].includes(b.status) || (await locked(x, b))) return x.__('حساب المتجر موقوف أو بانتظار السداد — لا يُربط رقمه الآن.')
  return ownNumber(s, b) ? null : x.__('ربط رقم المتجر غير متاح له — فعّل صلاحية رقمه الخاص، أو أضف خدمته إن كانت تُباع له إضافةً.')
}
async function quota(x: P, b: Row) {
  const own = b.whatsapp_monthly_limit, dflt = await platformDefault(x), asked = own === null ? dflt : Number(own), limit = asked < 0 ? Q.UNLIMITED : asked, unlimited = limit === Q.UNLIMITED
  const used = int(await x.value('select used from whatsapp_usage_periods where business_id = $1 and period_year = $2 and period_month = $3 limit 1', [b.id, now().year, now().month])), credits = int(b.whatsapp_message_credits), gone = !unlimited && used >= limit
  return { used, limit, unlimited, remaining: unlimited ? null : Math.max(0, limit - used), percentage: unlimited || limit <= 0 ? null : Math.min(100, Math.round((used / limit) * 100)), credits, monthly_exhausted: gone, is_exhausted: gone && credits <= 0 }
}
const platformDefault = async (x: P): Promise<number> => { const v = await setting(x, Q.DEFAULT_KEY); return v === null || v === '' ? Q.FALLBACK_DEFAULT : int(v) }

export async function whatsappView(x: P, b: Row) {
  for (const t of ['whatsapp_connections', 'whatsapp_sender_adoptions', 'whatsapp_client_links']) if (await x.exists(`select 1 from ${t} where business_id = $1`, [b.id])) throw new NotPortedData(`WhatsAppController::businessView — للمتجر صفٌّ في ${t} (قفلُ الفوترة وفحصُ الربط: L-T11)`)
  const s = (await shopOf(x, b.id))!, shared = b.whatsapp_shared_allowed === null || Boolean(b.whatsapp_shared_allowed), mode = !shared || b.whatsapp_mode === M.BUSINESS_OWN ? M.BUSINESS_OWN : M.ABAAD_SHARED, why = await linkRefusal(x, s, b)
  const price = await setting(x, PK.PRICE_KEY), size = await setting(x, PK.SIZE_KEY), given = (v: string | null) => v !== null && v !== ''
  return {
    enabled: Boolean(b.whatsapp_enabled), mode: b.whatsapp_mode, effective_mode: mode, own_allowed: Boolean(b.whatsapp_own_allowed), shared_allowed: shared, limit_override: b.whatsapp_monthly_limit, platform_default: await platformDefault(x), usage: await quota(x, b),
    packs: (await x.q('select p.*, i.number as invoice_number from whatsapp_message_packs p left join invoices i on i.id = p.invoice_id where p.business_id = $1 order by p.id desc limit 10', [b.id])).map((p) => ({
      id: p.id, messages: Number(p.messages), amount: num(p.amount), status: p.status, invoice_number: p.invoice_number, requested_by_name: p.requested_by_name, created_at: p.created_at?.slice(0, 10) ?? null })),
    pack_offer: { size: Math.max(1, given(size) ? int(size) : PK.FALLBACK_SIZE), price: Math.max(0, given(price) ? num(price) : PK.FALLBACK_PRICE) }, own_connection: null, own_health: null, billing: null, billing_review: null, billing_reviews: [],
    own_eligible: ownNumber(s, b), own_needs_addon: isAddons(b) && !servicePurchased(s), inbox_available: b.whatsapp_enabled === null ? servicePurchased(s) : Boolean(inboxAvailable(s)), client_link: { can: why === null, why, hours: K.WhatsAppClientLinks.HOURS, link: null },
    sender: {
      sends_from: mode === M.BUSINESS_OWN ? 'own' : 'shared', billing: null, phone: null, own_app: false, state: 'none', steps: [], code: null, blocking: null, checked_at: null, adopted_at: null, problem: null,
      shared_possible: shared && (await flag(x, 'whatsapp_shared_enabled', true)) && (await x.exists(`select 1 from whatsapp_connections where owner_type = $1 and purpose = $2 and status = 'active'`, [M.OWNER_PLATFORM, M.PURPOSE_NOTIFICATIONS])), history: [], lines: [],
    },
  }
}

export async function googleView(x: P, b: Row) {
  const branches = await x.column('select id from branches where business_id = $1 and deleted_at is null', [b.id]), shop = new Map((await x.q(`select key, value from settings where business_id = $1 and key in ('google_api_key', 'google_enabled')`, [b.id])).map((r) => [r.key, r.value]))
  const count = async (where: string) => Number(await x.value(`select count(*) from branch_google_places where ${where} and branch_id = any($1)`, [branches])), key = ownKey(shop.get('google_api_key')), chosen = trim(shop.get('google_enabled') ?? '')
  const a = await x.one('select * from google_business_accounts where business_id = $1 limit 1', [b.id]), token = a !== null && filled(a.refresh_token) && filled(decryptString(a.refresh_token)), live = a !== null && a.revoked_at === null && token, reconnect = a !== null && a.revoked_at === null && !token, locations = await count('gbp_location is not null')
  const configured = ['CLIENT_ID', 'CLIENT_SECRET', 'REDIRECT'].every((k) => filled(env('GOOGLE_BUSINESS_' + k, '')))
  return {
    maps: { hasKey: key !== null, enabled: chosen === '' ? key !== null : chosen === '1', linkedBranches: await count('unlinked_at is null'), branches: branches.length },
    business: {
      configured, state: !configured ? G.UNAVAILABLE : reconnect ? G.RECONNECT : !live ? G.OFF : a!.api_blocked_at !== null ? G.API_BLOCKED : locations === 0 ? G.LINK_BRANCHES : G.READY,
      connected: live, reconnect, apiBlocked: (a?.api_blocked_at ?? null) !== null, locations, syncedAt: iso(a?.synced_at ?? null), error: filled(a?.last_error ?? null) || (await count('gbp_sync_error is not null')) > 0,
    },
  }
}
function ownKey(stored: string | null | undefined): string | null {
  if (trim(stored) === '') return null
  try { const key = trim(decryptString(trim(stored))); return key === '' ? null : key } catch { return null }
}
