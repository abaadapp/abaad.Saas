/** C9 — app/Support/Storefront.php: العنوانُ والأسماءُ المحجوزة، وما يخدمه المتجر، ومفاتيحُ config/storefront.php */
import { trim } from '../core/validation/php.js'
import { blockReason } from '../t4/tenancy.js'
import { laravelBase } from '../t4/env.js'
import { roundN } from '../t5/round.js'
import { featureAllowed, loadShop, type Shop } from '../settings/business.js'
import { config, group, row, type Row } from './base.js'
import { K } from './constants.js'

const S = K.Storefront
const FALSE = ['', '0', 'false', '(false)', 'empty', '(empty)']
const flag = (key: string) => { const v = config(key); return v !== null && !FALSE.includes(v.toLowerCase()) }
/** config('storefront.*') — البيئيُّ يُقرأ وقت الطلب، والباقي من الثوابت المولَّدة */
export const cfg = {
  domain: () => config('STOREFRONT_DOMAIN') ?? 'abaadapp.om',
  subdomains: () => flag('STOREFRONT_SUBDOMAINS'),
  customDomains: () => flag('STOREFRONT_CUSTOM_DOMAINS'),
  connect: () => config('STOREFRONT_CONNECT') ?? `connect.${config('STOREFRONT_DOMAIN') ?? 'abaadapp.om'}`,
  connectIp: () => config('STOREFRONT_CONNECT_IP', '') ?? '',
  currency: () => config('STOREFRONT_CURRENCY') ?? 'ر.ع',
  /** قوائمُ المتاجر بالمعرّف: ribbon_picks_businesses وأخواتها */
  has: (key: string, bid: number) => ((K.storefront as Row)[key] as unknown[]).includes(bid),
}
export function slug(input: string | null | undefined): string | null {
  let v = trim(input ?? '').replace(/[A-Z]/g, (c) => c.toLowerCase())
  v = v.replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '')
  return v.length < S.MIN || v.length > S.MAX || S.RESERVED.includes(v) ? null : v
}
export const fallbackUrl = (s: string | null) => (s && s !== '0' ? `${laravelBase}/s/${s}` : null)
export const url = (s: string | null) => (s && s !== '0' ? `https://${s}.${cfg.domain()}` : null)
export async function path(b: Row): Promise<string> {
  const site = await group(b.id, 'website')
  if (S.PATHS.includes(site.site_path)) return site.site_path
  return b.site_slug !== null && b.site_slug !== '' ? 'sub' : trim(site.site_domain) !== '' ? 'own' : ''
}
export function pricing() {
  const money = (key: string) => { const v = config(key, '0'); const n = v !== null && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : 0; return n > 0 ? roundN(n, 3) : 0 }
  const monthly = money('STOREFRONT_SUBDOMAIN_MONTHLY'), yearly = money('STOREFRONT_SUBDOMAIN_YEARLY')
  return { currency: cfg.currency(), subdomain: { monthly, yearly, free: monthly <= 0 && yearly <= 0 } }
}
export const businessRow = (bid: number) => row('select * from businesses where id = $1', [bid])
export const theme = (b: Row): string | null => (K.Business.THEMES.includes(b.storefront_theme) ? b.storefront_theme : null)
/** المتجرُ يعمل، والموقعُ في باقته، واشتراكُه غيرُ مقفل */
export async function serving(b: Row, shop?: Shop | null): Promise<boolean> {
  if (b.status !== 'نشط') return false
  if (!featureAllowed(shop ?? (await loadShop(b.id)), 'website')) return false
  return (await blockReason({ role: 'admin', status: 'نشط', deleted_at: null, business: b } as any)) === null
}
export const published = async (b: Row): Promise<boolean> => b.site_slug !== null && (await group(b.id, 'website')).store_on === '1'
export const hasPublished = async (bid: number) => (await row('select 1 from websites where business_id = $1 and published_version_id is not null limit 1', [bid])) !== null
export async function serves(b: Row): Promise<string> {
  if (!(await serving(b))) return S.SERVES_NONE
  if (theme(b) !== null) return (await published(b)) ? S.SERVES_THEME : S.SERVES_NONE
  if (await hasPublished(b.id)) return S.SERVES_BUILT
  return (await published(b)) ? S.SERVES_SIMPLE : S.SERVES_NONE
}
