/**
 * صفحة الروابط — ما يُرسم: الوثيقةُ ومعها ما يُقرأ من المتجر الآن (الأسماءُ والأسعارُ والصورُ والتوفّر). كلُّ استعلامٍ مقيّدٌ بالمتجر.
 * لا تخرج من هنا كمّيةٌ ولا تكلفةٌ ولا مخزون: المنتجُ إمّا متاحٌ أو نفد. والعنصرُ الفارغُ لا يُرسم، ورقمُه في ‎empty‎ لينبّه عليه المحرّر.
 */
import { whatsappPhone } from '../core/validation/custom_rules.js'
import { format, type Currency } from '../console/support/money.js'
import { trans } from '../core/validation/translator.js'
import { sellingPrice } from '../t5/round.js'
import { group, rows, type Row } from '../website/base.js'
import { absolute, availability, imageUrl, productName, SHOWN } from '../website/catalog.js'
import { K } from '../website/constants.js'
import { identity } from '../website/merchant_data.js'
import { currencyFor } from '../website/site_preview.js'
import { DAYS, images, inEnglish, safeUrl, VERSION, type Block, type Document } from './document.js'
import { grouped, muscat, none, stateAt } from './hours.js'
import { dimensions, media } from './media.js'

export type Focus = { x: number; y: number; fit: 'cover' | 'contain'; back?: 'light' | 'dark' }
export type Item = { id: number; name: string; price: string | null; available: boolean; image: string | null; order: string | null }
export type Shown = { id: string; type: string; data: Record<string, any> }
export type View = {
  locale: 'ar' | 'en'; t: (text: string, replace?: Record<string, string>) => string
  look: Record<string, any>; badge: boolean
  header: { headline?: string; cover_a?: string; cover_b?: string; logo_focus?: Focus; cover_focus?: Focus; name: string; bio: string; place: string; shape: string; avatar: string; logo: string | null; state: { open: boolean; text: string } | null; links: { icon: string; label: string; url: string }[] }
  share: { title: string; description: string; image: string | null }
  blocks: Shown[]; empty: string[]
  /** ما تختاره الوثيقةُ فوق ما كان. غائبُها صفحةٌ تُرسم كما كانت */
  press?: boolean; langs?: { first: 'ar' | 'en' }; hide?: string[]; logoUrl?: string | null; cover?: string | null; ground?: string | null; placeUrl?: string | null; hoursGo?: string | null
  chips?: { text: string; dot?: 'on' | 'off'; url?: string | null }[]
  dims?: Record<string, { w: number; h: number }>
}
/** أبعادُ كلّ صورةٍ مرفوعةٍ برابطها: يأخذها المتصفّحُ قبل أن تصل فلا تقفز الصفحة */
function sizes(bid: number, doc: Document): Record<string, { w: number; h: number }> {
  return Object.fromEntries(images(doc).flatMap(([o, k]) => { const url = media(bid, o[k]), size = url === null ? null : dimensions(o[k]); return url && size ? [[url, size]] : [] }))
}
const STATE_TEXT: Record<string, string> = { orders: 'نستقبل الطلبات', limited: 'طلبات محدودة', closed: 'مغلق مؤقتًا' }
/** [بالعربيّة، بالإنجليزيّة] */
export const SPOKEN: Record<string, [string, string]> = { ar: ['العربية', 'Arabic'], en: ['الإنجليزية', 'English'], hi: ['الهندية', 'Hindi'], ur: ['الأردية', 'Urdu'], bn: ['البنغالية', 'Bengali'], fa: ['الفارسية', 'Persian'], sw: ['السواحيلية', 'Swahili'], bal: ['البلوشية', 'Balochi'], fr: ['الفرنسية', 'French'], tr: ['التركية', 'Turkish'], tl: ['الفلبينية', 'Filipino'], ml: ['المليبارية', 'Malayalam'] }
/** منصّةُ الرابط من عنوانه، لأيقونته */
export function platform(url: string): string {
  if (url.startsWith('tel:')) return 'call'
  if (url.startsWith('mailto:')) return 'email'
  let u: URL
  try { u = new URL(url) } catch { return 'web' }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, ''), is = (...names: string[]) => names.some((n) => host === n || host.endsWith(`.${n}`))
  if (is('maps.google.com', 'maps.app.goo.gl') || (is('google.com', 'goo.gl') && u.pathname.startsWith('/maps'))) return 'map'
  if (is('instagram.com')) return 'instagram'
  if (is('wa.me', 'whatsapp.com')) return 'whatsapp'
  if (is('tiktok.com')) return 'tiktok'
  if (is('snapchat.com')) return 'snapchat'
  if (is('x.com', 'twitter.com')) return 'x'
  if (is('youtube.com', 'youtu.be')) return 'youtube'
  if (is('facebook.com', 'fb.com', 'fb.me')) return 'facebook'
  if (is('t.me', 'telegram.me')) return 'telegram'
  return 'web'
}
const NAMES: Record<string, string> = { sat: 'السبت', sun: 'الأحد', mon: 'الاثنين', tue: 'الثلاثاء', wed: 'الأربعاء', thu: 'الخميس', fri: 'الجمعة' }
const NETWORK: Record<string, [string, string]> = {
  instagram: ['إنستغرام', 'https://www.instagram.com/'], tiktok: ['تيك توك', 'https://www.tiktok.com/@'], snapchat: ['سناب شات', 'https://www.snapchat.com/add/'],
  x: ['إكس', 'https://x.com/'], facebook: ['فيسبوك', 'https://www.facebook.com/'], youtube: ['يوتيوب', 'https://www.youtube.com/@'],
}
/** قوائمُ الأسعار من تصنيفاتٍ كبيرةٍ لا تصير صفحةً بلا آخر: للقائمة الواحدة، ولكلّ ما في الصفحة منها */
const MENU_MAX = 200, MENUS_MAX = 400
const wa = (phone: string, text: string) => `https://wa.me/${phone}${text === '' ? '' : `?text=${encodeURIComponent(text)}`}`
const wide = (raw: string | null) => (raw !== null && raw !== '' && !raw.includes('picsum.photos') ? raw : null)
const byBytes = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

