/** C12 — app/Support/PlatformBilling.php وPlatform/PlatformInvoiceDesign.php وPlatformDocuments::provider */
import { has, mimeOf, read, size } from './files.js'
import { K } from '../constants.js'
import { int, num, str, trim, truthy, type P } from './ctx.js'
import { normalizeTheme } from './theme.js'
const PB = K.PlatformBilling, D = K.PlatformInvoiceDesign

// ───── PlatformBilling ─────
export async function billingSettings(x: P): Promise<Record<string, string | null>> {
  const keys = [...Object.keys(PB.RULES), PB.LOGO, 'app_name']
  const rows = new Map((await x.q('select key, value from settings where business_id is null and key = any($1)', [keys])).map((r) => [r.key, r.value]))
  return Object.fromEntries(keys.map((k) => [k, trim(rows.get(k)) === '' ? null : trim(rows.get(k))]))
}
export const vatRate = async (x: P): Promise<number> => Math.max(0, num(await x.platform('platform_vat_rate', 0)))
export const validDays = async (x: P): Promise<number> => Math.max(1, Math.min(90, int(await x.platform('signup_quote_valid_days', 0)) || 30))
export async function billingSnapshot(x: P) {
  const s = await billingSettings(x)
  const bank = Object.fromEntries(Object.entries({ bank: s.billing_bank_name, name: s.billing_bank_account_name, number: s.billing_bank_account_number, iban: s.billing_bank_iban }).filter(([, v]) => truthy(v)))
  return {
    app_name: truthy(s.app_name) ? s.app_name! : x.__('أبعاد'), logo: s[PB.LOGO], payment_methods: s.invoice_payment_methods,
    bank: Object.keys(bank).length ? bank : null, vat_number: s.billing_vat_number, footer: s.signup_quote_footer,
  }
}
/** شعارُ المنصّة مضمَّنًا data: — من قرص public لنسخة Laravel */
export function logoData(raw: string | null): string | null {
  const path = trim(raw)
  if (path === '') return null
  if (path.startsWith('data:')) return path
  try {
    if (has('public', path) && size('public', path) <= PB.INLINE_MAX) { const b = read('public', path)!; return 'data:' + (mimeOf(b) || 'image/png') + ';base64,' + b.toString('base64') }
  } catch { /* كما في Laravel: ورقةٌ بلا شعار */ }
  return null
}

// ───── PlatformInvoiceDesign ─────
const BOOLS: string[] = D.BOOLS
/** FILTER_VALIDATE_BOOLEAN */
export const phpBool = (v: any): boolean => (typeof v === 'boolean' ? v : /^(1|true|on|yes)$/i.test(trim(v)))
async function mandatory(x: P, d: Record<string, any>) { d.show_cr = true; if ((await vatRate(x)) > 0) d.show_vat_no = true; return d }
export async function designSettings(x: P): Promise<Record<string, any>> {
  const rows = new Map((await x.q('select key, value from settings where business_id is null and key = any($1)', [D.FIELDS.map((f: string) => D.PREFIX + f)])).map((r) => [r.key, r.value]))
  const get = (f: string) => trim(rows.get(D.PREFIX + f)), flag = (f: string) => { const v = rows.get(D.PREFIX + f); return v === undefined || v === null || v === '' ? true : phpBool(v) }
  const out: Record<string, any> = {
    display_name: get('display_name'), language: ['ar', 'en'].includes(get('language')) ? get('language') : (await billingSettings(x)).signup_quote_language === 'en' ? 'en' : 'ar',
    primary: normalizeTheme({ primary: truthy(get('primary')) ? get('primary') : null }).primary, accent: normalizeTheme({ accent: get('accent') }).accent,
    header: get('header'), footer: get('footer'), font_scale: K.FONTS.includes(get('font_scale')) ? get('font_scale') : 'عادي', payment_instructions: get('payment_instructions'),
  }
  for (const f of BOOLS) out[f] = flag(f)
  return mandatory(x, out)
}
export async function saveDesign(x: P, validated: Record<string, any>): Promise<void> {
  const put: Record<string, any> = Object.fromEntries(Object.entries(validated).filter(([k]) => D.FIELDS.includes(k)))
  for (const f of BOOLS) if (f in put) put[f] = phpBool(put[f])
  if ('show_cr' in put) put.show_cr = true
  if ('show_vat_no' in put && (await vatRate(x)) > 0) put.show_vat_no = true
  for (const [field, value] of Object.entries(put)) await x.putPlatform(D.PREFIX + field, typeof value === 'boolean' ? (value ? '1' : '0') : trim(value))
}
export const paperLanguage = async (x: P): Promise<string> => (await designSettings(x)).language
export async function provider(x: P) {
  const rows = new Map((await x.q(`select key, value from settings where business_id is null and key = any($1)`, [['official_email', 'phone', 'website', 'legal_name', 'legal_trade_name', 'legal_cr', 'legal_address']])).map((r) => [r.key, r.value]))
  const get = (k: string) => trim(rows.get(k))
  return { name: get('legal_name'), legal_name: get('legal_name'), trade_name: get('legal_trade_name'), cr: get('legal_cr'), address: get('legal_address'), email: get('official_email'), phone: get('phone'), website: get('website') }
}
export async function designSnapshot(x: P, override: Record<string, any> | null = null) {
  let design = await designSettings(x)
  if (override && Object.keys(override).length) {
    for (const [k, v] of Object.entries(override)) {
      if (!D.FIELDS.includes(k)) continue
      design[k] = BOOLS.includes(k) ? phpBool(v) : k === 'primary' ? normalizeTheme({ primary: truthy(v) ? v : null }).primary : k === 'accent' ? normalizeTheme({ accent: str(v) }).accent
        : k === 'language' ? (v === 'en' ? 'en' : 'ar') : k === 'font_scale' ? (K.FONTS.includes(v) ? v : 'عادي') : trim(v)
    }
    design = await mandatory(x, design)
  }
  const p = await billingSnapshot(x), s = await provider(x)
  return {
    design,
    seller: { legal_name: s.legal_name, trade_name: s.trade_name, cr: s.cr, address: s.address, email: s.email, phone: s.phone, website: s.website, app_name: p.app_name, vat_number: str(p.vat_number) },
    logo: design.show_logo ? logoData(p.logo) : null, bank: p.bank,
    payment_instructions: design.payment_instructions !== '' ? design.payment_instructions : str(p.payment_methods), footer: design.footer !== '' ? design.footer : str(p.footer),
    vat_rate: await vatRate(x), tokens_input: { primary: design.primary, accent: design.accent, scale: K.FONT_SCALE[design.font_scale] ?? 1 },
  }
}
