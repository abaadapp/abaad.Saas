/** C9 — app/Support/Website/Domains.php وManualDnsProvider: عنوانُ المتجر عند أبعاد ونطاقُه الخاصّ، وأيُّهما الرئيسيّ */
import { randomBytes } from 'node:crypto'
import { promises as dns } from 'node:dns'
import { domainToASCII } from 'node:url'
import { lower, mbStrlen, trim } from '../core/validation/php.js'
import type { Ctx } from '../settings/http.js'
import type { Queryable } from '../settings/business.js'
import { laravelBase } from '../t4/env.js'
import { config, exec, insert, nowText, NOW, row, rows, save, saveGroup, transaction, value, type Row } from './base.js'
import { K } from './constants.js'
import { cfg, fallbackUrl, slug as cleanSlug } from './storefront.js'

const D = K.SiteDomains
type T = Ctx['t']
export const custom = (bid: number, on?: Queryable) => row('select * from website_domains where business_id = $1 and type = $2 limit 1', [bid, D.CUSTOM], on)
export const customUrl = (d: Row) => `https://${d.normalized_hostname}`
export function platformHost(s: string | null | undefined): string | null { const v = lower(trim(s ?? '')); return v !== '' ? `${v}.${cfg.domain()}` : null }

export function normalize(raw: string | null | undefined): string | null {
  let host = lower(trim(raw ?? '')).replace(/^[a-z][a-z0-9+.\-]*:\/\//, '')
  for (const cut of ['/', '?', '#', ':']) host = host.split(cut)[0]
  host = host.replace(/^\.+|\.+$/g, '')
  if (host === '') return null
  const ascii = /^[\x00-\x7f]*$/.test(host) ? '' : domainToASCII(host) // idn_to_ascii لا يغيّر اللاتينيّ
  if (ascii !== '') host = lower(ascii)
  if (mbStrlen(host) > 253) return null
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host) ? host : null
}
/** صاحبُ المضيف: نطاقُه الخاصّ، ثمّ عنوانُه عند أبعاد */
export async function resolve(raw: string): Promise<number | null> {
  const host = normalize(raw)
  if (host === null) return null
  const id = await value('select business_id from website_domains where normalized_hostname = $1 limit 1', [host])
  if (id !== null) return id
  const suffix = `.${lower(cfg.domain())}`
  if (!host.endsWith(suffix)) return null
  const label = host.slice(0, -suffix.length)
  return label === '' || label.includes('.') ? null : value('select id from businesses where lower(site_slug) = $1 limit 1', [label])
}

// ───── المتاجرُ المثبَّتةُ على نطاقها الفرعيّ (config) ─────
function moved(): Map<number, string> {
  const out = new Map<number, string>()
  for (const [id, s] of Object.entries((K.storefront.subdomain_businesses ?? {}) as Row)) {
    const clean = typeof s === 'string' ? cleanSlug(s) : null
    if (/^[1-9]\d*$/.test(id) && clean !== null) out.set(Number(id), clean)
  }
  return out
}
async function pinHolds(bid: number, label: string): Promise<boolean> {
  const ids = (await rows('select id from businesses where id = $1 or site_slug = $2', [bid, label])).map((r) => r.id)
  return ids.length === 1 && ids[0] === bid
}
export async function pinnedLabel(bid: number): Promise<string | null> { const l = moved().get(bid); return l !== undefined && (await pinHolds(bid, l)) ? l : null }
export function reservedFor(s: string | null): number | null { const l = cleanSlug(s); return l === null ? null : ([...moved()].find(([, v]) => v === l)?.[0] ?? null) }
export async function pinnedBusiness(s: string | null): Promise<number | null> { const id = reservedFor(s); return id !== null && (await pinHolds(id, moved().get(id)!)) ? id : null }
export const movedToSubdomain = async (bid: number) => (await pinnedLabel(bid)) !== null
export const subdomainServed = async (bid: number) => cfg.subdomains() || (await movedToSubdomain(bid))

