/**
 * صفحتي — عدُّ الضغط بلا أن يمرّ الزبونُ بنا: ‎href‎ يبقى العنوانَ الحقيقيَّ (فيفتح واتساب وإنستغرام تطبيقَه فورًا ولو تعطّل عدُّنا)، ومعه
 * ‎ping‎ إلى عنوانٍ لنا ‎/l/{handle}/{to}/{block}/{n}‎ يرسله المتصفّحُ من نفسِه بلا JavaScript. وفايرفوكس لا يرسله فلا يُعدّ ضغطُه.
 * والعنصرُ يُطلب من الوثيقة المنشورة برقمه، ولا يُقرأ من الطلب عنوانٌ أبدًا
 */
import { availability, SHOWN } from '../website/catalog.js'
import { rows } from '../website/base.js'
import type { Document } from './document.js'
import { muscat } from './hours.js'
import type { View } from './view.js'

/** الأيقوناتُ فوق الصفحة ليست عنصرًا: ‎_‎ لا يكون معرّفَ عنصر */
export const HEAD = '_'
/** بين العنوان وعنوانِ عدِّه في البيانات قبل الرسم؛ محرفُ تحكّمٍ لا يقبله حقلٌ من التاجر */
const MARK = '\u0001'

/** يُلحق بكلّ رابطٍ خارجٍ في ‎View‎ عنوانَ عدِّه. ويبقى زرُّ اللغة وحدَه: ينتقل في الصفحة نفسِها */
export function pings(v: View, base: string): void {
  const add = (to: string, block: string, n: number | string, url: string) => `${url}${MARK}${base}/${to}/${block}/${n}`
  const put = (o: any, key: string, to: string, block: string, n: number | string = 0) => { if (o?.[key]) o[key] = add(to, block, n, o[key]) }
  for (const l of v.header.links) l.url = add(l.icon, HEAD, 0, l.url)
  put(v, 'logoUrl', 'logo', HEAD)
  put(v, 'placeUrl', 'place', HEAD)
  for (const c of v.chips ?? []) put(c, 'url', 'place', HEAD)
  const hours = v.blocks.find((b) => b.type === 'hours')
  if (hours) put(v, 'hoursGo', 'hours', hours.id)
  for (const b of v.blocks) {
    const d = b.data
    if (['whatsapp', 'link', 'offer', 'map', 'image', 'video'].includes(b.type)) put(d, 'url', b.type, b.id)
    if (b.type === 'social') d.accounts.forEach((a: any, i: number) => put(a, 'url', 'social', b.id, i))
    // المنتجُ الواحدُ كائنٌ واحدٌ في كلّ أقسامه: يُنسخ قبل أن يأخذ عنوانَ قسمه. وسطرُ قائمة الأسعار يُضغط كبطاقته
    if ((b.type === 'products' && d.order) || (b.type === 'menu' && v.press)) d.items = d.items.map((p: any) => (p.order ? { ...p, order: add('order', b.id, p.id, p.order) } : p))
    if (b.type === 'items') d.items.forEach((x: any, i: number) => put(x, 'url', 'item', b.id, i))
    if (b.type === 'product') put(d.items[0], 'url', 'card', b.id)
    if (b.type === 'gallery') d.images.forEach((x: any, i: number) => put(x, 'url', 'photo', b.id, i))
    if (b.type === 'delivery') d.areas.forEach((x: any, i: number) => put(x, 'url', 'area', b.id, i))
    if (b.type === 'contact') { put(d, 'tel', 'contact', b.id, 0); put(d, 'mail', 'contact', b.id, 1) }
  }
}
/** بعد الرسم: يصير ما أُلحق سمةَ ‎ping‎، ولا يبقى له أثرٌ غيرُها */
// eslint-disable-next-line no-control-regex
export const withPings = (html: string): string => html.replace(/ href="([^"\u0001]*)\u0001([^"\u0001]*)"/g, ' href="$1" ping="$2"').replace(/\u0001[^"<]*/g, '')

/** ما في العنصر من مواضعَ تُضغط بترتيب رسمها: سقفُ رقمها */
const PLACES: Record<string, (d: Record<string, any>) => number> = {
  whatsapp: () => 1, link: () => 1, offer: () => 1, map: () => 1, image: () => 1, video: () => 1, hours: () => 1,
  item: (d) => (d.items as { name: string }[]).filter((x) => x.name !== '').length, card: () => 1, photo: (d) => d.images.length, area: (d) => (d.areas as { name: string }[]).filter((x) => x.name !== '').length, contact: () => 2,
}
/** نوعُ العنصر الذي يأتي منه كلُّ ضغط */
const OF: Record<string, string> = { item: 'items', card: 'product', photo: 'gallery', area: 'delivery' }

/** ما يُعدّ به هذا الضغط إن كان في الصفحة المنشورة، وإلّا ‎null‎. ثابتٌ ولو رُتّبت الحساباتُ أو المنتجاتُ من جديد */
export function pressed(doc: Document, to: string, block: string, n: string): string | null {
  const now = muscat(new Date()), stamp = `${now.date}T${String(Math.floor(now.minute / 60)).padStart(2, '0')}:${String(now.minute % 60).padStart(2, '0')}`
  // المخفيُّ وما لم يأتِ وقتُه أو انقضى ليس على الصفحة
  const shown = doc.blocks.filter((b) => !b.hidden && !(b.from && b.from > stamp) && !(b.until && b.until <= stamp))
  if (block === HEAD) {
    const h = doc.header, wanted: string[] = h.icons?.length ? h.icons : ['instagram', 'map', 'call'].filter((k) => h[k])
    const place = !!h.map_url || shown.some((b) => b.type === 'map')
    const there = to === 'logo' ? !!h.logo_url : to === 'place' ? place : wanted.includes(to) && (to !== 'map' || place)
    return n === '0' && there ? `${to}:${HEAD}:0` : null
  }
  const b = shown.find((x) => x.id === block)
  if (!b || !/^\d{1,15}$/.test(n)) return null
  if (to === 'order') {
    const listed = b.type === 'products' ? b.data.order && (b.data.ids as number[]).includes(Number(n)) : b.type === 'menu' && doc.v !== undefined
    return listed ? `order:${block}:${Number(n)}` : null
  }
  if (b.type !== (OF[to] ?? to)) return null
  if (to === 'social') {
    const a = (b.data.accounts as { network: string; handle: string }[]).filter((x) => x.handle !== '')[Number(n)]
    return a ? `social:${block}:${a.network}` : null
  }
  return PLACES[to] && Number(n) < PLACES[to](b.data) ? `${to}:${block}:${Number(n)}` : null
}

/** سقفُ ما ترسمه قائمةُ أسعارٍ واحدة (view.ts) */
const MENU_SHOWN = 200
/**
 * ضغطُ «اطلب» رقمُ منتجٍ من الطلب، ولا يُعرف من الوثيقة وحدها أيّ منتجاتِ التصنيف على الصفحة: يُسأل عن هذا المنتج بعينه أظاهرٌ ومتاحٌ هو.
 * استعلامان بلا رسم، ولا يُحفظ شيءٌ لرقمٍ مختلَق. وبطاقةُ منتجٍ من المخزون لا تُعدّ إلّا ومنتجُها معروض
 */
export async function onSale(bid: number, doc: Document, key: string): Promise<boolean> {
  const [to, block, n] = key.split(':'), b = doc.blocks.find((x) => x.id === block)
  const id = to === 'order' ? Number(n) : to === 'card' ? Number(b?.data.product ?? 0) : null
  if (id === null || (to === 'card' && !id)) return true
  const menu = b?.type === 'menu'
  const found = await rows(menu
    ? `select 1 from (select id from products p where business_id = $1 and ${SHOWN} and category_id = $3 order by name, id limit ${MENU_SHOWN}) m where id = $2`
    : `select 1 from products p where business_id = $1 and ${SHOWN} and id = $2`, menu ? [bid, id, b!.data.category_id] : [bid, id])
  return found.length > 0 && (to === 'card' || (await availability(bid, [id])).has(id))
}
