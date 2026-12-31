/**
 * صفحتي — الروابطُ الخارجةُ من الصفحة المنشورة، في مكانٍ واحد: منه تُلفّ بعنواننا (‎/l/{handle}/{to}/{block}/{n}‎) ليُعدّ الضغط، ومنه تُعرف
 * الوجهةُ حين يُضغط. فلا يُقبل من الطلب عنوانٌ أبدًا: يُقبل رقمُ العنصر، والوجهةُ من الوثيقة المنشورة. وما ليس http(s) (‎tel:‎ و‎mailto:‎) يبقى
 * كما هو ولا يُعدّ: تحويلٌ إليه لا يُعتمد عليه في كلّ الجوالات
 */
import type { View } from './view.js'

/** ‎key‎ ما يُعدّ به: ثابتٌ ولو رُتّبت الحساباتُ أو المنتجاتُ من جديد */
export type Target = { to: string; block: string; n: string; key: string; url: string; set: (url: string) => void }
/** الأيقوناتُ فوق الصفحة ليست عنصرًا: ‎_‎ لا يكون معرّفَ عنصر */
export const HEAD = '_'

export function targets(v: View): Target[] {
  const found: Target[] = []
  const add = (to: string, block: string, n: string, key: string, url: unknown, set: Target['set']) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) found.push({ to, block, n, key: `${to}:${block}:${key}`, url, set })
  }
  for (const l of v.header.links) add(l.icon, HEAD, '0', '0', l.url, (u) => { l.url = u })
  for (const b of v.blocks) {
    const d = b.data
    if (b.type === 'whatsapp' || b.type === 'link' || b.type === 'offer' || b.type === 'map') add(b.type, b.id, '0', '0', d.url, (u) => { d.url = u })
    if (b.type === 'social') d.accounts.forEach((a: any, i: number) => add('social', b.id, String(i), a.network, a.url, (u) => { a.url = u }))
    // المنتجُ الواحدُ كائنٌ واحدٌ في كلّ أقسامه: يُنسخ قبل أن يأخذ رابطَ قسمه
    if (b.type === 'products' && d.order) d.items.forEach((p: any, i: number) => add('order', b.id, String(p.id), String(p.id), p.order, (u) => { d.items[i] = { ...d.items[i], order: u } }))
  }
  return found
}
/** يبدّل كلَّ رابطٍ خارجٍ بعنواننا */
export function wrap(v: View, base: string): void {
  for (const t of targets(v)) t.set(`${base}/${t.to}/${t.block}/${t.n}`)
}
