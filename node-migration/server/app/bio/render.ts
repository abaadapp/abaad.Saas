/**
 * صفحة الروابط — الرسم: من ‎View‎ إلى HTML كامل بلا JavaScript. رسمٌ واحدٌ للصفحة العامّة ولمعاينة المسودة في المحرّر (‎preview‎): الفرقُ
 * رقمُ العنصر على وسمه، و‎noindex‎، وروابطُ بلا وجهة. كلُّ نصٍّ يمرّ من ‎e()‎، والأنماطُ من theme.ts وحدها.
 */
import { createHash } from 'node:crypto'
import { e } from '../website/html.js'
import { extraCss } from './extra.js'
import { fontFaces, variables } from './theme.js'
import type { Focus, Item, Shown, View } from './view.js'

export type Options = { url: string; preview: boolean }
const ICON: Record<string, string> = {
  whatsapp: 'M4 20l1.2-4A8 8 0 1 1 8 18.8L4 20ZM9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-.8-.4-1.4-1-1.8-1.8l.8-1-1-2L9 9.5Z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  bag: 'M5 8h14l-1 12H6L5 8ZM9 8a3 3 0 0 1 6 0',
  map: 'M12 21s7-6 7-11.5a7 7 0 1 0-14 0C5 15 12 21 12 21ZM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  instagram: 'M4 9a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9ZM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM16.5 7.5h.01',
  call: 'M6 4h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2Z',
  out: 'M17 17L7 7M7 15V7h8',
  email: 'M4 6h16v12H4zM4 7l8 6 8-6',
  play: 'M9 7l8 5-8 5z',
  web: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM4 12h16M12 4c-2.5 2.2-3.8 4.9-3.8 8s1.3 5.8 3.8 8c2.5-2.2 3.8-4.9 3.8-8S14.5 6.2 12 4Z',
  tiktok: 'M13 4v11a3.5 3.5 0 1 1-3.5-3.5M13 4c.5 2.8 2.4 4.6 5 4.8',
  snapchat: 'M12 4c3 0 4.5 2 4.5 4.5V11l2 .8-1.8 1.4c.4 1.6 1.6 2.6 2.8 3-1.2.9-2.6.6-3.3 1-.8.6-1.7 2-4.2 2s-3.4-1.4-4.2-2c-.7-.4-2.1-.1-3.3-1 1.2-.4 2.4-1.4 2.8-3L5.5 11.8 7.5 11V8.5C7.5 6 9 4 12 4Z',
  x: 'M5 5l14 14M19 5L5 19',
  youtube: 'M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM10.5 9.5l4 2.5-4 2.5Z',
  facebook: 'M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v5h4v-5h3l1-4h-4V8Z',
  telegram: 'M20 5L3 11.5l6 2 2 6 3-4 4.5 3.5ZM9 13.5L20 5',
}
const icon = (name: string, size: number, more = '') => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"${more}><path d="${ICON[name]}"/></svg>`
const MARK = 'M152.16,67.8h-53.97c-3.17,0-6.06,1.8-7.47,4.64L12.16,231.65c-1.49,3.01-1.02,6.62,1.19,9.15l37.9,43.56c2.33,2.68,6.11,3.58,9.41,2.25,15.99-6.43,66.03-22.25,128.68.44,3.25,1.18,6.88.2,9.13-2.42l39.1-45.67c2.18-2.55,2.62-6.16,1.12-9.15l-79.08-157.42c-1.41-2.81-4.29-4.59-7.44-4.59ZM49.91,242.96L121.96,93.4c1.11-2.31,4.4-2.32,5.53-.02l73.39,149.77c1.26,2.58-1.37,5.32-4,4.18-64.55-28.09-122.64-8.85-143.01-.2-2.61,1.11-5.2-1.61-3.97-4.17Z'

/**
 * الدوامُ والتوصيلُ والموقعُ والسجلُّ في العمود الجانبيّ على الشاشة العريضة، وفي موضعها الذي رتّبه التاجر على ما دونها. فتُكتب مرّتين، في كلّ
 * موضعٍ مرّة، ولا تظهر إلّا واحدة: المخفيّةُ بـ‎display:none‎ لا يقرؤها قارئُ الشاشة ولا تقف عندها لوحةُ المفاتيح. ولو رُتّبت بـ‎order‎ لخالف المقروءُ المرئيّ
 */
