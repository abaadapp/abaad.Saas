/**
 * صفحتي — عدُّ الزيارات والضغطات، بلا JavaScript ولا ملفّ ارتباط. لا يُحفظ عنوانٌ ولا متصفّحٌ ولا معرّف: الزوّارُ تقديرٌ في الذاكرة ببصمةٍ ملحُها
 * عشوائيٌّ كلَّ يوم ولا يُكتب في أيّ مكان. ولا كتابةَ في القاعدة لكلّ زيارة: تتجمّع المجاميعُ في الذاكرة وتُكتب كلَّ دقيقة، وعند الإيقاف النظيف،
 * جملةً واحدةً للمتجر في اليوم. والقتلُ المفاجئُ يضيّع دقيقةً على الأكثر. وعطلُ العدّ لا يُسقط صفحةً ولا يبطئها
 */
import { createHash, randomBytes } from 'node:crypto'
import { env } from '../console/ctx.js'
import { db } from '../t4/env.js'
import { muscat } from './hours.js'

export type Who = { ip: string; headers: Record<string, string | string[] | undefined> }
export type Count = { bid: number; day: string; kind: string; key: string; n: number }
/** حدودُ الذاكرة: ما بعدها لا يُزاد عليه جديد */
const MAX_KEYS = 50_000, MAX_SEEN = 100_000
/** ولمتجرٍ وحدَه، ولعنوانٍ وحدَه (يبدّل اسمَ متصفّحه): لا يوقف أحدٌ عدَّ زوّار غيره */
const SHOP_SEEN = 20_000, IP_SEEN = 1_000
/** ولمتجرٍ في اليوم: ما زاد من مفاتيح الضغط يُجمع في «أخرى»، في الذاكرة وفي الجدول */
export const SHOP_KEYS = 300

const head = (w: Who, name: string) => String(w.headers[name] ?? '')
/** فاصلُ الكتابة. ‎BIO_VISITS_EVERY‎ بالثواني للاختبار */
const every = () => Math.max(1, Number(env('BIO_VISITS_EVERY') ?? 60) || 60) * 1000

/** زبونٌ لا روبوتٌ ولا جالبُ معاينةٍ ولا جلبٌ مسبق. وكلُّ متصفّحٍ (وما داخل إنستغرام وسناب) يبدأ بـ ‎Mozilla/‎ */
export function customer(method: string, w: Who): boolean {
  if (method === 'HEAD') return false
  if (['purpose', 'sec-purpose', 'x-purpose', 'x-moz'].some((h) => /prefetch|prerender|preview/i.test(head(w, h)))) return false
  const ua = head(w, 'user-agent')
  return ua.startsWith('Mozilla/') && !/(?<!cu)bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|preview|headless|lighthouse|pingdom|monitor|Google-InspectionTool|GoogleOther|Mediapartners|embedly|SkypeUriPreview/i.test(ua)
}
const FROM: [string, RegExp, RegExp | null][] = [
  // المصدر، ونطاقُ من أرسل، ومتصفّحُ التطبيق نفسِه
  ['instagram', /(^|\.)instagram\.com$/, /Instagram/],
  ['whatsapp', /(^|\.)(whatsapp\.com|wa\.me)$/, null],
  ['tiktok', /(^|\.)tiktok\.com$/, /musical_ly|BytedanceWebview|TikTok/i],
  ['snapchat', /(^|\.)snapchat\.com$/, /Snapchat/],
  ['google', /(^|\.)google(\.[a-z]{2,3}){1,2}$/, null],
]
/** من أين جاء: رمزُ QR بعلامته، ثمّ ما يقوله الرابطُ (‎utm_source‎)، ثمّ من أرسل، ثمّ التطبيق. وما لا يُعرف «مباشر» */
export function source(w: Who, query: Record<string, unknown>, own: string): string {
  if (query.s === 'qr') return 'qr'
  const utm = String(query.utm_source ?? '').toLowerCase(), named = utm === 'ig' ? 'instagram' : FROM.find(([name]) => name === utm)?.[0]
  if (named) return named
  let from = ''
  try { from = new URL(head(w, 'referer')).hostname.toLowerCase() } catch { /* بلا مرسِل */ }
  const ua = head(w, 'user-agent'), found = FROM.find(([, host]) => host.test(from)) ?? FROM.find(([, , app]) => app?.test(ua))
  return found ? found[0] : from === '' || from === own ? 'direct' : 'other'
}

