import { promises as dns } from 'node:dns'
import { command, FAILED, OK } from '../define.js'
import { type Ctx, type Row, env } from '../ctx.js'
import { stamp } from '../clock.js'
import { chunk } from '../support/eloquent.js'

/** سؤالُ DNS بنوعيه. للاختبار بديلٌ محلّيّ (setResolver) */
export type Resolver = (host: string, type: 'A' | 'CNAME') => Promise<string[]>
let resolver: Resolver = (host, type) => (type === 'A' ? dns.resolve4(host) : dns.resolveCname(host))
export const setResolver = (f: Resolver) => { resolver = f }
/** [] = لا سجلَّ بعد، وnull = تعذّر السؤال (dns_get_record تعيد false) */
async function lookup(host: string): Promise<string[] | null> {
  const out: string[] = []
  for (const type of ['A', 'CNAME'] as const) try { out.push(...(await resolver(host, type))) } catch (e: any) { if (e.code === undefined) throw e; if (!['ENOTFOUND', 'ENODATA'].includes(e.code)) return null }
  return out
}

const on = (key: string) => { const v = env(key); return v !== null && !['', '0', 'false', '(false)', 'empty', '(empty)'].includes(v.toLowerCase()) }
const trimDots = (s: string) => s.replace(/^\.+|\.+$/g, '').toLowerCase()

/** ManualDnsProvider::check */
async function verdict(x: Ctx, host: string): Promise<{ status: 'active' | 'verifying' | 'failed'; reason: string | null }> {
  const connect = (env('STOREFRONT_CONNECT') ?? 'connect.' + (env('STOREFRONT_DOMAIN') ?? 'abaadapp.om')).toLowerCase(), ip = env('STOREFRONT_CONNECT_IP', '') ?? ''
  const records = await lookup(host)
  if (records === null) return { status: 'verifying', reason: x.__('لم نتمكّن من قراءة سجلّات هذا النطاق الآن — نعيد المحاولة') }
  if (records.map(trimDots).some((t) => t !== '' && (t === connect || (ip !== '' && t === ip)))) return { status: 'active', reason: null }
  if (!records.length) return { status: 'verifying', reason: x.__('لم يظهر السجلّ بعد — قد يستغرق انتشارُه ساعات') }
  return { status: 'failed', reason: x.__('هذا النطاق يشير إلى مكانٍ آخر — راجع السجلّ الذي أضفته') }
}
/** Domains::check — ثمّ أيُّ نطاقٍ هو الرئيسيّ. أحداثُ التفعيل والفشل بلا مستمعٍ في Laravel فلا أثرَ لها يُنقل */
async function check(x: Ctx, d: Row): Promise<string> {
  if (d.type === 'platform') return d.status
  const r = await verdict(x, d.normalized_hostname ?? ''), casts = { last_checked_at: 'datetime', verified_at: 'datetime', is_primary: 'bool' } as const
  await x.update('website_domains', d, { status: r.status, failure_reason: r.reason, last_checked_at: stamp(), verified_at: r.status === 'active' ? (d.verified_at ?? stamp()) : null }, casts)
  const custom = await x.one(`select * from website_domains where business_id = $1 and type = 'custom' limit 1`, [d.business_id])
  if (custom) await x.update('website_domains', custom, { is_primary: custom.status === 'active' && on('STOREFRONT_CUSTOM_DOMAINS') }, casts)
  return r.status
}
/** str_pad بالبايت كما في sprintf */
const pad = (s: string) => s + ' '.repeat(Math.max(0, 32 - Buffer.byteLength(s)))

/** DomainsCheck — نطاقٌ يسقط لا يوقف البقيّة، ويُخرج برمز فشل */
export default command({
  name: 'domains:check', description: 'إعادة فحص نطاقات التجّار الخاصّة وتحديث حالها من DNS',
  async run(x) {
    let failures = 0
    await chunk(x, 'select * from website_domains order by id asc', [], 1000, async (d) => {
      const was = d.status
      try { const status = await check(x, d); x.line(`  ${pad(d.hostname)} ${status}${was === status ? '' : ` (كان ${was})`}`) } catch (e: any) { failures++; x.error(`  ${pad(d.hostname)} خطأ: ${e.message}`) }
    })
    return failures ? FAILED : OK
  },
})
