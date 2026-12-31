/** صفحتي — ما يقرؤه التاجرُ من إحصاءات صفحته. كلُّ استعلامٍ مقيّدٌ بمتجر الداخل. والأيّامُ أيّامُ مسقط */
import { rows, type Row } from '../website/base.js'
import { productName } from '../website/catalog.js'
import { salvage } from './document.js'
import { HEAD } from './go.js'
import { muscat } from './hours.js'
import { ready, waiting } from './visits.js'

export const RANGES = [1, 7, 30]
const TOP = 10
type Sum = { visits: number; visitors: number; presses: number; pressers: number }
const TOTALS: Record<string, keyof Sum> = { view: 'visits', visitor: 'visitors', press: 'presses', presser: 'pressers' }
const zero = (): Sum => ({ visits: 0, visitors: 0, presses: 0, pressers: 0 })
const before = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86400e3).toISOString().slice(0, 10)

export async function report(bid: number, page: Row, locale: string, t: (s: string) => string) {
  if (!(await ready())) return { ready: false as const }
  const now = muscat(new Date()), today = now.date, from = before(today, 29), hour = Math.floor(now.minute / 60)
  // ثلاثون يومًا مفصّلة، وثلاثون قبلها للمقارنة بمجاميعها وحدها
  const kept = await rows(`select day::text as day, kind, case when day >= $3::date then key else '' end as key, sum(count)::int as n from bio_visits
      where business_id = $1 and day >= $2::date and (day >= $3::date or kind = any($4)) group by 1, 2, 3`, [bid, before(today, 59), from, Object.keys(TOTALS)])
  const all = [...kept, ...waiting(bid)] as { day: string; kind: string; key: string; n: number }[]

  const days = Array.from({ length: 30 }, (_, i) => ({ day: before(today, 29 - i), ...zero() })), at = new Map(days.map((d) => [d.day, d]))
  const ranges = RANGES.map((n) => ({ days: n, now: zero(), before: zero(), pressed: new Map<string, number>(), from: {} as Record<string, number>, device: {} as Record<string, number>, hours: Array<number>(24).fill(0), blocks: {} as Record<string, number> }))
  for (const r of all) {
    const total = TOTALS[r.kind], d = at.get(r.day)
    if (total && d) d[total] += r.n
    for (const g of ranges) {
      const inside = r.day > before(today, g.days)
      if (total && (inside || r.day > before(today, g.days * 2))) (inside ? g.now : g.before)[total] += r.n
      if (!inside) continue
      if (r.kind === 'press') {
        g.pressed.set(r.key, (g.pressed.get(r.key) ?? 0) + r.n)
        // وبمعرّف العنصر وحدَه، لما يُكتب على المعاينة
        const block = r.key.split(':')[1]
        if (block !== HEAD) g.blocks[block] = (g.blocks[block] ?? 0) + r.n
      }
      if (r.kind === 'from' || r.kind === 'device') g[r.kind][r.key] = (g[r.kind][r.key] ?? 0) + r.n
      if (r.kind === 'hour') g.hours[Number(r.key)] += r.n
    }
  }
  // «هذا اليوم» لم يتمّ: يُقارَن ما تمّ من ساعاته بالساعات نفسِها من أمس. وقبل أن تتمّ ساعةٌ لا نسبة
  const sofar = [0, 1].map((ago) => all.reduce((sum, r) => sum + (r.kind === 'hour' && r.day === before(today, ago) && Number(r.key) < hour ? r.n : 0), 0))
  const top = ranges.map((g) => [...g.pressed].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, TOP))
  const name = await names(bid, page, locale, t, [...new Set(top.flat().map(([k]) => k))])
  return { ready: true as const, today, days, ranges: ranges.map(({ pressed: _, ...g }, i) => ({ ...g, compare: g.days === 1 ? { now: sofar[0], before: sofar[1] } : { now: g.now.visits, before: g.before.visits }, top: top[i].map(([key, n]) => ({ key, n, ...name(key) })) })) }
}
/** ما ضُغط باسمه كما في الصفحة المنشورة. وما حُذف منها يبقى عددُه، بلا اسم */
async function names(bid: number, page: Row, locale: string, t: (s: string) => string, wanted: string[]) {
  const [v] = await rows('select payload from bio_versions where business_id = $1 and id = $2', [bid, page.published_version_id])
  const doc = salvage(v ? (typeof v.payload === 'string' ? JSON.parse(v.payload) : v.payload) : page.draft)
  const blocks = new Map(doc.blocks.map((b) => [b.id, b]))
  const cardIds = doc.blocks.flatMap((b) => (b.type === 'product' && b.data.product ? [Number(b.data.product)] : []))
  const ids = [...wanted.filter((k) => k.startsWith('order:')).map((k) => Number(k.split(':')[2])).filter(Number.isSafeInteger), ...cardIds]
  const products = new Map(ids.length ? (await rows('select id, name, name_en from products where business_id = $1 and id = any($2::bigint[])', [bid, ids])).map((p) => [Number(p.id), productName(p, locale)]) : [])
  const cards = products
  const NET: Record<string, string> = { instagram: t('إنستغرام'), tiktok: t('تيك توك'), snapchat: t('سناب شات'), x: t('إكس'), facebook: t('فيسبوك'), youtube: t('يوتيوب') }
  return (key: string): { type: string; label: string } => {
    const [to, block, n] = key.split(':')
    if (block === HEAD) return { type: 'icon', label: to === 'map' || to === 'place' ? t('موقع المحل') : to === 'logo' ? t('الشعار') : to === 'call' ? t('اتصال') : to === 'whatsapp' ? t('واتساب') : to === 'email' ? t('البريد') : (NET[to] ?? to) }
    if (to === 'order') return { type: 'product', label: products.get(Number(n)) ?? '' }
    if (to === 'social') return { type: 'social', label: NET[n] ?? n }
    const d = blocks.get(block)?.data
    if (!d) return { type: to, label: '' }
    // ما في العنصر من عدّة مواضع يُسمّى بموضعه
    if (to === 'item') return { type: to, label: String((d.items as { name: string }[]).filter((x) => x.name !== '')[Number(n)]?.name ?? '') }
    if (to === 'area') return { type: to, label: String((d.areas as { name: string }[]).filter((x) => x.name !== '')[Number(n)]?.name ?? '') }
    if (to === 'card') return { type: 'product', label: String(d.name || cards.get(Number(d.product)) || '') }
    if (to === 'contact') return { type: to, label: n === '0' ? t('اتصال') : t('البريد') }
    if (to === 'hours') return { type: to, label: String(d.title || t('ساعات العمل')) }
    if (to === 'photo') return { type: to, label: String(d.images[Number(n)]?.alt || d.title || '') }
    return { type: to, label: String(d.text || d.title || d.alt || d.caption || (to === 'map' ? t('الاتجاهات') : '')) }
  }
}
