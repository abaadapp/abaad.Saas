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
import { DAYS, safeUrl, type Block, type Document } from './document.js'
import { grouped, muscat, none, stateAt } from './hours.js'

export type Item = { id: number; name: string; price: string | null; available: boolean; image: string | null; order: string | null }
export type Shown = { id: string; type: string; data: Record<string, any> }
export type View = {
  locale: 'ar' | 'en'; t: (text: string, replace?: Record<string, string>) => string
  look: Record<string, any>; badge: boolean
  header: { name: string; bio: string; place: string; shape: string; avatar: string; logo: string | null; state: { open: boolean; text: string } | null; links: { icon: string; label: string; url: string }[] }
  share: { title: string; description: string; image: string | null }
  blocks: Shown[]; empty: string[]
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
export async function view(bid: number, doc: Document, at = new Date()): Promise<View> {
  const locale = doc.page.locale as 'ar' | 'en', t: View['t'] = (text, replace) => trans(locale, text, replace), now = muscat(at)
  const visible = doc.blocks.filter((b) => !b.hidden), of = (type: string) => visible.filter((b) => b.type === type)
  const [me, site, currency] = [await identity(bid), await group(bid, 'website'), (await currencyFor(bid)) as unknown as Currency]
  const money = (v: number) => format({ __: t } as any, v, currency)

  // رقمُ الطلب: أوّلُ رقمٍ كاملٍ كتبه التاجرُ في الصفحة، وإلّا رقمُ متجره (Storefront::orderNumber)
  // والناقصُ فارغٌ لا رقمُ غيره: ‎whatsappPhone‎ تزيد 968 على كلّ قصير، فيصير ‎9689000‎ رقمًا لا يعرفه أحد
  const complete = (raw: string) => { const n = raw.replace(/\D/g, '').replace(/^00/, ''); return (n.startsWith('968') && n.length !== 8 ? n.length === 11 : n.length === 8 || n.length >= 10) ? whatsappPhone(n) : null }
  const phone = of('whatsapp').map((b) => complete(b.data.number)).find((p) => p) ?? whatsappPhone(site.store_whatsapp.trim() || me.phone)

  const picked = [...new Set(of('products').flatMap((b) => b.data.ids as number[]))], menus = [...new Set(of('menu').flatMap((b) => b.data.category_id ?? []) as number[])]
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
  const link = (raw: string) => (raw === '' ? null : safeUrl(raw, ['https', 'http', 'tel', 'mailto'])), web = (raw: string) => (raw === '' ? null : safeUrl(raw, ['https', 'http']))

  /** ما يُرسم من العنصر، أو null إن كان فارغًا. و‎false‎ لما انتهى وقتُه: ليس فارغًا ولا يُرسم */
  const drawn = (b: Block): Record<string, any> | null | false => {
    const d = b.data
    switch (b.type) {
      case 'whatsapp': { const to = complete(d.number); return to === null || d.text === '' ? null : { text: d.text, url: wa(to, d.message) } }
      case 'link': { const url = link(d.url); return url === null || d.text === '' ? null : { text: d.text, url } }
      case 'products': { const items = (d.ids as number[]).flatMap((id) => by.get(id) ?? []).map(item); return items.length ? { title: d.title, view: d.view, order: d.order, items } : null }
      case 'menu': { const items = listed.filter((p) => Number(p.category_id) === d.category_id).sort((a, b) => byBytes(productName(a, locale), productName(b, locale))).slice(0, menuRows).map(item); menuRows -= items.length; return items.length ? { title: d.title, items } : null }
      case 'offer': return d.text === '' ? null : d.ends_at !== null && d.ends_at <= `${now.date}T${String(Math.floor(now.minute / 60)).padStart(2, '0')}:${String(now.minute % 60).padStart(2, '0')}` ? false : { text: d.text, url: link(d.url), note: d.ends_at === null ? '' : t('حتى :date', { date: until(d.ends_at) }) }
      case 'social': { const accounts = (d.accounts as Row[]).filter((a) => a.handle !== '').map((a) => ({ network: a.network as string, name: t(NETWORK[a.network][0]), handle: a.handle, url: NETWORK[a.network][1] + encodeURIComponent(a.handle) })); return accounts.length ? { accounts } : null }
      case 'map': { const url = web(d.url); return url === null ? null : { title: d.title || me.city, url } }
      case 'hours': return none(d.days) ? null : { title: d.title || t('ساعات العمل'), state: state(b), note: d.note, rows: grouped(d.days).map((g) => ({ days: g.from === g.to ? t(NAMES[g.from]) : g.from === DAYS[0] && g.to === DAYS[6] ? t('كل الأيام') : t(':from إلى :to', { from: t(NAMES[g.from]), to: t(NAMES[g.to]) }), periods: g.periods.map(([a, z]) => (a === z ? t('24 ساعة') : `${at_(a)} – ${at_(z)}`)) })) }
      case 'delivery': { const areas = (d.areas as Row[]).filter((a) => a.name !== '').map((a) => ({ name: a.name, duration: a.duration, fee: a.fee === '' ? '' : Number(a.fee) === 0 ? t('مجاني') : money(Number(a.fee)) })); return areas.length ? { title: d.title || t('التوصيل'), areas } : null }
      case 'registration': return d.number === '' ? null : { text: `${t(d.kind === 'license' ? 'ترخيص' : 'سجل تجاري')} ${d.number}` }
      case 'divider': return { shape: d.shape }
      default: return null
    }
  }
  const all = visible.map((b) => ({ id: b.id, type: b.type, data: drawn(b) }))
  const h = doc.header, hours = all.find((b) => b.type === 'hours' && b.data) as Shown | undefined, map = all.find((b) => b.type === 'map' && b.data) as Shown | undefined
  const links = [
    h.instagram && /^[A-Za-z0-9._]{1,30}$/.test(me.instagram) && { icon: 'instagram', label: t('إنستغرام'), url: NETWORK.instagram[1] + me.instagram },
    h.map && map && { icon: 'map', label: t('موقع المحل'), url: map.data.url },
    h.call && /^\+?[0-9]{7,15}$/.test(me.phone.replace(/[\s()-]/g, '')) && { icon: 'call', label: t('اتصال'), url: `tel:${me.phone.replace(/[\s()-]/g, '')}` },
  ].filter(Boolean) as View['header']['links']
  const name = h.name || me.name, logo = absolute(me.logo)
  return {
    locale, t, look: doc.look, badge: doc.page.badge,
    header: { name, bio: h.bio, place: h.place, shape: h.shape, avatar: h.avatar, logo, state: hours ? { open: hours.data.state.open, text: hours.data.state.text } : null, links },
    share: { title: doc.page.title || name, description: doc.page.description || h.bio, image: logo },
    blocks: all.filter((b) => b.data) as Shown[], empty: all.filter((b) => b.data === null).map((b) => b.id),
  }
}
