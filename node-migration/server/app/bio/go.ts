/**
 * صفحتي — عدُّ الضغط بلا أن يمرّ الزبونُ بنا: ‎href‎ يبقى العنوانَ الحقيقيَّ (فيفتح واتساب وإنستغرام تطبيقَه فورًا ولو تعطّل عدُّنا)، ومعه
 * ‎ping‎ إلى عنوانٍ لنا ‎/l/{handle}/{to}/{block}/{n}‎ يرسله المتصفّحُ من نفسِه بلا JavaScript. وفايرفوكس لا يرسله فلا يُعدّ ضغطُه.
 * والعنصرُ يُطلب من الوثيقة المنشورة برقمه، ولا يُقرأ من الطلب عنوانٌ أبدًا
 */
import type { Document } from './document.js'
import type { View } from './view.js'

/** الأيقوناتُ فوق الصفحة ليست عنصرًا: ‎_‎ لا يكون معرّفَ عنصر */
export const HEAD = '_'
/** بين العنوان وعنوانِ عدِّه في البيانات قبل الرسم؛ محرفُ تحكّمٍ لا يقبله حقلٌ من التاجر */
const MARK = '\u0001'

/** يُلحق بكلّ رابطٍ خارجٍ في ‎View‎ عنوانَ عدِّه */
export function pings(v: View, base: string): void {
  const add = (to: string, block: string, n: number | string, url: string) => `${url}${MARK}${base}/${to}/${block}/${n}`
  for (const l of v.header.links) l.url = add(l.icon, HEAD, 0, l.url)
  for (const b of v.blocks) {
    const d = b.data
    if (['whatsapp', 'link', 'offer', 'map'].includes(b.type) && d.url) d.url = add(b.type, b.id, 0, d.url)
    if (b.type === 'social') d.accounts.forEach((a: any, i: number) => { a.url = add('social', b.id, i, a.url) })
    // المنتجُ الواحدُ كائنٌ واحدٌ في كلّ أقسامه: يُنسخ قبل أن يأخذ عنوانَ قسمه
    if (b.type === 'products' && d.order) d.items = d.items.map((p: any) => (p.order ? { ...p, order: add('order', b.id, p.id, p.order) } : p))
  }
}
/** بعد الرسم: يصير ما أُلحق سمةَ ‎ping‎، ولا يبقى له أثرٌ غيرُها */
// eslint-disable-next-line no-control-regex
export const withPings = (html: string): string => html.replace(/ href="([^"\u0001]*)\u0001([^"\u0001]*)"/g, ' href="$1" ping="$2"').replace(/\u0001[^"<]*/g, '')

/** ما يُعدّ به هذا الضغط إن كان في الصفحة المنشورة، وإلّا ‎null‎. ثابتٌ ولو رُتّبت الحساباتُ أو المنتجاتُ من جديد */
export function pressed(doc: Document, to: string, block: string, n: string): string | null {
  const shown = doc.blocks.filter((b) => !b.hidden)
  if (block === HEAD) {
    const h = doc.header, there: Record<string, unknown> = { instagram: h.instagram, call: h.call, map: h.map && shown.some((b) => b.type === 'map') }
    return n === '0' && there[to] ? `${to}:${HEAD}:0` : null
  }
  const b = shown.find((x) => x.id === block)
  if (!b) return null
  if (to === 'order') return b.type === 'products' && b.data.order && (b.data.ids as number[]).includes(Number(n)) ? `order:${block}:${n}` : null
  if (b.type !== to) return null
  if (to === 'social') {
    const a = (b.data.accounts as { network: string; handle: string }[]).filter((x) => x.handle !== '')[Number(n)]
    return a ? `social:${block}:${a.network}` : null
  }
  return ['whatsapp', 'link', 'offer', 'map'].includes(to) && n === '0' ? `${to}:${block}:0` : null
}