let pending = new Map<string, Map<string, number>>(), keys = 0
let timer: NodeJS.Timeout | null = null, writing: Promise<void> | null = null
function add(bid: number, day: string, kind: string, key: string, n = 1): void {
  const shop = `${bid}|${day}`
  let m = pending.get(shop)
  if (!m) pending.set(shop, (m = new Map()))
  let at = `${kind}|${key}`
  if (kind === 'press' && !m.has(at) && m.size >= SHOP_KEYS) at = 'press|other'
  const had = m.get(at)
  if (had === undefined && ++keys > MAX_KEYS) return
  m.set(at, (had ?? 0) + n)
  if (!timer) { timer = setTimeout(() => void flush(), every()); timer.unref() }
}
/** ما في الذاكرة لمتجرٍ ولم يُكتب بعد: يقرؤه صاحبُه مع ما كُتب */
export function waiting(bid: number): Count[] {
  return [...pending].filter(([k]) => k.startsWith(`${bid}|`)).flatMap(([k, m]) => [...m].map(([at, n]) => {
    const [kind, key] = at.split('|')
    return { bid, day: k.slice(k.indexOf('|') + 1), kind, key, n }
  }))
}
async function write(): Promise<void> {
  const take = pending
  pending = new Map(); keys = 0
  for (const [shop, m] of take) {
    const [bid, day] = shop.split('|'), rows = [...m].map(([at, n]) => [...at.split('|'), n] as [string, string, number])
    try {
      await db.query(`insert into bio_visits (business_id, day, kind, key, count)
        with x as (select * from unnest($3::text[], $4::text[], $5::bigint[]) as x(kind, key, n)),
          had as (select key from bio_visits where business_id = $1::bigint and day = $2::date and kind = 'press'),
          r as (select kind, key, n, kind = 'press' and key <> 'other' and not exists (select 1 from had where had.key = x.key) as new from x),
          m as (select kind, n, case when new and (select count(*) from had) + row_number() over (partition by new order by n desc) > ${SHOP_KEYS} then 'other' else key end as key from r)
        select $1::bigint, $2::date, kind, key, sum(n) from m group by kind, key
        on conflict (business_id, day, kind, key) do update set count = bio_visits.count + excluded.count`, [Number(bid), day, rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2])])
    } catch (e) {
      // لا جدول بعد، أو متجرٌ حُذف: يُترك. وما عداهما (القاعدةُ لا تجيب) يعود إلى الذاكرة للمرّة القادمة
      if (!['42P01', '23503'].includes((e as { code?: string }).code ?? '')) for (const [kind, key, n] of rows) add(Number(bid), day, kind, key, n)
    }
  }
}
/** يكتب المجموع الآن. يُنادى كلَّ فاصل، وعند إيقاف العمليّة (start/shutdown.ts) */
export async function flush(): Promise<void> {
  if (timer) { clearTimeout(timer); timer = null }
  while (writing) await writing
  if (!pending.size) return
  writing = write().finally(() => { writing = null })
  await writing
}

let salt = randomBytes(32), seenDay = '', seen = new Set<string>(), many = new Map<string, number>()
/** أأوّلُ مرّةٍ لهذا الزائر اليوم؟ بصمةٌ في الذاكرة وحدها */
function fresh(day: string, what: string, bid: number, w: Who): boolean {
  if (day !== seenDay) { seenDay = day; salt = randomBytes(32); seen = new Set(); many = new Map() }
  const print = (t: string) => createHash('sha256').update(salt).update(t).digest('base64').slice(0, 16)
  const mark = print(`${what}|${bid}|${w.ip}|${head(w, 'user-agent')}`)
  if (seen.has(mark) || seen.size >= MAX_SEEN) return false
  // شبكةُ IPv6 لبيتٍ واحدٍ (‎/64‎) عنوانٌ واحد
  const shop = `shop ${bid}`, ip = print(`ip|${w.ip.split(':').slice(0, 4).join(':')}`), ofShop = many.get(shop) ?? 0, ofIp = many.get(ip) ?? 0
  if (ofShop >= SHOP_SEEN || ofIp >= IP_SEEN) return false
  seen.add(mark); many.set(shop, ofShop + 1); many.set(ip, ofIp + 1)
  return true
}
export function visit(bid: number, w: Who, query: Record<string, unknown>, own: string, at = new Date()): void {
  try {
    const now = muscat(at)
    add(bid, now.date, 'view', '')
    if (fresh(now.date, 'view', bid, w)) add(bid, now.date, 'visitor', '')
    add(bid, now.date, 'from', source(w, query, own))
    add(bid, now.date, 'device', /Mobi|Android|iPhone|iPad|iPod/i.test(head(w, 'user-agent')) ? 'phone' : 'computer')
    add(bid, now.date, 'hour', String(Math.floor(now.minute / 60)))
  } catch { /* الإحصاءُ لا يُسقط الصفحة */ }
}
export function press(bid: number, key: string, w: Who, at = new Date()): void {
  try {
    const day = muscat(at).date
    add(bid, day, 'press', key)
    if (fresh(day, 'press', bid, w)) add(bid, day, 'presser', '')
  } catch { /* ولا يمنع التحويل */ }
}

let there = { at: 0, yes: false }
/** أرُكّب جدولُ الإحصاء؟ الكودُ والجدولُ يُركَّبان بأيّ ترتيب. يُسأل مرّةً كلَّ فاصل */
export async function ready(): Promise<boolean> {
  if (Date.now() - there.at < every()) return there.yes
  try {
    const { rows } = await db.query("select to_regclass('public.bio_visits') is not null as yes")
    there = { at: Date.now(), yes: rows[0].yes === true }
  } catch { return false }
  return there.yes
}