async function goods(bid: number, where: string, value: unknown, limit: number): Promise<Row[]> {
  return rows(`select id, name, name_en, price, discount, image, website_sold_out, category_id,
      (select json_agg(v.price) from product_variants v where v.product_id = p.id and v.business_id = p.business_id and v.active and v.deleted_at is null) as sizes
    from products p where business_id = $1 and ${SHOWN} and ${where} order by name, id limit ${limit}`, [bid, value])
}
/** ‎asked‎ لغةٌ طلبها الزائر: لا تُسمع إلّا من صفحةٍ باللغتين */
/** ‎holes‎: في معاينة المحرّر وحدها يُرسم مكانُ ما لا يُرى (فارغٌ، أو ينتظر موعدَه، أو انتهى) ليُضغط عليه */
export async function view(bid: number, given: Document, at = new Date(), asked?: string, holes = false): Promise<View> {
  const two = given.page.both === true, locale = (two && (asked === 'ar' || asked === 'en') ? asked : given.page.locale) as 'ar' | 'en'
  const doc = locale === 'en' ? inEnglish(given) : given, press = doc.v === VERSION, t: View['t'] = (text, replace) => trans(locale, text, replace), now = muscat(at)
  const stamp = `${now.date}T${String(Math.floor(now.minute / 60)).padStart(2, '0')}:${String(now.minute % 60).padStart(2, '0')}`
  const due = (b: Block) => (b.from && b.from > stamp ? 'waiting' : b.until && b.until <= stamp ? 'ended' : '')
  const visible = doc.blocks.filter((b) => !b.hidden && due(b) === ''), of = (type: string) => visible.filter((b) => b.type === type)
  const [me, site, currency] = [await identity(bid), await group(bid, 'website'), (await currencyFor(bid)) as unknown as Currency]
  const money = (v: number) => format({ __: t } as any, v, currency)

  // رقمُ الطلب: أوّلُ رقمٍ كاملٍ كتبه التاجرُ في الصفحة، وإلّا رقمُ متجره (Storefront::orderNumber)
  // والناقصُ فارغٌ لا رقمُ غيره: ‎whatsappPhone‎ تزيد 968 على كلّ قصير، فيصير ‎9689000‎ رقمًا لا يعرفه أحد
  const complete = (raw: string) => { const n = raw.replace(/\D/g, '').replace(/^00/, ''); return (n.startsWith('968') && n.length !== 8 ? n.length === 11 : n.length === 8 || n.length >= 10) ? whatsappPhone(n) : null }
  const phone = of('whatsapp').map((b) => complete(b.data.number)).find((p) => p) ?? whatsappPhone(site.store_whatsapp.trim() || me.phone)

  const picked = [...new Set([...of('products').flatMap((b) => b.data.ids as number[]), ...of('product').flatMap((b) => (b.data.product ? [b.data.product as number] : []))])], menus = [...new Set(of('menu').flatMap((b) => b.data.category_id ?? []) as number[])]
  const found = picked.length ? await goods(bid, 'p.id = any($2::bigint[])', picked, picked.length) : [], listed: Row[] = []
  // ما بعد السقف لا يُرسم، فلا يُقرأ ولا يُسأل عن توفّره: أربعون قائمةً كبيرةً كانت تشغل الخادمَ كلَّه عن البيع
  for (const c of menus) { if (listed.length >= MENUS_MAX) break; listed.push(...(await goods(bid, 'p.category_id = $2', c, MENU_MAX))) }
  const have = await availability(bid, [...found, ...listed].map((p) => Number(p.id)))
  const soldOut = (K.storefront as Row).website_sold_out_businesses.includes(bid) // WebsiteSoldOut::of
  const made = new Map<number, Item>()
  /** المنتجُ يُبنى مرّةً في الطلب ولو تكرّر في الصفحة */
  const item = (p: Row): Item => { const id = Number(p.id), known = made.get(id) ?? build(p); made.set(id, known); return known }
  const build = (p: Row): Item => {
    // Storefront::price — ذو المقاسات يُعرض أدناها، وذو الخصم بعد خصمه
    const sizes = (typeof p.sizes === 'string' ? JSON.parse(p.sizes) : (p.sizes ?? [])).map(Number) as number[], low = sizes.length ? Math.min(...sizes) : sellingPrice(Number(p.price ?? 0), Number(p.discount ?? 0))
    const available = have.has(Number(p.id)) && !(soldOut && p.website_sold_out), name = productName(p, locale), image = wide(p.image), written = money(low)
    return {
      id: Number(p.id), name, price: !doc.page.prices ? null : sizes.length && low !== Math.max(...sizes) ? t('من :price', { price: written }) : written, available,
      image: image === null ? null : absolute(imageUrl(image, K.ImageVariants.THUMB)),
      order: available && phone !== null ? wa(phone, `${t('السلام عليكم، أريد طلب:')} ${name}${doc.page.prices ? ` — ${written}` : ''}`) : null,
    }
  }
  const by = new Map(found.map((p) => [Number(p.id), p]))
  const clock = (m: number) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${(locale === 'en' ? ['AM', 'PM'] : ['ص', 'م'])[h < 12 ? 0 : 1]}` }
  const at_ = (s: string) => clock(Number(s.slice(0, 2)) * 60 + Number(s.slice(3)))
  const state = (b: Block) => {
    const s = stateAt(b.data.days, b.data.closed_on, now)
    return { open: s.open, short: t(s.today ? 'مغلق اليوم' : s.open ? 'مفتوح الآن' : 'مغلق الآن'), text: s.open && s.until !== null ? t('مفتوح حتى :time', { time: clock(s.until) }) : t(s.today ? 'مغلق اليوم' : s.open ? 'مفتوح الآن' : 'مغلق الآن') }
  }
  let menuRows = MENUS_MAX
  /** نهايةُ العرض كما تُقرأ: منتصفُ الليل آخرُ اليوم الذي قبله، وما سواه تُكتب ساعتُه */
  const until = (iso: string) => { const time = iso.slice(11); return time === '00:00' ? day(new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - 86400e3).toISOString()) : time === '23:59' ? day(iso) : `${day(iso)} ${at_(time)}` }
  const day = (iso: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'ar-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))
  // الرابطُ فُحص عند الحفظ، ويُفحص هنا أيضًا: ما استُعيد من نسخةٍ لم يمرّ بالحفظ
  const link = (raw: string | undefined) => (raw ? safeUrl(raw, ['https', 'http', 'tel', 'mailto']) : null), web = (raw: string | undefined) => (raw ? safeUrl(raw, ['https', 'http']) : null)
  const pic = (raw: unknown) => media(bid, raw)
  const price = (raw: string) => (doc.page.prices && raw !== '' ? money(Number(raw)) : null)
  /** رسالةُ واتساب لمن ضغط على ما ليس له رابط. بلا رقمٍ لا ضغط */
  const ask = (text: string, replace: Record<string, string>) => (press && phone !== null ? wa(phone, t(text, replace)) : null)
  const call = (raw: string | undefined) => { const n = raw ? complete(raw) : null; return n ? `tel:+${n}` : null }

  /** ما يُرسم من العنصر، أو null إن كان فارغًا. و‎false‎ لما انتهى وقتُه: ليس فارغًا ولا يُرسم */
  const drawn = (b: Block): Record<string, any> | null | false => {
    const d = b.data
    switch (b.type) {
      case 'whatsapp': { const to = complete(d.number); return to === null || d.text === '' ? null : { text: d.text, url: wa(to, d.message) } }
      case 'link': {
        const url = link(d.url)
        if (url === null || d.text === '') return null
        const picture = pic(d.image), mark = !press ? 'link' : d.icon === 'none' ? '' : d.icon && d.icon !== 'own' ? d.icon : platform(url)
        return { text: d.text, url, ...(press ? { icon: mark, desc: d.desc ?? '', shape: d.shape ?? '', picture: d.shape ? picture : null, own: d.icon === 'own' ? picture : null, focus: d.focus } : {}) }
      }
      case 'product': {
        const stock = d.product ? by.get(d.product) : undefined, held = stock ? item(stock) : null
        const name = d.name || held?.name || '', written = held ? held.price : price(d.price), image = pic(d.image) ?? held?.image ?? null
        // اختير من المخزون ولم يعد معروضًا: لا يُباع باسمٍ كُتب فوقه
        if (name === '' || (d.product && !held)) return null
        const url = link(d.url) ?? (held && !held.available ? null : ask('السلام عليكم، أريد طلب: :name', { name: written ? `${name} — ${written}` : name }))
        return { view: 'one', title: '', items: [{ name, note: '', price: written, image, url, button: d.button ?? '', ad: d.ad === true, gone: !!held && !held.available, focus: d.focus }] }
      }
      case 'products': { const items = (d.ids as number[]).flatMap((id) => by.get(id) ?? []).map(item); return items.length ? { title: d.title, view: d.view, order: d.order, items } : null }
      case 'menu': { const items = listed.filter((p) => Number(p.category_id) === d.category_id).sort((a, b) => byBytes(productName(a, locale), productName(b, locale))).slice(0, menuRows).map(item); menuRows -= items.length; return items.length ? { title: d.title, items } : null }
      case 'offer': return d.text === '' ? null : d.ends_at !== null && d.ends_at <= `${now.date}T${String(Math.floor(now.minute / 60)).padStart(2, '0')}:${String(now.minute % 60).padStart(2, '0')}` ? false : { text: d.text, url: link(d.url) ?? ask('السلام عليكم، أريد الاستفسار عن: :text', { text: d.text }), note: d.ends_at === null ? '' : t('حتى :date', { date: until(d.ends_at) }) }
      case 'social': { const accounts = (d.accounts as Row[]).filter((a) => a.handle !== '').map((a) => ({ network: a.network as string, name: t(NETWORK[a.network][0]), handle: a.handle, url: NETWORK[a.network][1] + encodeURIComponent(a.handle) })); return accounts.length ? { accounts } : null }
      case 'map': { const url = web(d.url); return url === null ? null : { title: d.title || me.city, url } }
      case 'hours': return none(d.days) ? null : { title: d.title || t('ساعات العمل'), state: state(b), note: d.note, rows: grouped(d.days).map((g) => ({ days: g.from === g.to ? t(NAMES[g.from]) : g.from === DAYS[0] && g.to === DAYS[6] ? t('كل الأيام') : t(':from إلى :to', { from: t(NAMES[g.from]), to: t(NAMES[g.to]) }), periods: g.periods.map(([a, z]) => (a === z ? t('24 ساعة') : `${at_(a)} – ${at_(z)}`)) })) }
      case 'delivery': { const areas = (d.areas as Row[]).filter((a) => a.name !== '').map((a) => ({ name: a.name, duration: a.duration, fee: a.fee === '' ? '' : Number(a.fee) === 0 ? t('مجاني') : money(Number(a.fee)), ...(press ? { url: ask('السلام عليكم، هل توصلون إلى :area؟', { area: a.name }) } : {}) })); return areas.length ? { title: d.title || t('التوصيل'), areas } : null }
      case 'registration': return d.number === '' ? null : { text: `${t(d.kind === 'license' ? 'ترخيص' : 'سجل تجاري')} ${d.number}` }
      case 'divider': return { shape: d.shape }
      case 'text': return d.body === '' && d.title === '' ? null : { title: d.title, body: d.body, align: d.align }
      case 'image': { const image = pic(d.image); return image === null ? null : { image, alt: d.alt || d.caption, caption: d.caption, url: link(d.url), focus: d.focus } }
      case 'gallery': { const images = (d.images as Row[]).flatMap((x) => { const image = pic(x.image); return image ? [{ image, alt: x.alt, url: link(x.url), focus: x.focus }] : [] }); return images.length ? { title: d.title, images } : null }
      case 'video': { const url = web(d.url); return url === null ? null : { title: d.title || t('شاهد الفيديو'), url, image: pic(d.image), focus: d.focus } }
      case 'items': {
        const items = (d.items as Row[]).filter((x) => x.name !== '').map((x) => { const written = price(x.price); return { name: x.name, note: x.note ?? '', price: written, image: pic(x.image), focus: x.focus, url: link(x.url) ?? ask('السلام عليكم، أريد طلب: :name', { name: written ? `${x.name} — ${written}` : x.name }) } })
        return items.length ? { title: d.title, view: d.view, items } : null
      }
      case 'contact': { const tel = call(d.phone), mail = d.email ? `mailto:${d.email}` : null; return tel || mail ? { title: d.title || t('تواصل معنا'), tel, phone: tel ? tel.slice(4) : '', mail, email: d.email } : null }
      default: return null
    }
  }
  const all = visible.map((b) => ({ id: b.id, type: b.type, data: drawn(b) }))
  /** وما يُرسم مكانَ ما لا يُرى، في المعاينة وحدها */
  const shown = (): Shown[] => {
    if (!holes) return all.filter((b) => b.data) as Shown[]
    const made = new Map(all.map((b) => [b.id, b]))
    return doc.blocks.filter((b) => !b.hidden).flatMap((b) => { const x = made.get(b.id); return x?.data ? [x as Shown] : x && x.data === false ? [] : [{ id: b.id, type: 'hole', data: { of: b.type, why: due(b) || (b.type === 'product' && b.data.product && !by.has(b.data.product) ? 'gone' : 'empty') } }] })
  }
  const h = doc.header, hours = all.find((b) => b.type === 'hours' && b.data) as Shown | undefined, map = all.find((b) => b.type === 'map' && b.data) as Shown | undefined
  // هاتفُ الصفحة ورقمُ حسابها وخريطتُها: ما كتبه في ترويستها، وإلّا ما في المتجر
  const mine = h.phone ? complete(h.phone) : null, shopPhone = me.phone.replace(/[\s()-]/g, '')
  const tel = mine ? `tel:+${mine}` : /^\+?[0-9]{7,15}$/.test(shopPhone) ? `tel:${shopPhone}` : null
  const insta = h.ig || (/^[A-Za-z0-9._]{1,30}$/.test(me.instagram) ? me.instagram : ''), place = web(h.map_url) ?? (map ? (map.data.url as string) : null)
  const made_: Record<string, () => [string, string | null]> = {
    instagram: () => [t('إنستغرام'), insta ? NETWORK.instagram[1] + insta : null],
    map: () => [t('موقع المحل'), place],
    call: () => [t('اتصال'), tel],
    whatsapp: () => [t('واتساب'), mine ? wa(mine, '') : phone ? wa(phone, '') : null],
    email: () => [t('البريد'), h.email ? `mailto:${h.email}` : null],
  }
  const wanted: string[] = h.icons?.length ? h.icons : ['instagram', 'map', 'call'].filter((k) => h[k])
  const links = wanted.flatMap((icon) => { const [label, url] = made_[icon](); return url ? [{ icon, label, url }] : [] })
  const name = h.name || (locale === 'en' && press ? await englishName(bid, me.name) : me.name), logo = pic(h.logo) ?? absolute(me.logo)
  // التصاميمُ التي تقودها صورةٌ تأخذ غلافَها من أوّل منتجٍ له صورة إن لم يرفع صاحبُها غلافًا
  const pictured = ['cover', 'magazine', 'salon'].includes(doc.look.layout) ? ((all.find((b) => (b.type === 'products') && b.data) as Shown | undefined)?.data.items as Item[] | undefined)?.filter((p) => p.image) ?? [] : []
  // الثانيةُ إن وُجدت: الأولى تتصدّر الرفَّ تحتها
  const hero = (pictured[1] ?? pictured[0])?.image ?? null
  // الشاراتُ حين يشغّلها صاحبُها تحلّ محلَّ حبّتَي «مفتوح» و«المدينة»
  const chips: NonNullable<View['chips']> = []
  if (h.badges) {
    const where = [h.place, h.country].filter(Boolean).join(locale === 'en' ? ', ' : '، ')
    if (h.state === 'hours' && hours) chips.push({ text: hours.data.state.text, dot: hours.data.state.open ? 'on' : 'off' })
    else if (h.state && h.state !== 'hours') { const said = h.state === 'own' ? h.state_text : t(STATE_TEXT[h.state]); if (said) chips.push({ text: said, dot: h.state === 'closed' ? 'off' : 'on' }) }
    if (where) chips.push({ text: where, url: press ? place : null })
    if (h.languages?.length) chips.push({ text: (h.languages as string[]).map((k) => SPOKEN[k][locale === 'en' ? 1 : 0]).join(' · ') })
    if (h.note) chips.push({ text: h.note })
  }
  const dims = press ? sizes(bid, doc) : undefined
  return {
    locale, t, look: doc.look, badge: doc.page.badge,
    header: { name, ...(h.headline ? { headline: h.headline } : {}), ...(h.logo_focus && pic(h.logo) ? { logo_focus: h.logo_focus } : {}), ...(h.cover_focus && pic(h.cover) ? { cover_focus: h.cover_focus } : {}), bio: h.bio, place: h.place, shape: h.shape, avatar: h.avatar, logo, ...(h.shape === 'cover' && h.cover_a ? { cover_a: h.cover_a } : {}), ...(h.shape === 'cover' && h.cover_b ? { cover_b: h.cover_b } : {}), state: hours ? { open: hours.data.state.open, text: hours.data.state.text } : null, links },
    share: { title: doc.page.title || name, description: doc.page.description || h.bio, image: logo },
    blocks: shown(), empty: all.filter((b) => b.data === null).map((b) => b.id),
    ...(press ? { press, placeUrl: place } : {}), ...(two ? { langs: { first: given.page.locale as 'ar' | 'en' } } : {}), ...(h.hide?.length ? { hide: h.hide } : {}),
    ...(h.badges ? { chips } : {}), ...(dims ? { dims } : {}), ...(press && link(h.logo_url) ? { logoUrl: link(h.logo_url) } : {}), ...(h.shape === 'cover' && (pic(h.cover) ?? hero) ? { cover: pic(h.cover) ?? hero } : {}), ...(pic(doc.look.image) ? { ground: pic(doc.look.image) } : {}),
    // وبطاقةُ الخريطة موجودةٌ: فالدوامُ للاتصال، لا «اتجاهات» مرّتين
    ...(press && hours ? { hoursGo: map ? (tel ?? place) : (place ?? tel) } : {}),
  }
}
const englishName = async (bid: number, otherwise: string) => String((await rows('select name_en from businesses where id = $1', [bid]))[0]?.name_en || otherwise)