export async function canonical(bid: number, s: string | null = null): Promise<string | null> {
  const mine = await custom(bid)
  if (mine && mine.status === D.ACTIVE && cfg.customDomains()) return customUrl(mine)
  const pinned = await pinnedLabel(bid)
  if (pinned !== null) return `https://${platformHost(pinned)}`
  const v = trim((s ?? (await value('select site_slug from businesses where id = $1', [bid]))) ?? '')
  return v === '' ? null : cfg.subdomains() ? `https://${platformHost(v)}` : fallbackUrl(v)
}
function origin(u: string): string | null {
  const m = /^([a-z][a-z0-9+.-]*):\/\/(?:[^/?#@]*@)?([^/?#:]+)(?::(\d+))?/i.exec(u)
  return m ? `${m[1].toLowerCase()}://${m[2].toLowerCase()}${m[3] ? `:${m[3]}` : ''}` : null
}
export async function oldCartBridge(bid: number) {
  if (!(await movedToSubdomain(bid))) return null
  const to = origin((await canonical(bid)) ?? ''), from = origin(laravelBase)
  return to === null || from === null || to === from || !to.startsWith('https://') ? null : { from, to, url: `${from}/storefront/cart-bridge/${bid}` }
}

// ───── الربط ─────
export async function electPrimary(bid: number, on?: Queryable): Promise<void> {
  const d = await custom(bid, on)
  if (!d) return
  const primary = d.status === D.ACTIVE && cfg.customDomains()
  if (d.is_primary !== primary) await save('website_domains', d, { is_primary: primary }, { on })
}
export async function sync(bid: number, on?: Queryable): Promise<void> {
  const website = await value('select id from websites where business_id = $1 limit 1', [bid], on)
  await exec(`update website_domains set website_id = $2, updated_at = ${NOW} where business_id = $1 and website_id is null`, [bid, website], on)
  await electPrimary(bid, on)
}
/** يعيد رسالةَ الرفض أو null */
export async function attach(t: T, bid: number, raw: string | null): Promise<string | null> {
  const host = normalize(raw)
  if (host === null) { await detach(bid); return null }
  if (host.endsWith(`.${lower(cfg.domain())}`)) return t('هذا عنوانٌ من عناوين أبعاد — اكتب نطاقك الذي تملكه، أو احجز اسمك من «عنوان متجرك».')
  const taken = await row(
    `select 1 from website_domains where normalized_hostname = $2 and business_id <> $1 union all select 1 from settings where business_id is not null and business_id <> $1 and key = 'site_domain' and lower(value) = $2 limit 1`,
    [bid, host]
  )
  if (taken) return t('هذا النطاق مسجَّلٌ لمتجرٍ آخر — إن كان لك فراسِلنا.')
  const website = await value('select id from websites where business_id = $1 limit 1', [bid])
  await transaction(async (tx) => {
    let d = await custom(bid, tx)
    if (d && d.normalized_hostname !== host) { await exec('delete from website_domains where id = $1', [d.id], tx); d = null }
    const data = { business_id: bid, website_id: website, hostname: trim(raw ?? ''), type: D.CUSTOM, provider: 'manual' }
    if (d) await save('website_domains', d, data, { on: tx })
    else await insert('website_domains', { normalized_hostname: host, ...data, status: D.PENDING, verification_token: randomBytes(16).toString('hex') }, tx)
    await saveGroup(bid, 'website', { site_domain: host }, tx)
    await electPrimary(bid, tx)
  })
  return null
}
export async function detach(bid: number): Promise<void> {
  const d = await custom(bid)
  await transaction(async (tx) => {
    if (d) await exec('delete from website_domains where id = $1', [d.id], tx)
    await saveGroup(bid, 'website', { site_domain: '' }, tx)
    await electPrimary(bid, tx)
  })
}

// ───── ManualDnsProvider ─────
export type Resolver = (host: string, type: 'A' | 'CNAME') => Promise<string[]>
/** بديلُ الاختبار C9_DNS: {"host":["target",…]} — غائبٌ لا سجلَّ له، وnull تعذّر سؤالُه */
const resolver: Resolver = async (host, type) => {
  const stub = config('C9_DNS')
  if (!stub) return type === 'A' ? dns.resolve4(host) : dns.resolveCname(host)
  const v = JSON.parse(stub)[host]
  if (v === null) throw Object.assign(new Error('dns'), { code: 'ESERVFAIL' })
  return (v ?? []).filter((s: string) => /^[\d.]+$/.test(s) === (type === 'A'))
}
async function lookup(host: string): Promise<string[] | null> {
  const out: string[] = []
  for (const type of ['A', 'CNAME'] as const) try { out.push(...(await resolver(host, type))) } catch (e: any) { if (!['ENOTFOUND', 'ENODATA'].includes(e.code)) return null }
  return out
}
async function verdict(t: T, host: string): Promise<{ status: string; reason: string | null }> {
  const connect = cfg.connect().toLowerCase(), ip = cfg.connectIp(), records = await lookup(host)
  if (records === null) return { status: D.VERIFYING, reason: t('لم نتمكّن من قراءة سجلّات هذا النطاق الآن — نعيد المحاولة') }
  const seen = records.map((r) => r.replace(/^\.+|\.+$/g, '').toLowerCase())
  if (seen.some((r) => r !== '' && (r === connect || (ip !== '' && r === ip)))) return { status: D.ACTIVE, reason: null }
  return records.length ? { status: D.FAILED, reason: t('هذا النطاق يشير إلى مكانٍ آخر — راجع السجلّ الذي أضفته') } : { status: D.VERIFYING, reason: t('لم يظهر السجلّ بعد — قد يستغرق انتشارُه ساعات') }
}
export async function check(t: T, d: Row): Promise<Row> {
  if (d.type === D.PLATFORM) return d
  const r = await verdict(t, d.normalized_hostname)
  await save('website_domains', d, { status: r.status, failure_reason: r.reason, last_checked_at: nowText(), verified_at: r.status === D.ACTIVE ? (d.verified_at ?? nowText()) : null })
  await electPrimary(d.business_id)
  return d
}
const LABELS: Record<string, string> = { [D.ACTIVE]: 'متصل', [D.VERIFYING]: 'جارٍ الربط', [D.FAILED]: 'يحتاج إجراء' }
export const label = (t: T, d: Row) => t(LABELS[d.status] ?? 'بانتظار التوجيه')
function instructions(d: Row) {
  const host = d.normalized_hostname as string, connect = cfg.connect(), ip = cfg.connectIp()
  if (host.split('.').length > 2) return [{ type: 'CNAME', name: host.split('.')[0], value: connect }]
  return ip !== '' ? [{ type: 'A', name: '@', value: ip }] : [{ type: 'CNAME', name: 'www', value: connect }]
}
export async function state(t: T, bid: number) {
  const s = await value('select site_slug from businesses where id = $1', [bid]), host = platformHost((await pinnedLabel(bid)) ?? s), d = await custom(bid)
  return {
    platform: host !== null ? { host, url: `https://${host}` } : null,
    custom: d
      ? { id: d.id, host: d.hostname, url: customUrl(d), status: d.status, label: label(t, d), reason: d.failure_reason, checked_at: d.last_checked_at?.slice(0, 16) ?? null, records: d.status === D.ACTIVE ? [] : instructions(d) }
      : null,
    primary: await canonical(bid, s),
  }
}