const ASIDE = ['hours', 'delivery', 'map', 'registration']
const CSS = `
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;background:var(--ground);color:var(--ink);font:400 15px/1.6 bio-en,bio-ar,system-ui,sans-serif}
a{color:inherit;text-decoration:none}
a:focus-visible{outline:3px solid var(--accent-on-ground);outline-offset:3px}
h1,h2,h3,p,dl,dd,dt,ul{margin:0;padding:0}
ul{list-style:none}
h1,h2,h3,p,dt,dd,li,strong,.text{overflow-wrap:anywhere}
.wrap{display:flex;flex-direction:column;gap:12px;max-width:600px;margin:0 auto;padding:16px 14px 28px}
.side,.main{display:flex;flex-direction:column;gap:12px;min-width:0}
.wide{display:none!important}
.head{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:14px;padding:28px 20px 24px;border-radius:var(--r2);background:var(--card);border:1px solid var(--line);text-align:center}
.cover{align-self:stretch;height:96px;margin:-28px -20px -56px;background:var(--accent)}
.logo{position:relative;flex:none;display:grid;place-items:center;width:84px;height:84px;border-radius:var(--avatar);background:var(--tile);box-shadow:0 0 0 4px var(--card);object-fit:cover;font-size:34px;font-weight:700}
.who{display:flex;flex-direction:column;align-items:center;gap:10px;min-width:0;max-width:100%}
h1{font-size:24px;line-height:1.35;font-weight:700}
.address{margin-top:2px;font-size:13px;color:var(--soft)}
.bio{max-width:38ch;white-space:pre-line;text-wrap:balance;color:var(--soft)}
.pills{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;font-size:13px;font-weight:600}
.pills span{display:inline-flex;align-items:center;gap:7px;padding:4px 12px;border-radius:999px;background:var(--tile)}
.pills i{width:7px;height:7px;border-radius:50%;background:var(--shut)}
.pills i.on{background:var(--open)}
.icons{display:flex;gap:8px}
.icons a{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:1px solid var(--line)}
.row{display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 10px;border-radius:var(--r1);background:var(--card);border:1px solid var(--line);font-weight:600}
.row b{display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:var(--r0);background:var(--tile)}
.row .text{flex:1;min-width:0}
.row>svg{flex:none;margin-inline-end:6px;opacity:.7}
.ltr .row>svg{transform:scaleX(-1)}
.fill{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}
.fill b{background:color-mix(in srgb,currentColor 14%,transparent)}
.outline{background:transparent;color:var(--accent-on-ground);border-color:currentColor}
.outline b{background:transparent}
.card{padding:16px 18px;border-radius:var(--r2);background:var(--card);border:1px solid var(--line)}
.shop{display:flex;flex-direction:column;gap:10px;padding:18px 14px 14px}
.shop h2{padding:0 4px;font-size:17px;font-weight:700}
.shelf{display:grid;gap:14px 10px;grid-template-columns:repeat(2,minmax(0,1fr))}
.shelf li{display:flex;flex-direction:column;gap:8px;min-width:0}
.photo{display:grid;place-items:center;overflow:hidden;aspect-ratio:5/4;border-radius:var(--r1);background:var(--tile);color:var(--soft)}
.photo img{width:100%;height:100%;object-fit:cover}
.gone .photo>*{opacity:.35}
.what{flex:1;display:flex;flex-direction:column;min-width:0;padding:0 4px}
.what h3{font-size:14px;line-height:1.5;font-weight:600}
.buy{display:flex;align-items:center;justify-content:space-between;gap:0 6px;min-height:44px;margin-top:auto;font-size:14px;color:var(--soft)}
.num{font-variant-numeric:tabular-nums}
.buy a{flex:none;display:grid;place-items:center;min-width:44px;min-height:44px;margin-inline-start:auto}
.buy a span{padding:7px 15px;border-radius:999px;background:var(--accent);color:var(--on-accent);font-size:13px;font-weight:600}
.state{flex:none;margin-inline-start:auto;white-space:nowrap;font-size:13px}
.list{grid-template-columns:minmax(0,1fr)}
.list li{flex-direction:row;align-items:center;gap:12px}
.list .photo{flex:none;width:76px;aspect-ratio:1}
.strip{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:148px;overflow-x:auto;padding-bottom:4px}
.table header{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:4px}
.table h2{font-size:15px;font-weight:700}
.table header span{flex:none;font-size:13px;font-weight:600;color:var(--shut)}
.table header .on{color:var(--open)}
.table li{display:flex;justify-content:space-between;gap:12px;padding:5px 0;font-size:14px}
.table li>:first-child{min-width:0}
.table li>:last-child{flex:none;max-width:62%;color:var(--soft);text-align:end}
.table small{display:block;font-size:13px;color:var(--soft)}
.note{margin-top:6px;font-size:13px;color:var(--soft)}
.offer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:2px 12px;min-height:48px;padding:11px 18px;border-radius:var(--r1);background:var(--accent);color:var(--on-accent)}
.offer strong{font-weight:600}
.offer span{font-size:13px}
.nets{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:4px 0}
.nets a{display:grid;place-items:center;min-height:44px;padding:0 18px;border-radius:999px;background:var(--card);border:1px solid var(--line);font-size:14px;font-weight:600}
.map{overflow:hidden;padding:0}
.map>svg{display:block;width:100%;height:116px;background:var(--tile)}
.map div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 18px;font-size:14px}
.map a{display:grid;place-items:center;flex:none;min-height:44px;font-size:13px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.reg{text-align:center;font-size:13px;color:var(--on-ground)}
hr{width:100%;height:0;margin:8px auto;border:0;border-top:1px solid var(--rule);opacity:.45}
.short{width:64px;border-top-width:2px}
.dots{width:60px;border-top:5px dotted var(--rule)}
.space{height:26px;border:0;margin:0}
.badge{align-self:center;display:inline-flex;align-items:center;gap:7px;margin-top:10px;padding:5px 14px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 28%,transparent);font-size:13px;color:var(--on-ground)}
@media(min-width:600px){.wrap{max-width:768px;padding:32px 24px}.shelf:not(.list,.strip){grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:1023px){.sideways{flex-direction:row;align-items:flex-start;text-align:start}.sideways .who{align-items:flex-start}.sideways .pills{justify-content:flex-start}}
@media(min-width:1024px){.wrap{display:grid;grid-template-columns:320px minmax(0,1fr);gap:24px;align-items:start;max-width:1120px;padding:48px 32px}.wide{display:block!important}.near{display:none!important}}
@media(min-width:1440px){.wrap{grid-template-columns:340px minmax(0,1fr);max-width:1200px}.shelf:not(.list,.strip){grid-template-columns:repeat(4,minmax(0,1fr))}}
`.replace(/\n/g, '')
/** في معاينة المحرّر وحدها: ما يُضغط عليه يُختار، والمختارُ محاطٌ بخطّ */
const PICKING = 'html{scrollbar-width:none}::-webkit-scrollbar{display:none}[data-block]{cursor:pointer}[data-selected]{outline:2px solid #3f7ff0!important;outline-offset:2px}a{-webkit-touch-callout:none}[data-part]{cursor:pointer}[data-selected]{position:relative}[data-selected][data-name]::before{content:attr(data-name);position:absolute;z-index:5;top:0;inset-inline-start:10px;padding:0 9px;border-radius:0 0 7px 7px;background:#3f7ff0;color:#fff;font:600 11px/18px system-ui,sans-serif;pointer-events:none}'

const price = (p: Item) => (p.price === null ? '' : `<span class="num">${e(p.price)}</span>`)
/** «Sold out» لا «Out of stock»: الأقصرُ يسع مع السعر في عمودين على جوال */
const gone = (v: View) => `<span class="state">${v.locale === 'en' ? 'Sold out' : 'نفد'}</span>`
function product(v: View, p: Item, order: boolean): string {
  const end = !p.available ? gone(v) : order && p.order !== null ? `<a href="${e(p.order)}" aria-label="${e(`${v.t('اطلب')} ${p.name}`)}"><span>${e(v.t('اطلب'))}</span></a>` : ''
  // أبعادٌ للمتصفّح قبل أن تصل الصورة (الإطارُ يقاسها بأنماطه). والقديمةُ وسمُها كما كان
  const photo = p.image === null ? icon('bag', 34) : `<img src="${e(p.image)}" alt=""${v.press ? ' width="640" height="640"' : ''} loading="lazy" decoding="async">`
  return `<li${p.available ? '' : ' class="gone"'}><div class="photo">${photo}</div><div class="what"><h3>${e(p.name)}</h3><div class="buy">${price(p)}${end}</div></div></li>`
}
const row = (cls: string, name: string, d: Record<string, any>, at: string) => `<a class="row${cls}" href="${e(d.url)}"${at}><b>${icon(name, 21)}</b><span class="text">${e(d.text)}</span>${icon('out', 18)}</a>`
const table = (at: string, title: string, side: string, lines: string[], note = '', tail = '') => `<section class="card table"${at}>${title === '' && side === '' ? '' : `<header><h2>${e(title)}</h2>${side}</header>`}<ul>${lines.join('')}</ul>${note === '' ? '' : `<p class="note">${e(note)}</p>`}${tail}</section>`
/** سطرٌ يُضغط كلُّه: الاسمُ هو الرابط، وأنماطُه تمدّه على السطر */
const pressed = (url: string | null | undefined, name: string, label: string) => (url ? `<a class="st" href="${e(url)}" aria-label="${e(label)}">${e(name)}</a>` : e(name))
const heading = (title: string) => (title === '' ? '' : `<h2>${e(title)}</h2>`)
/** موضعُ الصورة أصنافٌ لا أنماطٌ على الوسم: السياسةُ لا تقبل إلّا النمطَ الواحدَ المبصوم */
export const placed = (f: Focus | undefined) => (f ? ` class="f${f.x}-${f.y}${f.fit === 'contain' ? ' whole' : ''}${f.back ? ` on-${f.back}` : ''}"` : '')
const size = (v: View, src: string) => { const s = v.dims?.[src]; return s ? ` width="${s.w}" height="${s.h}"` : '' }
const img = (v: View, src: string, alt: string, f?: Focus) => `<img${placed(f)} src="${e(src)}" alt="${e(alt)}"${size(v, src)} loading="lazy" decoding="async">`
const linked = (url: string | null, label: string, inside: string) => (url ? `<a class="zoom" href="${e(url)}" aria-label="${e(label)}">${inside}</a>` : inside)
/** زرُّ الرابط: سطرٌ، أو بطاقةٌ بصورة، أو مربّعٌ يقف إلى جانب مربّع */
function linkRow(v: View, d: Record<string, any>, at: string): string {
  const mark = d.own ? `<b class="own">${img(v, d.own, '', d.focus)}</b>` : d.icon === '' ? '' : `<b>${icon(d.icon, 21)}</b>`
  const words = `<span class="text">${e(d.text)}${d.desc === '' ? '' : `<small>${e(d.desc)}</small>`}</span>`
  if (d.shape === 'card') return `<a class="row linked big" href="${e(d.url)}"${at}>${d.picture ? img(v, d.picture, '', d.focus) : ''}<span class="line">${mark}${words}${icon('out', 18)}</span></a>`
  if (d.shape === 'tile') return `<a class="row linked tile" href="${e(d.url)}"${at}>${d.picture ? img(v, d.picture, '', d.focus) : mark}${words}</a>`
  return `<a class="row linked" href="${e(d.url)}"${at}>${mark}${words}${icon('out', 18)}</a>`
}
const label = (v: View, x: any): string => x.button || v.t(x.url?.startsWith('https://wa.me/') ? 'اطلب' : 'التفاصيل')
const HOLE: Record<string, string> = { whatsapp: 'زر واتساب', products: 'المنتجات', menu: 'قائمة الأسعار', offer: 'شريط عرض', link: 'رابط', social: 'حسابات التواصل', map: 'موقع المحل', hours: 'ساعات العمل', delivery: 'مناطق التوصيل', registration: 'السجل التجاري', text: 'نص', image: 'صورة', gallery: 'معرض صور', video: 'فيديو', items: 'أصنافي', contact: 'تواصل معنا', product: 'بطاقة منتج', divider: 'فاصل' }
const WHY_HOLE: Record<string, string> = { empty: 'فارغ: لا يراه زبونك حتى تكمله', waiting: 'ينتظر موعده: لا يراه زبونك الآن', ended: 'انتهى وقته: لا يراه زبونك', gone: 'منتجه لم يعد معروضًا في متجرك: لا يراه زبونك' }
function block(v: View, b: Shown, at: string): string {
  const d = b.data
  switch (b.type) {
    case 'whatsapp': return row(v.look.button === 'line' ? ' outline' : v.look.button === 'fill' ? ' fill' : ` fill ${v.look.button}`, 'whatsapp', d, at)
    case 'link': return d.icon === undefined ? row('', 'link', d, at) : linkRow(v, d, at)
    case 'products': return `<section class="card shop"${at}>${d.title === '' ? '' : `<h2>${e(d.title)}</h2>`}<ul class="shelf ${d.view}"${d.view === 'strip' ? ` tabindex="0" aria-label="${e(d.title || v.t('المنتجات'))}"` : ''}>${d.items.map((p: Item) => product(v, p, d.order)).join('')}</ul></section>`
    case 'menu': return table(at, d.title, '', d.items.map((p: Item) => `<li><span>${pressed(v.press ? p.order : null, p.name, `${v.t('اطلب')} ${p.name}`)}</span>${p.available ? price(p) : gone(v)}</li>`))
    case 'offer': { const inside = `<strong>${e(d.text)}</strong>${d.note === '' ? '' : `<span>${e(d.note)}</span>`}`; return d.url === null ? `<p class="offer"${at}>${inside}</p>` : `<a class="offer" href="${e(d.url)}"${at}>${inside}</a>` }
    case 'social': return `<nav class="nets" aria-label="${e(v.t('حسابات التواصل'))}"${at}>${d.accounts.map((a: any) => `<a href="${e(a.url)}" title="${e(a.handle)}">${e(a.name)}</a>`).join('')}</nav>`
    case 'map': return `<section class="card map"${at}><svg aria-hidden="true" viewBox="0 0 360 116" preserveAspectRatio="xMidYMid slice"><path d="M-10 82C70 60 120 92 190 66S310 20 380 34M70-10l36 140M236-10l-22 140M-10 26l380 74" fill="none" stroke="var(--card)" stroke-width="9"/><circle cx="182" cy="58" r="13" fill="var(--accent)"/><circle cx="182" cy="58" r="4.5" fill="var(--on-accent)"/></svg><div><span class="text">${e(d.title)}</span><a href="${e(d.url)}">${e(v.t('الاتجاهات'))}</a></div></section>`
    case 'hours': return table(at, d.title, `<span${d.state.open ? ' class="on"' : ''}>${e(d.state.short)}</span>`, d.rows.map((r: any) => `<li><span>${e(r.days)}</span><span class="num">${r.periods.length ? r.periods.map((p: string) => e(p)).join('<br>') : e(v.t('مغلق'))}</span></li>`), d.note, v.hoursGo ? `<a class="go" href="${e(v.hoursGo)}">${e(v.t(v.hoursGo.startsWith('tel:') ? 'اتصل بنا' : 'الاتجاهات'))}</a>` : '')
    case 'delivery': return table(at, d.title, '', d.areas.map((a: any) => `<li><span>${pressed(a.url, a.name, v.t('اسأل عن التوصيل إلى :area', { area: a.name }))}${a.duration === '' ? '' : `<small>${e(a.duration)}</small>`}</span><span class="num">${e(a.fee)}</span></li>`))
    case 'registration': return `<p class="reg"${at}>${e(d.text)}</p>`
    case 'text': return `<section class="card prose${d.align === 'center' ? ' mid' : ''}"${at}>${heading(d.title)}${d.body === '' ? '' : `<p>${e(d.body)}</p>`}</section>`
    case 'image': return `<figure class="card pic"${at}>${linked(d.url, d.alt || v.t('افتح الرابط'), img(v, d.image, d.alt, d.focus))}${d.caption === '' ? '' : `<figcaption>${e(d.caption)}</figcaption>`}</figure>`
    case 'gallery': return `<section class="card shop"${at}>${heading(d.title)}<ul class="mosaic">${d.images.map((x: any) => `<li>${linked(x.url, x.alt || v.t('افتح الرابط'), img(v, x.image, x.alt, x.focus))}</li>`).join('')}</ul></section>`
    case 'video': return `<a class="card video" href="${e(d.url)}"${at}><span class="frame">${d.image ? img(v, d.image, '', d.focus) : ''}<i>${icon('play', 24)}</i></span><span class="text">${e(d.title)}</span></a>`
    case 'hole': return `<div class="hole"${at}><strong>${e(v.t(HOLE[d.of] ?? d.of))}</strong><span>${e(v.t(WHY_HOLE[d.why]))}</span></div>`
    case 'product':
    case 'items': return `<section class="card shop"${at}>${heading(d.title)}<ul class="shelf ${d.view}">${d.items.map((x: any) => `<li${x.gone ? ' class="gone"' : ''}><div class="photo">${x.image ? img(v, x.image, '', x.focus) : icon('bag', 34)}</div><div class="what"><h3>${e(x.name)}</h3>${x.note === '' ? '' : `<p class="sub">${e(x.note)}</p>`}<div class="buy">${x.price === null ? '' : `<span class="num">${e(x.price)}</span>`}${x.gone ? gone(v) : x.url ? `<a href="${e(x.url)}" aria-label="${e(`${label(v, x)} ${x.name}`)}"><span>${e(label(v, x))}</span></a>` : ''}</div>${x.ad ? `<p class="ad">${e(v.t('رابط إعلاني'))}</p>` : ''}</div></li>`).join('')}</ul></section>`
    case 'contact': return table(at, d.title, '', [d.tel ? `<li><a class="st" href="${e(d.tel)}">${e(v.t('اتصال'))}</a><span class="num"><bdi dir="ltr">${e(d.phone)}</bdi></span></li>` : '', d.mail ? `<li><a class="st" href="${e(d.mail)}">${e(v.t('البريد'))}</a><span><bdi dir="ltr">${e(d.email)}</bdi></span></li>` : ''])
    default: return `<hr${d.shape === 'line' ? '' : ` class="${d.shape}"`}${at}>`
  }
}
/** رابطُ الصفحة بلغةٍ: لغتُها الأولى هي العنوانُ نفسُه */
const inLanguage = (v: View, url: string, lang: string) => (v.langs && lang !== v.langs.first ? `${url}?lang=${lang}` : url)
function head(v: View, o: Options): string {
  const h = v.header, hidden = (part: string) => v.hide?.includes(part) === true
  const picture = h.logo === null ? `<span class="logo" aria-hidden="true"${o.preview ? ' data-part="picture"' : ''}>${e([...h.name][0] ?? '')}</span>` : `<img class="logo${h.logo_focus ? ` ${placed(h.logo_focus).slice(8, -1)}` : ''}"${o.preview ? ' data-part="picture"' : ''} src="${e(h.logo)}" width="84" height="84" alt="">`
  const logo = hidden('logo') ? '' : v.logoUrl ? `<a class="logolink" href="${e(v.logoUrl)}" aria-label="${e(h.name)}">${picture}</a>` : picture
  const place = h.place === '' || hidden('place') ? false : v.placeUrl ? `<a href="${e(v.placeUrl)}">${icon('map', 14)}${e(h.place)}</a>` : `<span>${e(h.place)}</span>`
  const chip = (c: NonNullable<View['chips']>[number]) => { const inside = `${c.dot ? `<i${c.dot === 'on' ? ' class="on"' : ''}></i>` : ''}${e(c.text)}`; return c.url ? `<a href="${e(c.url)}">${inside}</a>` : `<span>${inside}</span>` }
  const pills = v.chips ? v.chips.map(chip).join('') : [h.state && !hidden('state') && `<span><i${h.state.open ? ' class="on"' : ''}></i>${e(h.state.text)}</span>`, place].filter(Boolean).join('')
  /** في المعاينة: أجزاءُ الترويسة تُضغط فتُفتح إعداداتُها */
  const part = (name: string) => (o.preview ? ` data-part="${name}"` : '')
  const cover = h.shape !== 'cover' ? '' : v.cover ? `<img class="cover${h.cover_focus ? ` ${placed(h.cover_focus).slice(8, -1)}` : ''}" src="${e(v.cover)}" alt=""${size(v, v.cover)}${v.press ? ' fetchpriority="high"' : ''} decoding="async">` : '<div class="cover"></div>'
  const other = v.locale === 'en' ? 'ar' : 'en', language = v.langs ? `<a class="lang" href="${e(`${o.url}?lang=${other}`)}" hreflang="${other}" lang="${other}">${other === 'en' ? 'English' : 'العربية'}</a>` : ''
  const address = hidden('address') ? '' : `<p class="address"><bdi dir="ltr">${e(o.url.replace(/^https?:\/\//, ''))}</bdi></p>`
  return `<header class="head${h.shape === 'side' ? ' sideways' : ''}"${o.preview ? ' data-block="head"' : ''}>${cover}${language}${logo}<div class="who"><div${part('name')}><h1${hidden('name') ? ' class="sr"' : ''}>${e(h.name)}</h1>${h.headline ? `<p class="headline">${e(h.headline)}</p>` : ''}${address}</div>${h.bio === '' || hidden('bio') ? '' : `<p class="bio">${e(h.bio)}</p>`}${pills === '' ? '' : `<div class="pills"${part('badges')}>${pills}</div>`}${h.links.length ? `<nav class="icons" aria-label="${e(v.t('تواصل'))}"${part('icons')}>${h.links.map((l) => `<a href="${e(l.url)}" aria-label="${e(l.label)}">${icon(l.icon, 20)}</a>`).join('')}</nav>` : ''}</div></header>`
}
/** الصفحةُ وسياسةُ محتواها: لا نصَّ برمجيًّا فيها أصلًا، والأنماطُ ببصمتها، ولا يؤطّرها إلّا موقعُنا (معاينةُ المحرّر) */
export function render(v: View, o: Options): { html: string; policy: string } {
  const vars = Object.entries(variables(v.look, v.header)).map(([k, x]) => `--${k}:${x}`).join(';')
  const css = `${fontFaces(v.look, v.press)}:root{${vars};color-scheme:${v.look.key === 'layl' ? 'dark' : 'light'}}${CSS}${extraCss(v)}${o.preview ? PICKING : ''}`
  const put = (b: Shown, cls: string) => block(v, b, o.preview ? ` data-block="${e(b.id)}"` : '').replace(/^<(\w+)(?: class="([^"]*)")?/, (_, tag, own) => { const all = [own, cls].filter(Boolean).join(' '); return `<${tag}${all === '' ? '' : ` class="${all}"`}` })
  const aside = v.blocks.filter((b) => ASIDE.includes(b.type)).map((b) => put(b, 'wide')).join('')
  // المربّعاتُ المتتاليةُ صفٌّ من اثنين
  const tiled = (b: Shown | undefined) => b?.type === 'link' && b.data.shape === 'tile'
  const body = v.blocks.map((b, i) => `${tiled(b) && !tiled(v.blocks[i - 1]) ? '<div class="tiles">' : ''}${put(b, ASIDE.includes(b.type) ? 'near' : '')}${tiled(b) && !tiled(v.blocks[i + 1]) ? '</div>' : ''}`).join('')
  const s = v.share, meta = (k: string, name: string, x: string | null) => (x ? `<meta ${k}="${name}" content="${e(x)}">` : '')
  const canonical = inLanguage(v, o.url, v.locale), languages = v.langs ? ['ar', 'en'].map((l) => `<link rel="alternate" hreflang="${l}" href="${e(inLanguage(v, o.url, l))}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${e(o.url)}">` : ''
  const html = `<!DOCTYPE html><html lang="${v.locale}" dir="${v.locale === 'en' ? 'ltr' : 'rtl'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(s.title)}</title>${meta('name', 'description', s.description)}${o.preview ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${e(canonical)}">${languages}`}${meta('property', 'og:type', 'website')}${meta('property', 'og:title', s.title)}${meta('property', 'og:description', s.description)}${meta('property', 'og:url', canonical)}${meta('property', 'og:image', s.image)}${meta('property', 'og:locale', v.locale === 'en' ? 'en_US' : 'ar_OM')}${meta('name', 'twitter:card', 'summary')}<meta name="theme-color" content="${variables(v.look, v.header).ground}">${s.image ? `<link rel="icon" href="${e(s.image)}">` : ''}<style>${css}</style></head><body class="${v.locale === 'en' ? 'ltr' : 'rtl'}"><div class="wrap"><div class="side">${head(v, o)}${aside}</div><main class="main">${body}${v.badge ? `<p class="badge"><svg aria-hidden="true" width="14" height="14" viewBox="11 67 230 220" fill="currentColor"><path d="${MARK}"/></svg>${e(v.t('صُنعت بأبعاد'))}</p>` : ''}</main></div></body></html>`
  // المعاينةُ لا تُفتح روابطُها: لا وجهةَ فيها أصلًا. وأنماطُها تتبدّل مع كلّ حفظٍ بلا إعادة تحميل، فلا بصمةَ لها
  if (o.preview) return { html: html.replace(/(<a\b[^>]*?) href="[^"]*"/g, '$1'), policy: `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'` }
  const hash = createHash('sha256').update(css).digest('base64')
  return { html, policy: `default-src 'none'; connect-src 'self'; style-src 'sha256-${hash}'; img-src 'self' https: data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'` }
}
